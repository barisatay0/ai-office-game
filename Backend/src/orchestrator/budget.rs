use tracing::{info, warn};

pub struct TokenBudgetTracker {
    max_budget: usize,
    accumulated_tokens: usize,
}

impl TokenBudgetTracker {
    pub fn new(max_budget: usize) -> Self {
        Self {
            max_budget,
            accumulated_tokens: 0,
        }
    }

    pub fn record_usage(&mut self, input_tokens: usize, output_tokens: usize) {
        let total = input_tokens + output_tokens;
        self.accumulated_tokens += total;
        info!(
            "Token usage recorded: +{total} tokens (Cycle Total: {}/{})",
            self.accumulated_tokens, self.max_budget
        );
    }

    pub fn is_over_budget(&self) -> bool {
        self.accumulated_tokens >= self.max_budget
    }

    #[allow(dead_code)]
    pub fn remaining_tokens(&self) -> usize {
        self.max_budget.saturating_sub(self.accumulated_tokens)
    }

    pub fn handle_budget_exceeded(&self, issue_number: u64) -> String {
        warn!(
            "Token budget limit reached ({}/{}). Truncating active task.",
            self.accumulated_tokens, self.max_budget
        );
        format!(
            "Automated Progress Update: Token budget cap of {} tokens reached for issue #{issue_number}. Partial work has been committed to feature branch.",
            self.max_budget
        )
    }
}
