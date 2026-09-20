import Phaser from 'phaser';
import { useAppStore } from '../store/useAppStore';
import type { AgentId, AgentState, OfficeTier } from '../types';

/** Returns the currently equipped value for a given effectKey, or undefined. */
function getEquippedEffect(effectKey: string): string | undefined {
  const items = useAppStore.getState().storeItemRegistry;
  const equipped = items.find((i) => i.isEquipped && i.effectKey === effectKey);
  return equipped?.effectValue;
}

/** Parses a CSS hex color string like '#7c3aed' to a Phaser hex number. */
function cssHexToPhaser(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

// Role color map for agent character heads (programmatic rendering)
const AGENT_COLORS: Record<string, number> = {
  team_lead:      0xf59e0b, // amber
  frontend_dev:   0x818cf8, // indigo
  backend_dev:    0x34d399, // emerald
  devops_dev:     0xfb923c, // orange
  code_reviewer:  0xf472b6, // pink
};

export class OfficeScene extends Phaser.Scene {
  private tileWidth = 64;
  private tileHeight = 32;
  private gridSize = 12;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private currentTier: OfficeTier = 'garage';
  private agentStates: Record<AgentId, AgentState> = {
    team_lead: 'IDLE',
    frontend_dev: 'IDLE',
    backend_dev: 'IDLE',
    devops_dev: 'IDLE',
    code_reviewer: 'IDLE',
  };

  private gridContainer!: Phaser.GameObjects.Container;
  private propContainer!: Phaser.GameObjects.Container;
  private deskContainersMap: Map<AgentId, Phaser.GameObjects.Container> = new Map();
  private whiteboardText!: Phaser.GameObjects.Text;
  private storeUnsubscribe?: () => void;
  private handleGlobalPointerUp?: () => void;
  private monitorTweens: Map<string, Phaser.Tweens.Tween> = new Map();
  private lastMetadataSnapshot = '';
  private resizeListener?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super({ key: 'OfficeScene' });
  }

  preload() {
    // No external assets — all graphics are drawn programmatically.
  }

  create() {
    const { width, height } = this.scale;

    // Disable browser right-click context menu for in-game object rotation
    this.input.mouse?.disableContextMenu();

    // Create main containers centered in scene
    this.gridContainer = this.add.container(width / 2, height / 3);
    this.propContainer = this.add.container(width / 2, height / 3);

    
    // Generate particle textures
    const createTextTexture = (key: string, text: string, color: string, font: string = '24px monospace') => {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 16, 16);
      }
      this.textures.addCanvas(key, canvas);
    };
    createTextTexture('particle_plus', '+', '#4ade80');
    createTextTexture('particle_exclaim', '!', '#f87171');
    createTextTexture('particle_confetti', '🎉', '#ffffff', '16px sans-serif');

    this.renderIsometricFloor();
    this.renderWhiteboardProp();
    this.renderDesksAndAgents();

    this.cameras.main.setZoom(1.0);
    this.cameras.main.centerOn(width / 2, height / 3);

    this.setupCameraControls();

    this.resizeListener = (gameSize: Phaser.Structs.Size) => {
      const { width: w, height: h } = gameSize;
      this.gridContainer.setPosition(w / 2, h / 3);
      this.propContainer.setPosition(w / 2, h / 3);
      this.cameras.main.centerOn(w / 2, h / 3);
      this.renderDesksAndAgents();
    };
    this.scale.on('resize', this.resizeListener);

    this.handleGlobalPointerUp = () => {
      this.isDragging = false;
    };
    window.addEventListener('pointerup', this.handleGlobalPointerUp);
    window.addEventListener('mouseup', this.handleGlobalPointerUp);

    const cleanup = () => {
      this.clearMonitorTweens();
      if (this.resizeListener) this.scale.off('resize', this.resizeListener);
      if (this.storeUnsubscribe) this.storeUnsubscribe();
      if (this.handleGlobalPointerUp) {
        window.removeEventListener('pointerup', this.handleGlobalPointerUp);
        window.removeEventListener('mouseup', this.handleGlobalPointerUp);
      }
    };
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.on(Phaser.Scenes.Events.DESTROY, cleanup);

    // Snapshot equipped item IDs to detect equip changes
    let lastEquippedSnapshot = useAppStore
      .getState()
      .storeItemRegistry.filter((i) => i.isEquipped)
      .map((i) => i.id)
      .join(',');

    this.storeUnsubscribe = useAppStore.subscribe((state) => {
      const isAnyModalOpen =
        state.isWhiteboardOpen || state.isStoreOpen || !!state.inspectedAgentId;

      if (isAnyModalOpen) {
        this.isDragging = false;
        this.input.enabled = false;
        if (this.input.activePointer) this.input.activePointer.isDown = false;
      } else {
        this.input.enabled = true;
        this.isDragging = false;
      }

      let needsReRender = false;

      
      // Whiteboard issue counter
      const activeIssues = state.issues.filter((t) => t.status !== 'DONE').length || 0;
      if (this.whiteboardText) {
        this.whiteboardText.setText(`📋 WHITEBOARD (${activeIssues})`);
      }

      // Check if employees changed
      const employeesChanged = JSON.stringify(Object.keys(state.employees)) !== JSON.stringify(Object.keys(this.deskContainersMap));
      if (employeesChanged) {
        needsReRender = true;
      }

      if (state.officeTier !== this.currentTier) {
        this.currentTier = state.officeTier;
        needsReRender = true;
      }

      const statesChanged =
        JSON.stringify(state.agentStates) !== JSON.stringify(this.agentStates);
      if (statesChanged) {
        for (const [id, newState] of Object.entries(state.agentStates)) {
          if (this.agentStates[id] === 'BURNOUT' && newState === 'IDLE') {
            this.animateLoungeRest(id);
          }
        }
        this.agentStates = { ...state.agentStates };
        needsReRender = true;
      }

      const metadataSnapshot = JSON.stringify(state.agentMetadata);
      if (metadataSnapshot !== this.lastMetadataSnapshot) {
        this.lastMetadataSnapshot = metadataSnapshot;
        needsReRender = true;
      }

      // Re-render when equipped items change (desk color, skins, etc.)
      const currentEquipped = state.storeItemRegistry
        .filter((i) => i.isEquipped)
        .map((i) => i.id)
        .join(',');
      if (currentEquipped !== lastEquippedSnapshot) {
        lastEquippedSnapshot = currentEquipped;
        needsReRender = true;
      }

      if (needsReRender) this.renderDesksAndAgents();
    });
  }

  // ─── Tween Management ────────────────────────────────────────────────────────

  private clearMonitorTweens() {
    this.monitorTweens.forEach((tween) => {
      if (tween?.isPlaying()) {
        tween.stop();
        tween.remove();
      }
    });
    this.monitorTweens.clear();
  }

  // ─── Isometric Math ───────────────────────────────────────────────────────────

  public cartesianToIsometric(tileX: number, tileY: number): { x: number; y: number } {
    return {
      x: (tileX - tileY) * (this.tileWidth / 2),
      y: (tileX + tileY) * (this.tileHeight / 2),
    };
  }

  public snapToIsometricGrid(worldX: number, worldY: number): { x: number; y: number } {
    const originX = this.scale.width / 2;
    const originY = this.scale.height / 3;
    const localX = worldX - originX;
    const localY = worldY - originY;

    const normX = localX / (this.tileWidth / 2);
    const normY = localY / (this.tileHeight / 2);

    const isoX = Math.round(0.5 * (normX + normY));
    const isoY = Math.round(0.5 * (normY - normX));

    const snapped = this.cartesianToIsometric(isoX, isoY);
    return {
      x: originX + snapped.x,
      y: originY + snapped.y,
    };
  }

  // ─── Floor ────────────────────────────────────────────────────────────────────

  private renderIsometricFloor() {
    this.gridContainer.removeAll(true);
    const graphics = this.add.graphics();
    const halfGrid = Math.floor(this.gridSize / 2);

    for (let isoX = -halfGrid; isoX < halfGrid; isoX++) {
      for (let isoY = -halfGrid; isoY < halfGrid; isoY++) {
        const top    = this.cartesianToIsometric(isoX,     isoY);
        const right  = this.cartesianToIsometric(isoX + 1, isoY);
        const bottom = this.cartesianToIsometric(isoX + 1, isoY + 1);
        const left   = this.cartesianToIsometric(isoX,     isoY + 1);

        const fillColor  = (isoX + isoY) % 2 === 0 ? 0x3D251E : 0x2C1A14;
        const strokeColor = 0x5C3A21;

        graphics.fillStyle(fillColor, 0.95);
        graphics.beginPath();
        graphics.moveTo(top.x,    top.y);
        graphics.lineTo(right.x,  right.y);
        graphics.lineTo(bottom.x, bottom.y);
        graphics.lineTo(left.x,   left.y);
        graphics.closePath();
        graphics.fillPath();

        graphics.lineStyle(1, strokeColor, 0.4);
        graphics.strokePath();
      }
    }

    this.gridContainer.add(graphics);
  }

  // ─── Whiteboard Prop ─────────────────────────────────────────────────────────

  private renderWhiteboardProp() {
    this.propContainer.removeAll(true);
    const pos = this.cartesianToIsometric(-5, -5);
    const whiteboardGroup = this.add.container(pos.x, pos.y);

    // Draw a clean vector whiteboard
    const gfx = this.add.graphics();

    // Frame / board face
    gfx.fillStyle(0xFFF8E7, 1);
    gfx.fillRect(-28, -68, 56, 38);

    // Board border
    gfx.lineStyle(2, 0x8B5E3C, 1);
    gfx.strokeRect(-28, -68, 56, 38);

    // Stand legs
    gfx.lineStyle(2, 0x5C3A21, 1);
    gfx.beginPath();
    gfx.moveTo(0, -30);
    gfx.lineTo(-6, -10);
    gfx.moveTo(0, -30);
    gfx.lineTo(6, -10);
    gfx.strokePath();

    whiteboardGroup.add(gfx);

        const activeIssues = useAppStore.getState().issues.filter((t) => t.status !== 'DONE').length || 0;
    const label = this.add.text(0, -38, `📋 WHITEBOARD (${activeIssues})`, {

      fontSize: '8px',
      fontFamily: 'Outfit, monospace',
      fontStyle: 'bold',
      color: '#f59e0b',
      backgroundColor: '#2C1A14ee',
      padding: { x: 4, y: 2 },
    });
    label.setOrigin(0.5, 0.5);
    whiteboardGroup.add(label);
    this.whiteboardText = label;

    // Hitbox sized to the rendered board
    const hitArea = new Phaser.Geom.Rectangle(-30, -72, 60, 72);
    whiteboardGroup.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);
    whiteboardGroup.setDepth(pos.y + 600);

    whiteboardGroup.on('pointerover', () => {
      this.input.setDefaultCursor('pointer');
      label.setColor('#fbbf24');
      gfx.lineStyle(2, 0xf59e0b, 1);
      gfx.strokeRect(-28, -68, 56, 38);
    });
    whiteboardGroup.on('pointerout', () => {
      this.input.setDefaultCursor('default');
      label.setColor('#f59e0b');
    });
    whiteboardGroup.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) {
        this.isDragging = false;
        useAppStore.getState().openWhiteboardModal();
      }
    });

    this.propContainer.add(whiteboardGroup);
  }

  // ─── Desk Slot Layout ─────────────────────────────────────────────────────────

  private getDeskSlots(tier: OfficeTier, requiredCount: number = 5): { x: number; y: number }[] {
    const baseSlots: Record<OfficeTier, { x: number; y: number }[]> = {
      garage: [
        { x: 0,    y: 0 },
        { x: -3,   y: 0 },
        { x: 3,    y: 0 },
        { x: -1.5, y: 3 },
        { x: 1.5,  y: 3 },
      ],
      co_working_hub: [
        { x: 0,  y: -2 },
        { x: -3, y: -2 },
        { x: 3,  y: -2 },
        { x: -3, y: 1 },
        { x: 0,  y: 1 },
        { x: 3,  y: 1 },
        { x: -1.5, y: 4 },
        { x: 1.5,  y: 4 },
      ],
      tech_office: [
        { x: -4, y: -3 }, { x: -1.5, y: -3 }, { x: 1.5, y: -3 }, { x: 4, y: -3 },
        { x: -4, y: -0.5 }, { x: -1.5, y: -0.5 }, { x: 1.5, y: -0.5 }, { x: 4, y: -0.5 },
        { x: -4, y: 2 }, { x: -1.5, y: 2 }, { x: 1.5, y: 2 }, { x: 4, y: 2 },
        { x: -1.5, y: 4.5 }, { x: 1.5, y: 4.5 },
      ],
      enterprise_campus: [
        { x: -5, y: -4 }, { x: -2.5, y: -4 }, { x: 0, y: -4 }, { x: 2.5, y: -4 }, { x: 5, y: -4 },
        { x: -5, y: -2 }, { x: -2.5, y: -2 }, { x: 0, y: -2 }, { x: 2.5, y: -2 }, { x: 5, y: -2 },
        { x: -5, y: 0 },  { x: -2.5, y: 0 },  { x: 0, y: 0 },  { x: 2.5, y: 0 },  { x: 5, y: 0 },
        { x: -5, y: 2 },  { x: -2.5, y: 2 },  { x: 0, y: 2 },  { x: 2.5, y: 2 },  { x: 5, y: 2 },
        { x: -5, y: 4 },  { x: -2.5, y: 4 },  { x: 0, y: 4 },  { x: 2.5, y: 4 },  { x: 5, y: 4 },
      ],
    };

    const slots = [...(baseSlots[tier] || baseSlots.garage)];

    // If active employees exceed base slots, dynamically generate non-overlapping grid positions
    let radius = 2;
    while (slots.length < requiredCount) {
      for (let dx = -radius; dx <= radius; dx += 2) {
        for (let dy = -radius; dy <= radius; dy += 2) {
          if (dx === -5 && dy === -5) continue; // Avoid whiteboard spot
          if (!slots.some((s) => Math.abs(s.x - dx) < 1.2 && Math.abs(s.y - dy) < 1.2)) {
            slots.push({ x: dx, y: dy });
            if (slots.length >= requiredCount) break;
          }
        }
        if (slots.length >= requiredCount) break;
      }
      radius += 2;
    }

    return slots;
  }

  // ─── Desks & Agents ───────────────────────────────────────────────────────────

  private renderDesksAndAgents() {
    this.clearMonitorTweens();

    const state = useAppStore.getState();
    const employees = state.employees;
    const activeAgents = Object.values(employees).filter(e => e.isActive);
    
    const slots = this.getDeskSlots(this.currentTier, activeAgents.length);
    const { width, height } = this.scale;
    const offsetX = width / 2;
    const offsetY = height / 3;

    // Fade out and destroy removed agents
    const activeIds = activeAgents.map(a => a.id);
    for (const [id, container] of this.deskContainersMap.entries()) {
      if (!activeIds.includes(id)) {
        this.tweens.add({
          targets: container,
          alpha: 0,
          duration: 500,
          onComplete: () => {
            container.destroy();
          }
        });
        this.deskContainersMap.delete(id);
      }
    }

    // Add or update active agents
    activeAgents.forEach((agent, index) => {
      const slot = slots[index] || { x: index * 2, y: index * 2 };
      const screenPos = this.cartesianToIsometric(slot.x, slot.y);
      const targetX = offsetX + screenPos.x;
      const targetY = offsetY + screenPos.y;
      
      let container = this.deskContainersMap.get(agent.id);
      
      if (!container) {
        // Create new
        container = this.createDeskUnit(targetX, targetY, agent.id);
        container.setDepth(screenPos.y + 1000);
        container.setAlpha(0);
        this.deskContainersMap.set(agent.id, container);
        
        this.tweens.add({
          targets: container,
          alpha: 1,
          duration: 500
        });
      } else {
        container.removeAll(true);
        this.buildDeskUnitInternals(container, agent.id);
        
        if (container.x !== targetX || container.y !== targetY) {
          this.tweens.add({
            targets: container,
            x: targetX,
            y: targetY,
            depth: screenPos.y + 1000,
            duration: 500,
            ease: 'Sine.easeInOut'
          });
        } else {
          container.setDepth(screenPos.y + 1000);
        }
      }
    });
  }

  private createDeskUnit(screenX: number, screenY: number, agentId: AgentId): Phaser.GameObjects.Container {
    const container = this.add.container(screenX, screenY);
    this.buildDeskUnitInternals(container, agentId);
    this.setupDeskInteraction(container, agentId);
    return container;
  }

  private buildDeskUnitInternals(container: Phaser.GameObjects.Container, agentId: AgentId) {
    const state = this.agentStates[agentId] || 'IDLE';
    const stateColor = this.getStateColorHex(state);
    const employee = useAppStore.getState().employees[agentId];
    const roleKey = employee?.role ? String(employee.role).toLowerCase() : agentId;
    const agentColor = (employee && AGENT_COLORS[roleKey]) || AGENT_COLORS[agentId] || 0x818cf8;

    // 1. Chair
    const chair = this.add.graphics();
    chair.fillStyle(0x4a2c1a, 1);
    chair.fillRect(-10, -22, 20, 14);
    chair.fillStyle(0x3a1e0e, 1);
    chair.fillRect(-8, -10, 16, 4);
    chair.setData('flippable', true);
    container.add(chair);

    // 2. Agent character
    const agent = this.add.graphics();
    agent.fillStyle(agentColor, 1);
    agent.fillRect(-5, -36, 10, 12);
    agent.fillStyle(agentColor, 1);
    agent.fillCircle(0, -42, 6);
    agent.fillStyle(0x1A0E0A, 1);
    agent.fillCircle(-2, -43, 1);
    agent.fillCircle(2, -43, 1);
    agent.setData('flippable', true);
    container.add(agent);

    const isWorking = ['CODING', 'PLANNING', 'REVIEWING', 'VERIFYING'].includes(state);
    const bobTarget = agent.y - 2;
    const bobTween = this.tweens.add({
      targets: agent,
      y: bobTarget,
      duration: isWorking ? 350 : 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.monitorTweens.set(`${agentId}_bob`, bobTween);

    // 3. Desk surface
    const desk = this.add.graphics();
    const w = 44;
    const h = 22;

    const equippedDeskCss = getEquippedEffect('desk_color');
    const deskTopColor = equippedDeskCss ? cssHexToPhaser(equippedDeskCss) : 0x7a4e2a;
    desk.fillStyle(deskTopColor, 1);
    desk.beginPath();
    desk.moveTo(0,     -h);
    desk.lineTo(w / 2, -h / 2);
    desk.lineTo(0,      0);
    desk.lineTo(-w / 2, -h / 2);
    desk.closePath();
    desk.fillPath();

    desk.fillStyle(0x5C3A21, 1);
    desk.beginPath();
    desk.moveTo(-w / 2, -h / 2);
    desk.lineTo(0,       0);
    desk.lineTo(0,       12);
    desk.lineTo(-w / 2, -h / 2 + 12);
    desk.closePath();
    desk.fillPath();

    desk.fillStyle(0x3D251E, 1);
    desk.beginPath();
    desk.moveTo(0,      0);
    desk.lineTo(w / 2, -h / 2);
    desk.lineTo(w / 2, -h / 2 + 12);
    desk.lineTo(0,      12);
    desk.closePath();
    desk.fillPath();

    desk.lineStyle(1, 0x8B5E3C, 0.8);
    desk.strokeRect(-w / 2, -h, w, h);

    desk.fillStyle(0x1A0E0A, 1);
    desk.fillRect(-6, -h - 8, 12, 8);
    desk.fillStyle(stateColor, 0.9);
    desk.fillRect(-5, -h - 7, 10, 6);

    desk.setData('flippable', true);
    container.add(desk);

    // Particles
    if (state === 'CODING') {
      const emitter = this.add.particles(0, -40, 'particle_plus', {
        speed: { min: 20, max: 40 },
        angle: { min: 250, max: 290 },
        scale: { start: 0.5, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 1000,
        frequency: 400,
        blendMode: 'ADD'
      });
      container.add(emitter);
    } else if (state === 'BURNOUT') {
      const emitter = this.add.particles(0, -50, 'particle_exclaim', {
        speed: { min: 10, max: 20 },
        angle: { min: 260, max: 280 },
        scale: { start: 0.6, end: 0.8 },
        alpha: { start: 1, end: 0 },
        lifespan: 800,
        frequency: 300
      });
      container.add(emitter);
    }

    if (useAppStore.getState().previousAgentStates[agentId] !== 'IDLE' && state === 'IDLE') {
       const emitter = this.add.particles(0, -40, 'particle_confetti', {
         speed: { min: 50, max: 100 },
         angle: { min: 200, max: 340 },
         gravityY: 150,
         scale: { start: 0.8, end: 0 },
         lifespan: 1500,
         quantity: 15,
         emitting: false
       });
       container.add(emitter);
       emitter.explode(15);
    }

    this.createThoughtBubble(container, agentId, state);
    this.createStatusBadge(container, agentId, state, stateColor);
  }

  // ─── Thought Bubble ──────────────────────────────────────────────────────────

  private createThoughtBubble(
    container: Phaser.GameObjects.Container,
    agentId: AgentId,
    state: AgentState
  ) {
    if (!['CODING', 'PLANNING', 'VERIFYING', 'BURNOUT'].includes(state)) return;

    const metadata = useAppStore.getState().agentMetadata[agentId];
    let bubbleText = '';
    if (state === 'BURNOUT') {
      bubbleText = '⚠️ Overheated! Rest in Lounge';
    } else if (state === 'CODING') {
      bubbleText = metadata?.targetFile ? `📝 ${metadata.targetFile}` : '⚡ Coding...';
    } else if (state === 'PLANNING') {
      bubbleText = '📐 Formulating plan...';
    } else if (state === 'VERIFYING') {
      bubbleText = '🧪 Running verification...';
    }

    const bubbleGroup = this.add.container(0, -104);
    const textObj = this.add.text(0, 0, bubbleText, {
      fontSize: '9px',
      fontFamily: 'Outfit, monospace',
      fontStyle: 'bold',
      color: state === 'BURNOUT' ? '#fda4af' : '#67e8f9',
      backgroundColor: '#1A0E0Af0',
      padding: { x: 6, y: 3 },
      align: 'center',
    });
    textObj.setOrigin(0.5, 0.5);
    textObj.setStroke('#3D251E', 2);
    bubbleGroup.add(textObj);

    const floatTween = this.tweens.add({
      targets: bubbleGroup,
      y: -107,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.monitorTweens.set(`${agentId}_bubble`, floatTween);

    container.add(bubbleGroup);
  }

  // ─── Status Badge ─────────────────────────────────────────────────────────────

  private createStatusBadge(
    container: Phaser.GameObjects.Container,
    agentId: AgentId,
    state: AgentState,
    _stateColor: number
  ) {
    const employee = useAppStore.getState().employees[agentId];
    const formattedName = employee?.displayName ?? agentId.replace(/_/g, ' ').toUpperCase();
    const badgeText = `${formattedName}\n[${state}]`;

    const text = this.add.text(0, -72, badgeText, {
      fontSize: '10px',
      fontFamily: 'Outfit, monospace',
      fontStyle: 'bold',
      color: '#FFF8E7',
      backgroundColor: '#2C1A14f0',
      padding: { x: 8, y: 4 },
      align: 'center',
    });
    text.setStroke('#1A0E0A', 3);
    text.setOrigin(0.5, 1.0);
    container.add(text);

    if (state === 'BURNOUT') {
      const tween = this.tweens.add({
        targets: text,
        alpha: { from: 0.3, to: 1.0 },
        duration: 350,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.monitorTweens.set(agentId, tween);
    }
  }

  // ─── Desk Interaction (Drag / Rotate / Inspect) ───────────────────────────────

  private setupDeskInteraction(container: Phaser.GameObjects.Container, agentId: AgentId) {
    const w = 44;
    const hitbox = new Phaser.Geom.Rectangle(-w / 2 - 5, -80, w + 10, 90);
    container.setInteractive(hitbox, Phaser.Geom.Rectangle.Contains);
    this.input.setDraggable(container);

    let pointerDownX = 0;
    let pointerDownY = 0;
    let wasDragged   = false;

    container.on('pointerover', () => this.input.setDefaultCursor('pointer'));
    container.on('pointerout',  () => this.input.setDefaultCursor('default'));

    container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Right-click → toggle horizontal flip on Graphics
      if (pointer.button === 2) {
        const currentFacing = container.getData('facing') || 'right';
        const newFacing = currentFacing === 'right' ? 'left' : 'right';
        container.setData('facing', newFacing);
        const newScale = newFacing === 'left' ? -1 : 1;

        container.list.forEach((child) => {
          if (child instanceof Phaser.GameObjects.Graphics) {
            child.setScale(newScale, 1);
          }
        });
        return;
      }
      pointerDownX = pointer.x;
      pointerDownY = pointer.y;
      wasDragged   = false;
    });

    container.on('dragstart', () => {
      wasDragged = true;
      this.isDragging = false; // prevent camera from panning simultaneously
      container.setAlpha(0.75);
    });

    container.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.isDragging = false;
      container.setPosition(dragX, dragY);
      container.setDepth(dragY + 2000); // float above everything while dragging
    });

    container.on('dragend', () => {
      container.setAlpha(1.0);
      const snapped = this.snapToIsometricGrid(container.x, container.y);
      container.setPosition(snapped.x, snapped.y);
      container.setDepth(snapped.y + 1000);
      // Delay clearing wasDragged so pointerup click guard fires correctly
      setTimeout(() => { wasDragged = false; }, 60);
    });

    container.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return;
      const dist = Phaser.Math.Distance.Between(pointerDownX, pointerDownY, pointer.x, pointer.y);
      if (dist < 8 && !wasDragged) {
        useAppStore.getState().inspectAgent(agentId);
      }
    });
  }

  // ─── Lounge Walking Animation ────────────────────────────────────────────────

  public animateLoungeRest(agentId: AgentId) {
    const container = this.deskContainersMap.get(agentId);
    if (!container) return;

    const origX = container.x;
    const origY = container.y;
    const whiteboardPos = this.cartesianToIsometric(-5, -5);
    const targetX = this.scale.width / 2 + whiteboardPos.x;
    const targetY = this.scale.height / 3 + whiteboardPos.y;

    this.tweens.add({
      targets: container,
      x: targetX,
      y: targetY,
      duration: 800,
      ease: 'Power2',
      onComplete: () => {
        const emitter = this.add.particles(targetX, targetY - 40, 'particle_plus', {
          speed: { min: 20, max: 60 },
          scale: { start: 1, end: 0 },
          alpha: { start: 1, end: 0 },
          lifespan: 1000,
          gravityY: -50,
        });
        emitter.explode(10);

        this.time.delayedCall(1200, () => {
          emitter.destroy();
          this.tweens.add({
            targets: container,
            x: origX,
            y: origY,
            duration: 800,
            ease: 'Power2',
          });
        });
      },
    });
  }

  // ─── State Color Map ──────────────────────────────────────────────────────────

  private getStateColorHex(state: AgentState): number {
    switch (state) {
      case 'BURNOUT':   return 0xe11d48;
      case 'IDLE':      return 0x9a3412;
      case 'PLANNING':  return 0x0284c7;
      case 'CODING':    return 0x9333ea;
      case 'REVIEWING': return 0xd97706;
      case 'VERIFYING': return 0x059669;
      default:          return 0x9a3412;
    }
  }

  // ─── Camera Controls ─────────────────────────────────────────────────────────

  private setupCameraControls() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Only pan if clicking empty floor — no interactive object was hit
      const hits = this.input.hitTestPointer(pointer);
      if (hits.length === 0 && pointer.button === 0 && this.input.enabled) {
        this.isDragging = true;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging && this.input.enabled) {
        const zoom = this.cameras.main.zoom;
        this.cameras.main.scrollX -= (pointer.x - this.dragStartX) / zoom;
        this.cameras.main.scrollY -= (pointer.y - this.dragStartY) / zoom;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointerup', () => { this.isDragging = false; });

    this.input.on('wheel',
      (_p: Phaser.Input.Pointer, _go: unknown, _dx: number, deltaY: number) => {
        if (this.input.enabled) {
          const newZoom = Phaser.Math.Clamp(
            this.cameras.main.zoom - deltaY * 0.0015,
            0.5, 2.0
          );
          this.cameras.main.setZoom(newZoom);
        }
      }
    );
  }
}
