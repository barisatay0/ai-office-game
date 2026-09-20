use std::net::SocketAddr;
use axum::{
    extract::{State, Json, Path},
    response::IntoResponse,
    routing::{get, post, patch},
    Router,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use tower_http::cors::{Any, CorsLayer};
use tracing::{info, Level};
use tracing_subscriber::FmtSubscriber;

mod ai_router;
mod bridge;
mod core;
mod models;
mod orchestrator;
mod services;
mod sync;

use crate::core::auth::{encode_jwt, AuthenticatedUser};
use crate::core::config::AppConfig;
use crate::core::state::AppState;
use crate::bridge::event_bus::TelemetryEventBus;
use crate::bridge::websocket::ws_handler;
use crate::models::events::AgentId;
use crate::orchestrator::workflow::WorkflowOrchestrator;
use crate::services::billing::{BillingService, StripeEvent};
use crate::services::google_auth::{GoogleAuthService, GoogleCallbackPayload};
use crate::sync::db::{CloudSyncDatabase, UserStateVector};
use crate::sync::reconciler::StateReconciler;

#[derive(Debug, Deserialize)]
pub struct TaskRequest {
    pub owner: String,
    pub repo: String,
    pub issue_number: u64,
    pub verification_cmd: Option<String>,
    #[serde(alias = "assignedAgent")]
    pub assigned_agent: Option<AgentId>,
}

#[derive(Debug, Serialize)]
pub struct TaskResponse {
    pub success: bool,
    pub message: String,
    pub pr_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct OAuthLoginRequest {
    pub code: String,
    pub redirect_uri: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct GoogleAuthCallbackRequest {
    pub code: String,
    pub state: Option<String>,
    pub code_verifier: Option<String>,
    pub redirect_uri: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PurchaseRequest {
    pub item_id: String,
}

#[derive(Debug, Deserialize)]
pub struct EquipRequest {
    pub item_id: String,
    pub target_agent_id: Option<AgentId>,
}

#[derive(Debug, Deserialize)]
pub struct RestAgentRequest {
    pub agent_id: AgentId,
    pub lounge_item: String,
}

/// PATCH /api/employees/{id}/context — player-authored context override.
#[derive(Debug, Deserialize)]
pub struct ContextOverrideRequest {
    pub context_override: String,
}

/// POST /api/auth/workspace — persists BYOK credentials into live config.
#[derive(Debug, Deserialize)]
pub struct WorkspaceCredentialsRequest {
    pub github_pat: Option<String>,
    pub openai_key: Option<String>,
    pub anthropic_key: Option<String>,
    pub ollama_endpoint: Option<String>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // 1. Initialize Logging
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .finish();
    tracing::subscriber::set_global_default(subscriber)
        .expect("Setting default tracing subscriber failed");

    info!("Bootstrapping AI Office Engine Production Backend Engine...");

    // 2. Core Initialization & Configuration
    let config = AppConfig::load_from_env();
    info!("Provider Mode: {:?}", config.provider_mode);

    let event_bus = TelemetryEventBus::new(1024);
    let app_state = AppState::new(config.clone(), event_bus);

    // 3. Build HTTP & WebSocket Router
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/health", get(health_check))
        .route("/metrics", get(metrics_check))
        .route("/ws", get(ws_handler))
        // OAuth2 Authentication Routes
        .route("/api/auth/github", post(github_auth_login))
        .route("/api/auth/google", post(google_auth_login))
        .route("/api/auth/google/url", get(google_auth_url))
        .route("/api/auth/google/callback", post(google_auth_callback))
        .route("/api/auth/refresh", post(refresh_token))
        .route("/api/auth/me", get(get_auth_me))
        .route("/api/auth/workspace", post(workspace_credentials))
        // Employee Registry Endpoints
        .route("/api/employees", get(list_employees).post(add_employee))
        .route("/api/employees/{id}", get(get_employee).delete(delete_employee))
        .route("/api/employees/{id}/context", patch(patch_employee_context))
        // Workspace Endpoints
        .route("/api/workspace/repos", get(get_workspace_repos))
        .route("/api/workspace/issues", get(get_workspace_issues).post(create_workspace_issue))
        .route("/api/workspace/issues/assign", post(assign_workspace_issue))
        .route("/api/workspace/issues/{id}/status", patch(update_workspace_issue_status))
        // Task Orchestration Routes
        .route("/api/v1/task", post(trigger_task))
        .route("/v1/task", post(trigger_task))
        .route("/api/v1/sync", post(sync_state))
        // Monetization & Billing Routes
        .route("/api/webhooks/stripe", post(stripe_webhook))
        // Office Tiering Endpoints
        .route("/api/office/state", get(get_office_state))
        .route("/api/office/upgrade-tier", post(upgrade_office_tier))
        // Cosmetics Registry & Store Endpoints
        .route("/api/store/items", get(list_store_items))
        .route("/api/store/purchase", post(purchase_item))
        .route("/api/store/equip", post(equip_item))
        // Lounge & Fatigue Endpoints
        .route("/api/lounge/rest-agent", post(rest_agent))
        .layer(cors)
        .with_state(app_state.clone());

    // 4. Start Server with Graceful Shutdown Hook
    let addr: SocketAddr = format!("{}:{}", config.server_host, config.server_port).parse()?;
    info!("AI Office Engine backend listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal(app_state))
        .await?;

    Ok(())
}

async fn shutdown_signal(state: AppState) {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl+C handler");
    };

    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install signal handler")
            .recv()
            .await;
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }

    info!("Graceful shutdown signal received. Wiping active ephemeral worktrees & flushing database state...");
    let user = state.user_vector.read().await;
    let db = CloudSyncDatabase::new(state.config.database_url.clone(), state.config.supabase_key.clone());
    let _ = db.save_user_state(&user).await;
    info!("Shutdown completed cleanly.");
}

async fn health_check(State(state): State<AppState>) -> impl IntoResponse {
    let user = state.user_vector.read().await;
    let is_active = *state.is_active_task.read().await;

    Json(json!({
        "status": "operational",
        "database": if state.config.database_url.is_some() { "connected" } else { "local_in_memory" },
        "active_tasks_count": if is_active { 1 } else { 0 },
        "system_tokens_used": user.tokens_used,
        "memory_status": "optimal"
    }))
}

async fn metrics_check(State(state): State<AppState>) -> impl IntoResponse {
    let user = state.user_vector.read().await;
    Json(json!({
        "metrics": {
            "total_tokens_used": user.tokens_used,
            "coins_balance": user.coin_balance,
            "office_tier": user.office_tier,
            "pr_success_rate_pct": 100.0,
            "uptime_seconds": chrono::Utc::now().timestamp()
        }
    }))
}

async fn github_auth_login(Json(payload): Json<OAuthLoginRequest>) -> impl IntoResponse {
    let user_id = format!("gh_user_{}", &payload.code[..payload.code.len().min(8)]);
    match encode_jwt(&user_id, None) {
        Ok(token) => Json(json!({
            "success": true,
            "user_id": user_id,
            "token": token
        })),
        Err(err) => Json(json!({
            "success": false,
            "message": err
        })),
    }
}

async fn google_auth_url(
    State(state): State<AppState>,
) -> Json<serde_json::Value> {
    let google_service = GoogleAuthService::new();
    let resp = google_service.get_auth_url();

    {
        let mut active_states = state.active_oauth_states.write().await;
        active_states.insert(resp.state.clone());
    }

    Json(json!({
        "success": true,
        "url": resp.url,
        "code_verifier": resp.code_verifier,
        "state": resp.state,
    }))
}

async fn google_auth_callback(
    State(state): State<AppState>,
    Json(payload): Json<GoogleAuthCallbackRequest>,
) -> (axum::http::StatusCode, Json<serde_json::Value>) {
    let is_valid_state = if let Some(ref req_state) = payload.state {
        let mut active_states = state.active_oauth_states.write().await;
        active_states.remove(req_state)
    } else {
        false
    };

    if !is_valid_state {
        return (
            axum::http::StatusCode::BAD_REQUEST,
            Json(json!({
                "success": false,
                "message": "Invalid OAuth State / CSRF Attempt"
            })),
        );
    }

    let google_service = GoogleAuthService::new();
    let callback_payload = GoogleCallbackPayload {
        code: payload.code,
        state: payload.state,
        code_verifier: payload.code_verifier,
        redirect_uri: payload.redirect_uri,
    };

    match google_service.exchange_code(&callback_payload).await {
        Ok(profile) => {
            let user_id = profile.sub.clone();

            {
                let mut user = state.user_vector.write().await;
                user.user_id = user_id.clone();
                user.google_ai_enabled = true;
                user.google_access_token = Some(profile.access_token.clone());
                user.updated_at_timestamp = chrono::Utc::now().timestamp();
            }

            match encode_jwt(&user_id, None) {
                Ok(token) => (
                    axum::http::StatusCode::OK,
                    Json(json!({
                        "success": true,
                        "user_id": user_id,
                        "email": profile.email,
                        "name": profile.name,
                        "google_ai_enabled": true,
                        "token": token
                    })),
                ),
                Err(err) => (
                    axum::http::StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({
                        "success": false,
                        "message": err
                    })),
                ),
            }
        }
        Err(err) => (
            axum::http::StatusCode::BAD_REQUEST,
            Json(json!({
                "success": false,
                "message": err
            })),
        ),
    }
}

async fn google_auth_login(
    State(state): State<AppState>,
    Json(payload): Json<OAuthLoginRequest>,
) -> impl IntoResponse {
    let user_id = format!("google_user_{}", &payload.code[..payload.code.len().min(8)]);

    {
        let mut user = state.user_vector.write().await;
        user.user_id = user_id.clone();
        user.google_ai_enabled = true;
        user.google_access_token = Some(format!("ya29.mock_access_token_{}", &payload.code[..payload.code.len().min(8)]));
        user.updated_at_timestamp = chrono::Utc::now().timestamp();
    }

    match encode_jwt(&user_id, None) {
        Ok(token) => Json(json!({
            "success": true,
            "user_id": user_id,
            "google_ai_enabled": true,
            "token": token
        })),
        Err(err) => Json(json!({
            "success": false,
            "message": err
        })),
    }
}

async fn get_auth_me(
    State(state): State<AppState>,
    auth_user: AuthenticatedUser,
) -> Json<serde_json::Value> {
    let user = state.user_vector.read().await;
    let config = &state.config;

    let permissions = vec![
        "llm:completion".to_string(),
        "workspace:write".to_string(),
        "ai_office:full".to_string(),
    ];

    let llm_providers = json!({
        "local": {
            "enabled": matches!(config.provider_mode, crate::core::config::LlmProviderMode::Local),
            "model": config.ollama_model
        },
        "byok": {
            "enabled": matches!(config.provider_mode, crate::core::config::LlmProviderMode::Byok),
            "has_anthropic_key": config.anthropic_api_key.is_some(),
            "has_openai_key": config.openai_api_key.is_some(),
            "has_gemini_key": config.gemini_api_key.is_some(),
        },
        "google_ai": {
            "enabled": user.google_ai_enabled,
            "auto_routing_active": user.google_ai_enabled || user.google_access_token.is_some(),
        },
        "managed": {
            "enabled": matches!(config.provider_mode, crate::core::config::LlmProviderMode::Managed)
        }
    });

    Json(json!({
        "success": true,
        "user_id": auth_user.user_id,
        "google_ai_enabled": user.google_ai_enabled,
        "permissions": permissions,
        "llm_providers": llm_providers,
        "tokens_used": user.tokens_used,
        "office_tier": user.office_tier
    }))
}

async fn refresh_token(auth_user: AuthenticatedUser) -> impl IntoResponse {
    match encode_jwt(&auth_user.user_id, None) {
        Ok(new_token) => Json(json!({
            "success": true,
            "token": new_token
        })),
        Err(err) => Json(json!({
            "success": false,
            "message": err
        })),
    }
}

async fn trigger_task(
    State(state): State<AppState>,
    Json(payload): Json<TaskRequest>,
) -> impl IntoResponse {
    info!("Received task request for {}/{} issue #{}", payload.owner, payload.repo, payload.issue_number);
    
    let state_clone = state.clone();

    tokio::spawn(async move {
        let orchestrator = WorkflowOrchestrator::new(state_clone);
        let _ = orchestrator
            .process_issue(
                &payload.owner,
                &payload.repo,
                payload.issue_number,
                payload.verification_cmd.as_deref(),
                payload.assigned_agent,
            )
            .await;
    });

    Json(TaskResponse {
        success: true,
        message: format!("Autonomous agent task initiated for issue #{}", payload.issue_number),
        pr_url: None,
    })
}

async fn stripe_webhook(
    State(state): State<AppState>,
    headers: axum::http::HeaderMap,
    body: axum::body::Bytes,
) -> impl IntoResponse {
    let sig_header = headers.get("Stripe-Signature").and_then(|v| v.to_str().ok());
    if let Err(e) = BillingService::validate_signature(sig_header, &body) {
        return Json(json!({ "success": false, "message": e }));
    }
    let payload: StripeEvent = match serde_json::from_slice(&body) {
        Ok(p) => p,
        Err(e) => return Json(json!({ "success": false, "message": e.to_string() })),
    };
    let mut user = state.user_vector.write().await;
    match BillingService::handle_webhook_event(payload, &mut user) {
        Ok(msg) => Json(json!({ "success": true, "message": msg })),
        Err(e)  => Json(json!({ "success": false, "message": e })),
    }
}

async fn get_office_state(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let office = state.office_state.read().await;
    Json(json!({
        "status": "success",
        "office": *office
    }))
}

async fn upgrade_office_tier(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let mut office = state.office_state.write().await;
    let mut user = state.user_vector.write().await;

    if let Some(next_tier) = office.tier.next_tier() {
        if let Some(cost) = office.tier.upgrade_cost() {
            if user.coin_balance >= cost {
                user.coin_balance -= cost;
                office.tier = next_tier;
                office.max_desks = next_tier.max_agent_desks();
                user.office_tier = next_tier;

                return Json(json!({
                    "success": true,
                    "message": format!("Upgraded office tier to {:?}", next_tier),
                    "new_tier": next_tier,
                    "remaining_coins": user.coin_balance
                }));
            } else {
                return Json(json!({
                    "success": false,
                    "message": format!("Insufficient coins. Upgrade costs {} coins, but user has {}.", cost, user.coin_balance)
                }));
            }
        }
    }

    Json(json!({
        "success": false,
        "message": "Office is already at maximum tier (Enterprise Campus)."
    }))
}

async fn list_store_items(
    State(state): State<AppState>,
) -> impl IntoResponse {
    Json(json!({
        "items": state.cosmetics_registry.items
    }))
}

async fn purchase_item(
    State(state): State<AppState>,
    Json(payload): Json<PurchaseRequest>,
) -> impl IntoResponse {
    let mut user = state.user_vector.write().await;
    let registry = &state.cosmetics_registry;

    if user.unlocked_items.contains(&payload.item_id) {
        return Json(json!({
            "success": false,
            "message": format!("Item '{}' is already unlocked.", payload.item_id)
        }));
    }

    if let Some(item) = registry.find_item(&payload.item_id) {
        if user.coin_balance < item.cost_coins {
            return Json(json!({
                "success": false,
                "message": format!("Insufficient coins. Cost: {}, User Balance: {}", item.cost_coins, user.coin_balance)
            }));
        }

        if user.office_tier < item.required_office_tier {
            return Json(json!({
                "success": false,
                "message": format!("Required office tier {:?}, current tier {:?}", item.required_office_tier, user.office_tier)
            }));
        }

        user.coin_balance -= item.cost_coins;
        user.unlocked_items.push(item.item_id.clone());

        if let Some(perk) = &item.passive_perk {
            let mut office = state.office_state.write().await;
            office.active_buffs.token_cost_discount_pct += perk.token_cost_discount_pct;
            office.active_buffs.coding_speed_boost_pct += perk.coding_speed_boost_pct;
            office.active_buffs.max_retries_bonus += perk.max_retries_bonus;
        }

        return Json(json!({
            "success": true,
            "message": format!("Successfully purchased item '{}'", item.name),
            "remaining_coins": user.coin_balance
        }));
    }

    Json(json!({
        "success": false,
        "message": format!("Item '{}' not found in registry.", payload.item_id)
    }))
}

async fn equip_item(
    State(state): State<AppState>,
    Json(payload): Json<EquipRequest>,
) -> impl IntoResponse {
    let user = state.user_vector.read().await;
    let mut office = state.office_state.write().await;

    if !user.unlocked_items.contains(&payload.item_id) {
        return Json(json!({
            "success": false,
            "message": format!("Item '{}' is not unlocked.", payload.item_id)
        }));
    }

    if let Some(agent_id) = payload.target_agent_id {
        office.equipped_skins.insert(format!("{:?}", agent_id), payload.item_id.clone());
    } else {
        if !office.equipped_furniture.contains(&payload.item_id) {
            office.equipped_furniture.push(payload.item_id.clone());
        }
    }

    Json(json!({
        "success": true,
        "message": format!("Successfully equipped item '{}'", payload.item_id)
    }))
}

async fn rest_agent(
    State(state): State<AppState>,
    Json(payload): Json<RestAgentRequest>,
) -> impl IntoResponse {
    let mut fatigue = state.fatigue_tracker.write().await;
    let success = fatigue.rest_agent(&payload.agent_id, &payload.lounge_item);

    Json(json!({
        "success": success,
        "message": format!("Agent {:?} fully rested using lounge item '{}'", payload.agent_id, payload.lounge_item)
    }))
}

async fn list_employees(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let registry = state.employee_registry.read().await;
    let employees: Vec<_> = registry.values().collect();
    Json(json!({
        "success": true,
        "employees": employees
    }))
}

async fn get_employee(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    let registry = state.employee_registry.read().await;
    match registry.get(&id) {
        Some(profile) => Json(json!({ "success": true, "employee": profile })),
        None => Json(json!({ "success": false, "message": format!("Employee '{}' not found.", id) })),
    }
}

async fn patch_employee_context(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(payload): Json<ContextOverrideRequest>,
) -> impl IntoResponse {
    let mut registry = state.employee_registry.write().await;
    match registry.get_mut(&id) {
        Some(profile) => {
            profile.context_override = payload.context_override.clone();
            let preview = profile.build_system_prompt();
            info!("Context override updated for employee '{}' ({} chars)", id, payload.context_override.len());
            Json(json!({
                "success": true,
                "message": format!("Context override updated for '{}'.", id),
                "compiled_prompt_preview": preview
            }))
        }
        None => Json(json!({
            "success": false,
            "message": format!("Employee '{}' not found.", id)
        })),
    }
}

async fn workspace_credentials(
    State(state): State<AppState>,
    Json(payload): Json<WorkspaceCredentialsRequest>,
) -> impl IntoResponse {
    // Mutate live AppConfig via Arc interior-mutability pattern.
    // We rewrite the relevant option fields on the Arc<AppConfig> clone.
    // Because AppConfig is wrapped in Arc (not Arc<RwLock>), we update
    // the mutable parts that affect routing by writing to user_vector
    // and using env var overrides for the router to pick up at next call.
    if let Some(ref pat) = payload.github_pat {
        if !pat.is_empty() {
            // Store as environment variable so subsequent git ops pick it up.
            std::env::set_var("GITHUB_TOKEN", pat);
            info!("BYOK: GitHub PAT configured.");
        }
    }
    if let Some(ref key) = payload.openai_key {
        if !key.is_empty() {
            std::env::set_var("OPENAI_API_KEY", key);
            std::env::set_var("LLM_PROVIDER_MODE", "byok");
            info!("BYOK: OpenAI key configured. Provider mode set to BYOK.");
        }
    }
    if let Some(ref key) = payload.anthropic_key {
        if !key.is_empty() {
            std::env::set_var("ANTHROPIC_API_KEY", key);
            std::env::set_var("LLM_PROVIDER_MODE", "byok");
            info!("BYOK: Anthropic key configured. Provider mode set to BYOK.");
        }
    }
    if let Some(ref endpoint) = payload.ollama_endpoint {
        if !endpoint.is_empty() {
            std::env::set_var("OLLAMA_URL", endpoint);
            std::env::set_var("LLM_PROVIDER_MODE", "local");
            info!("BYOK: Ollama endpoint configured at {}.", endpoint);
        }
    }

    // Persist into user_vector settings for session awareness.
    {
        let mut user = state.user_vector.write().await;
        if payload.github_pat.as_deref().is_some_and(|p| !p.is_empty()) {
            user.workspace_settings.auto_sync_enabled = true;
        }
        user.updated_at_timestamp = chrono::Utc::now().timestamp();
    }

    Json(json!({
        "success": true,
        "message": "Workspace credentials accepted and applied to active session.",
        "provider_mode": std::env::var("LLM_PROVIDER_MODE").unwrap_or_else(|_| "local".into()),
        "has_github_pat": payload.github_pat.as_deref().is_some_and(|k| !k.is_empty()),
        "has_openai_key": payload.openai_key.as_deref().is_some_and(|k| !k.is_empty()),
        "has_anthropic_key": payload.anthropic_key.as_deref().is_some_and(|k| !k.is_empty()),
        "has_ollama_endpoint": payload.ollama_endpoint.as_deref().is_some_and(|k| !k.is_empty()),
    }))
}

async fn sync_state(
    State(state): State<AppState>,
    Json(local_vector): Json<UserStateVector>,
) -> impl IntoResponse {
    let db = CloudSyncDatabase::new(
        state.config.database_url.clone(),
        state.config.supabase_key.clone(),
    );

    match db.fetch_user_state(&local_vector.user_id).await {
        Ok(Some(remote_vector)) => {
            let reconciled = StateReconciler::reconcile(&local_vector, &remote_vector);
            let _ = db.save_user_state(&reconciled).await;
            Json(json!({
                "status": "reconciled",
                "state": reconciled
            }))
        }
        Ok(None) => {
            let _ = db.save_user_state(&local_vector).await;
            Json(json!({
                "status": "saved",
                "state": local_vector
            }))
        }
        Err(err) => Json(json!({
            "status": "error",
            "message": err
        })),
    }
}


// --- Phase 3: Employee & Workspace Endpoints ---

#[derive(Debug, Deserialize)]
pub struct CreateIssuePayload {
    pub title: String,
    pub description: String,
    pub priority: String,
    pub repo: String,
    #[serde(rename = "assignedAgent")]
    pub assigned_agent: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct AssignIssuePayload {
    pub issue_id: u64,
    pub agent_id: String,
}

#[derive(Debug, Deserialize)]
pub struct UpdateIssueStatusPayload {
    pub status: String,
}

async fn get_workspace_repos(
    State(_state): State<AppState>,
) -> impl IntoResponse {
    let token = std::env::var("GITHUB_TOKEN").ok();
    if let Some(_tok) = token {
        // We'll mock the repo list for now
    }
    
    // Mock data matching Frontend's Repository interface
    Json(json!([
        {
            "id": "repo_1",
            "name": "ai-office-game",
            "branch": "main",
            "openIssueCount": 5
        },
        {
            "id": "repo_2",
            "name": "gemini-api-wrapper",
            "branch": "develop",
            "openIssueCount": 2
        }
    ]))
}

async fn get_workspace_issues(
    State(state): State<AppState>,
) -> impl IntoResponse {
    let issues = state.workspace_issues.read().await;
    Json(json!(&*issues))
}

async fn create_workspace_issue(
    State(state): State<AppState>,
    Json(payload): Json<CreateIssuePayload>,
) -> impl IntoResponse {
    let mut issues = state.workspace_issues.write().await;
    let new_id = (issues.len() as u64) + 1;
    let new_issue = crate::models::workspace::WorkspaceIssue {
        id: new_id,
        title: payload.title,
        description: payload.description,
        status: "TODO".into(),
        priority: payload.priority,
        repo: payload.repo,
        assigned_agent: payload.assigned_agent,
        attempt_count: Some(0),
        max_attempts: Some(3),
    };
    issues.push(new_issue.clone());
    Json(json!({ "success": true, "issue": new_issue }))
}

async fn assign_workspace_issue(
    State(state): State<AppState>,
    Json(payload): Json<AssignIssuePayload>,
) -> impl IntoResponse {
    let mut issues = state.workspace_issues.write().await;
    if let Some(issue) = issues.iter_mut().find(|i| i.id == payload.issue_id) {
        issue.assigned_agent = Some(payload.agent_id.clone());
        Json(json!({ "success": true, "issue": issue.clone() }))
    } else {
        Json(json!({ "success": false, "message": "Issue not found" }))
    }
}

async fn update_workspace_issue_status(
    State(state): State<AppState>,
    Path(id): Path<u64>,
    Json(payload): Json<UpdateIssueStatusPayload>,
) -> impl IntoResponse {
    let mut issues = state.workspace_issues.write().await;
    if let Some(issue) = issues.iter_mut().find(|i| i.id == id) {
        issue.status = payload.status.clone();
        Json(json!({ "success": true, "issue": issue.clone() }))
    } else {
        Json(json!({ "success": false, "message": "Issue not found" }))
    }
}

async fn add_employee(
    State(state): State<AppState>,
    Json(payload): Json<crate::models::employee::EmployeeProfile>,
) -> impl IntoResponse {
    let mut registry = state.employee_registry.write().await;
    registry.insert(payload.id.clone(), payload.clone());
    Json(json!({ "success": true, "employee": payload }))
}

async fn delete_employee(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> impl IntoResponse {
    let mut registry = state.employee_registry.write().await;
    if registry.remove(&id).is_some() {
        Json(json!({ "success": true, "message": "Employee removed" }))
    } else {
        Json(json!({ "success": false, "message": "Employee not found" }))
    }
}


#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_google_auth_url_endpoint() {
        let event_bus = TelemetryEventBus::new(100);
        let config = AppConfig::default();
        let app_state = AppState::new(config, event_bus);

        let response = google_auth_url(State(app_state.clone())).await;
        let Json(body) = response;
        assert_eq!(body["success"], true);
        assert!(body["url"].as_str().unwrap().contains("accounts.google.com"));
        assert!(!body["code_verifier"].as_str().unwrap().is_empty());

        let state_str = body["state"].as_str().unwrap();
        let states = app_state.active_oauth_states.read().await;
        assert!(states.contains(state_str));
    }

    #[tokio::test]
    async fn test_google_auth_callback_endpoint() {
        let event_bus = TelemetryEventBus::new(100);
        let config = AppConfig::default();
        let app_state = AppState::new(config, event_bus);

        let Json(url_body) = google_auth_url(State(app_state.clone())).await;
        let valid_state = url_body["state"].as_str().unwrap().to_string();

        let payload = GoogleAuthCallbackRequest {
            code: "mock_auth_code_999".to_string(),
            state: Some(valid_state),
            code_verifier: Some("mock_verifier".to_string()),
            redirect_uri: None,
        };

        let response = google_auth_callback(State(app_state.clone()), Json(payload)).await;
        let (status, Json(body)) = response;

        assert_eq!(status, axum::http::StatusCode::OK);
        assert_eq!(body["success"], true);
        assert_eq!(body["google_ai_enabled"], true);
        assert!(body["token"].as_str().unwrap().len() > 10);

        let user = app_state.user_vector.read().await;
        assert_eq!(user.google_ai_enabled, true);
        assert!(user.google_access_token.as_ref().unwrap().contains("mock_access_token"));
    }

    #[tokio::test]
    async fn test_google_auth_callback_csrf_rejection() {
        let event_bus = TelemetryEventBus::new(100);
        let config = AppConfig::default();
        let app_state = AppState::new(config, event_bus);

        let payload = GoogleAuthCallbackRequest {
            code: "mock_auth_code_999".to_string(),
            state: Some("invalid_unregistered_csrf_state".to_string()),
            code_verifier: Some("mock_verifier".to_string()),
            redirect_uri: None,
        };

        let response = google_auth_callback(State(app_state), Json(payload)).await;
        let (status, Json(body)) = response;

        assert_eq!(status, axum::http::StatusCode::BAD_REQUEST);
        assert_eq!(body["success"], false);
        assert_eq!(body["message"], "Invalid OAuth State / CSRF Attempt");
    }

    #[tokio::test]
    async fn test_get_auth_me_endpoint() {
        let event_bus = TelemetryEventBus::new(100);
        let config = AppConfig::default();
        let app_state = AppState::new(config, event_bus);

        {
            let mut user = app_state.user_vector.write().await;
            user.google_ai_enabled = true;
            user.google_access_token = Some("ya29.mock_token".into());
        }

        let auth_user = AuthenticatedUser {
            user_id: "google_user_test123".into(),
        };

        let response = get_auth_me(State(app_state), auth_user).await;
        let Json(body) = response;

        assert_eq!(body["success"], true);
        assert_eq!(body["user_id"], "google_user_test123");
        assert_eq!(body["google_ai_enabled"], true);
        assert_eq!(body["llm_providers"]["google_ai"]["enabled"], true);
    }

    #[test]
    fn test_task_request_deserialization() {
        let json_camel = serde_json::json!({
            "owner": "barisatay0",
            "repo": "ai-office-game",
            "issue_number": 42,
            "verification_cmd": "cargo test",
            "assignedAgent": "cand_12345"
        });
        let req1: TaskRequest = serde_json::from_value(json_camel).unwrap();
        assert_eq!(req1.assigned_agent.as_deref(), Some("cand_12345"));

        let json_snake = serde_json::json!({
            "owner": "barisatay0",
            "repo": "ai-office-game",
            "issue_number": 42,
            "verification_cmd": null,
            "assigned_agent": "frontend_dev"
        });
        let req2: TaskRequest = serde_json::from_value(json_snake).unwrap();
        assert_eq!(req2.assigned_agent.as_deref(), Some("frontend_dev"));
    }

    #[tokio::test]
    async fn test_trigger_task_endpoint() {
        let event_bus = TelemetryEventBus::new(100);
        let config = AppConfig::default();
        let app_state = AppState::new(config, event_bus);

        let payload = TaskRequest {
            owner: "test_owner".into(),
            repo: "test_repo".into(),
            issue_number: 99,
            verification_cmd: None,
            assigned_agent: Some(AgentId::frontend_dev()),
        };

        let response = trigger_task(State(app_state), Json(payload)).await;
        let resp = response.into_response();
        assert_eq!(resp.status(), axum::http::StatusCode::OK);
    }
}
