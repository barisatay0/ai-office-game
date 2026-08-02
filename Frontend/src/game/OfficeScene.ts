import Phaser from 'phaser';
import { useAppStore } from '../store/useAppStore';
import type { AgentId, AgentState, OfficeTier } from '../types/telemetry';

export class OfficeScene extends Phaser.Scene {
  private tileWidth = 64;
  private tileHeight = 32;
  private gridSize = 12; // 12x12 grid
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
  private deskContainer!: Phaser.GameObjects.Container;
  private propContainer!: Phaser.GameObjects.Container;
  private storeUnsubscribe?: () => void;
  private handleGlobalPointerUp?: () => void;

  constructor() {
    super({ key: 'OfficeScene' });
  }

  create() {
    const { width, height } = this.scale;

    // Create main containers centered in scene
    this.gridContainer = this.add.container(width / 2, height / 3);
    this.propContainer = this.add.container(width / 2, height / 3);
    this.deskContainer = this.add.container(width / 2, height / 3);

    // Initial grid and prop render
    this.renderIsometricFloor();
    this.renderWhiteboardProp();
    this.renderDesksAndAgents();

    // Camera setup
    this.cameras.main.setZoom(1.0);
    this.cameras.main.centerOn(width / 2, height / 3);

    // Input handlers for pan and zoom
    this.setupCameraControls();

    // Window-Level Global PointerUp Fallback to prevent drag lock when releasing outside or on modal
    this.handleGlobalPointerUp = () => {
      this.isDragging = false;
    };
    window.addEventListener('pointerup', this.handleGlobalPointerUp);
    window.addEventListener('mouseup', this.handleGlobalPointerUp);

    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.storeUnsubscribe) this.storeUnsubscribe();
      if (this.handleGlobalPointerUp) {
        window.removeEventListener('pointerup', this.handleGlobalPointerUp);
        window.removeEventListener('mouseup', this.handleGlobalPointerUp);
      }
    });

    this.events.on(Phaser.Scenes.Events.DESTROY, () => {
      if (this.storeUnsubscribe) this.storeUnsubscribe();
      if (this.handleGlobalPointerUp) {
        window.removeEventListener('pointerup', this.handleGlobalPointerUp);
        window.removeEventListener('mouseup', this.handleGlobalPointerUp);
      }
    });

    // Subscribe to Zustand store updates & modal visibility flags
    this.storeUnsubscribe = useAppStore.subscribe((state) => {
      // Pause input and reset drag flags if any modal is open
      const isAnyModalOpen = state.isWhiteboardOpen || state.isStoreOpen || !!state.inspectedAgentId;
      if (isAnyModalOpen) {
        this.isDragging = false;
        this.input.enabled = false;
        if (this.input.activePointer) {
          this.input.activePointer.isDown = false;
        }
      } else {
        this.input.enabled = true;
        this.isDragging = false;
      }

      let needsReRender = false;
      if (state.officeTier !== this.currentTier) {
        this.currentTier = state.officeTier;
        needsReRender = true;
      }

      const statesChanged = JSON.stringify(state.agentStates) !== JSON.stringify(this.agentStates);
      if (statesChanged) {
        this.agentStates = { ...state.agentStates };
        needsReRender = true;
      }

      if (needsReRender) {
        this.renderDesksAndAgents();
      }
    });
  }

  /**
   * Standard 2:1 Isometric Projection Formula
   */
  public isoToScreen(isoX: number, isoY: number): { x: number; y: number } {
    return {
      x: (isoX - isoY) * (this.tileWidth / 2),
      y: (isoX + isoY) * (this.tileHeight / 2),
    };
  }

  private renderIsometricFloor() {
    this.gridContainer.removeAll(true);
    const graphics = this.add.graphics();

    const halfGrid = Math.floor(this.gridSize / 2);

    for (let isoX = -halfGrid; isoX < halfGrid; isoX++) {
      for (let isoY = -halfGrid; isoY < halfGrid; isoY++) {
        const top = this.isoToScreen(isoX, isoY);
        const right = this.isoToScreen(isoX + 1, isoY);
        const bottom = this.isoToScreen(isoX + 1, isoY + 1);
        const left = this.isoToScreen(isoX, isoY + 1);

        const isChecker = (isoX + isoY) % 2 === 0;
        const fillColor = isChecker ? 0x1e293b : 0x0f172a;
        const strokeColor = 0x334155;

        graphics.fillStyle(fillColor, 0.95);
        graphics.beginPath();
        graphics.moveTo(top.x, top.y);
        graphics.lineTo(right.x, right.y);
        graphics.lineTo(bottom.x, bottom.y);
        graphics.lineTo(left.x, left.y);
        graphics.closePath();
        graphics.fillPath();

        graphics.lineStyle(1, strokeColor, 0.4);
        graphics.strokePath();
      }
    }

    this.gridContainer.add(graphics);
  }

  private renderWhiteboardProp() {
    this.propContainer.removeAll(true);
    const pos = this.isoToScreen(-4, -4);

    const whiteboardGroup = this.add.container(pos.x, pos.y);
    const graphics = this.add.graphics();

    // Whiteboard stand & surface
    graphics.fillStyle(0x0f172a, 1);
    graphics.fillRect(-24, -45, 48, 30);
    graphics.fillStyle(0xf8fafc, 0.95);
    graphics.fillRect(-22, -43, 44, 26);

    // Frame border
    graphics.lineStyle(2, 0x6366f1, 1);
    graphics.strokeRect(-24, -45, 48, 30);

    // Stand Legs
    graphics.lineStyle(2, 0x334155, 1);
    graphics.lineBetween(-16, -15, -20, 5);
    graphics.lineBetween(16, -15, 20, 5);

    // Label text
    const label = this.add.text(0, -56, '📋 WHITEBOARD', {
      fontSize: '9px',
      fontFamily: 'Inter, sans-serif',
      fontStyle: 'bold',
      color: '#818cf8',
      backgroundColor: '#0f172aee',
      padding: { x: 4, y: 2 },
    });
    label.setOrigin(0.5);

    whiteboardGroup.add(graphics);
    whiteboardGroup.add(label);

    // Hitbox for click interaction
    const hitArea = new Phaser.Geom.Rectangle(-28, -60, 56, 70);
    whiteboardGroup.setInteractive(hitArea, Phaser.Geom.Rectangle.Contains);

    whiteboardGroup.on('pointerover', () => {
      this.input.setDefaultCursor('pointer');
      label.setColor('#a5b4fc');
    });
    whiteboardGroup.on('pointerout', () => {
      this.input.setDefaultCursor('default');
      label.setColor('#818cf8');
    });
    whiteboardGroup.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) {
        this.isDragging = false;
        useAppStore.getState().openWhiteboardModal();
      }
    });

    this.propContainer.add(whiteboardGroup);
  }

  private getDeskSlots(tier: OfficeTier): { isoX: number; isoY: number; agentId?: AgentId }[] {
    const agents: AgentId[] = ['team_lead', 'frontend_dev', 'backend_dev', 'devops_dev', 'code_reviewer'];
    let coordinates: { isoX: number; isoY: number }[] = [];

    switch (tier) {
      case 'garage':
        coordinates = [{ isoX: 0, isoY: 0 }];
        break;
      case 'co_working_hub':
        coordinates = [
          { isoX: -2, isoY: 0 },
          { isoX: 0, isoY: 0 },
          { isoX: 2, isoY: 0 },
        ];
        break;
      case 'tech_office':
        coordinates = [
          { isoX: -2, isoY: -2 },
          { isoX: 2, isoY: -2 },
          { isoX: 0, isoY: 0 },
          { isoX: -2, isoY: 2 },
          { isoX: 2, isoY: 2 },
        ];
        break;
      case 'enterprise_campus':
        coordinates = [
          { isoX: -3, isoY: -3 },
          { isoX: -1, isoY: -3 },
          { isoX: 1, isoY: -3 },
          { isoX: 3, isoY: -3 },
          { isoX: -3, isoY: 3 },
          { isoX: -1, isoY: 3 },
          { isoX: 1, isoY: 3 },
          { isoX: 3, isoY: 3 },
        ];
        break;
    }

    return coordinates.map((coord, idx) => ({
      ...coord,
      agentId: agents[idx],
    }));
  }

  private renderDesksAndAgents() {
    this.deskContainer.removeAll(true);
    const slots = this.getDeskSlots(this.currentTier);

    slots.forEach((slot) => {
      const screenPos = this.isoToScreen(slot.isoX, slot.isoY);
      const deskGroup = this.createIsometricDesk(screenPos.x, screenPos.y, slot.agentId);
      this.deskContainer.add(deskGroup);
    });
  }

  private createIsometricDesk(x: number, y: number, agentId?: AgentId): Phaser.GameObjects.Container {
    const container = this.add.container(x, y);
    const graphics = this.add.graphics();

    const state: AgentState = agentId ? this.agentStates[agentId] || 'IDLE' : 'IDLE';
    const stateColor = this.getStateColorHex(state);

    const w = 40;
    const h = 20;

    // Top face
    graphics.fillStyle(0x334155, 1);
    graphics.beginPath();
    graphics.moveTo(0, -h / 2);
    graphics.lineTo(w / 2, 0);
    graphics.lineTo(0, h / 2);
    graphics.lineTo(-w / 2, 0);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(1.5, 0x64748b, 1);
    graphics.strokePath();

    // Front Left Face
    graphics.fillStyle(0x1e293b, 1);
    graphics.beginPath();
    graphics.moveTo(-w / 2, 0);
    graphics.lineTo(0, h / 2);
    graphics.lineTo(0, h / 2 + 12);
    graphics.lineTo(-w / 2, 12);
    graphics.closePath();
    graphics.fillPath();

    // Front Right Face
    graphics.fillStyle(0x0f172a, 1);
    graphics.beginPath();
    graphics.moveTo(0, h / 2);
    graphics.lineTo(w / 2, 0);
    graphics.lineTo(w / 2, 12);
    graphics.lineTo(0, h / 2 + 12);
    graphics.closePath();
    graphics.fillPath();

    // Computer Monitor Frame & Glowing Screen
    graphics.fillStyle(0x0f172a, 1);
    graphics.fillRect(-8, -h / 2 - 16, 16, 12);
    graphics.fillStyle(stateColor, 0.95);
    graphics.fillRect(-6, -h / 2 - 14, 12, 8);

    container.add(graphics);

    if (agentId) {
      const badgeY = -h / 2 - 32;
      const formattedName = agentId.replace('_', ' ').toUpperCase();

      const bgText = this.add.text(0, badgeY, `${formattedName}\n[${state}]`, {
        fontSize: '10px',
        fontFamily: 'Inter, sans-serif',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#0f172aee',
        padding: { x: 6, y: 4 },
        align: 'center',
      });
      bgText.setOrigin(0.5);

      const border = this.add.graphics();
      border.lineStyle(1.5, stateColor, 0.9);
      border.strokeRect(
        bgText.x - bgText.width / 2 - 2,
        bgText.y - bgText.height / 2 - 2,
        bgText.width + 4,
        bgText.height + 4
      );

      container.add(border);
      container.add(bgText);

      // Make agent desk interactive for inspection modal
      const deskHitbox = new Phaser.Geom.Rectangle(-w / 2 - 5, -h / 2 - 35, w + 10, h + 45);
      container.setInteractive(deskHitbox, Phaser.Geom.Rectangle.Contains);

      container.on('pointerover', () => {
        this.input.setDefaultCursor('pointer');
      });
      container.on('pointerout', () => {
        this.input.setDefaultCursor('default');
      });
      container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.button === 0) {
          this.isDragging = false;
          useAppStore.getState().inspectAgent(agentId);
        }
      });
    }

    return container;
  }

  private getStateColorHex(state: AgentState): number {
    switch (state) {
      case 'BURNOUT':
        return 0xf43f5e;
      case 'IDLE':
        return 0x94a3b8;
      case 'PLANNING':
        return 0x38bdf8;
      case 'CODING':
        return 0xa855f7;
      case 'REVIEWING':
        return 0xf59e0b;
      case 'VERIFYING':
        return 0x10b981;
      default:
        return 0x94a3b8;
    }
  }

  private setupCameraControls() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      // Only drag if input is enabled and left click
      if (this.input.enabled && pointer.button === 0) {
        this.isDragging = true;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isDragging && this.input.enabled) {
        const dx = (pointer.x - this.dragStartX) / this.cameras.main.zoom;
        const dy = (pointer.y - this.dragStartY) / this.cameras.main.zoom;
        this.cameras.main.scrollX -= dx;
        this.cameras.main.scrollY -= dy;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointerup', () => {
      this.isDragging = false;
    });

    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gameObjects: any, _deltaX: number, deltaY: number) => {
      if (this.input.enabled) {
        const currentZoom = this.cameras.main.zoom;
        const newZoom = Phaser.Math.Clamp(currentZoom - deltaY * 0.0015, 0.5, 2.0);
        this.cameras.main.setZoom(newZoom);
      }
    });
  }
}
