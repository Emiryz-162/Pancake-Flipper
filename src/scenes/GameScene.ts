import Phaser from 'phaser';
import { InputManager } from '../game/InputManager';
import { Pan } from '../game/Pan';
import { Pancake } from '../game/Pancake';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  PANCAKE_RESPAWN_OFFSET_Y,
  PANCAKE_DESPAWN_MARGIN,
  PANCAKE_PENETRATION_PASSES,
} from '../utils/constants';

export class GameScene extends Phaser.Scene {
  private inputManager!: InputManager;
  private pan!: Pan;
  private pancake?: Pancake;

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    this.load.image('arm', 'assets/hand.png');
  }

  create(): void {
    this.inputManager = new InputManager(this);
    this.pan = new Pan(this);

    this.input.on('pointerdown', this.handlePointerDown, this);
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.handlePointerDown, this);
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
      if (this.pancake) {
        this.pancake.destroy();
        this.pancake = undefined;
      }
    });
  }

  private handlePointerDown(): void {
    if (this.pancake) {
      return;
    }

    const panCenter = this.pan.getCenter();
    const spawnY = this.pan.getTopY() - PANCAKE_RESPAWN_OFFSET_Y;
    this.pancake = new Pancake(this, panCenter.x, spawnY);
  }

  private handlePreUpdate(): void {
    this.inputManager.update();
    this.pan.update(this.inputManager.isHolding);

    if (!this.pancake) {
      return;
    }

    const guidePoint = this.pan.getGuidePoint();
    this.pancake.applySubtleGuide(guidePoint.x, guidePoint.y, this.pan.getTopY());
  }

  update(): void {
    if (!this.pancake) {
      return;
    }

    for (let i = 0; i < PANCAKE_PENETRATION_PASSES; i++) {
      this.pancake.resolvePenetrationAgainst(this.pan.body);
    }
    this.pancake.update();

    if (this.pancake.isOutOfBounds(GAME_WIDTH, GAME_HEIGHT, PANCAKE_DESPAWN_MARGIN)) {
      this.pancake.destroy();
      this.pancake = undefined;
    }
  }
}
