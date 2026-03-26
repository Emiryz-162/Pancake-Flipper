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
  FLIP_SCORE_ROTATION,
  SCORE_TEXT_X,
  SCORE_TEXT_Y,
} from '../utils/constants';

export class GameScene extends Phaser.Scene {
  private inputManager!: InputManager;
  private pan!: Pan;
  private pancake?: Pancake;
  private scoreText!: Phaser.GameObjects.Text;
  private score = 0;
  private previousPancakeAngle?: number;
  private flipProgress = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    this.load.image('arm', 'assets/hand.png');
  }

  create(): void {
    this.inputManager = new InputManager(this);
    this.pan = new Pan(this);
    this.createScoreUI();

    this.input.on('pointerdown', this.handlePointerDown, this);
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.handlePointerDown, this);
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
      if (this.pancake) {
        this.pancake.destroy();
        this.pancake = undefined;
      }
      if (this.scoreText) {
        this.scoreText.destroy();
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
    this.previousPancakeAngle = this.pancake.getOrientationAngle();
    this.flipProgress = 0;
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
    this.updateFlipScore();
    this.pancake.update();

    if (this.pancake.isOutOfBounds(GAME_WIDTH, GAME_HEIGHT, PANCAKE_DESPAWN_MARGIN)) {
      this.pancake.destroy();
      this.pancake = undefined;
      this.previousPancakeAngle = undefined;
      this.flipProgress = 0;
    }
  }

  private createScoreUI(): void {
    this.scoreText = this.add.text(SCORE_TEXT_X, SCORE_TEXT_Y, 'Score: 0', {
      fontFamily: 'Arial',
      fontSize: '38px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 5,
    });
    this.scoreText.setOrigin(0.5, 0.5);
    this.scoreText.setDepth(1000);
  }

  private updateFlipScore(): void {
    if (!this.pancake) {
      return;
    }

    const currentAngle = this.pancake.getOrientationAngle();
    if (this.previousPancakeAngle === undefined) {
      this.previousPancakeAngle = currentAngle;
      return;
    }

    const delta = Phaser.Math.Angle.Wrap(currentAngle - this.previousPancakeAngle);
    this.previousPancakeAngle = currentAngle;
    this.flipProgress += delta;

    let gained = 0;
    while (this.flipProgress >= FLIP_SCORE_ROTATION) {
      gained += 1;
      this.flipProgress -= FLIP_SCORE_ROTATION;
    }
    while (this.flipProgress <= -FLIP_SCORE_ROTATION) {
      gained += 1;
      this.flipProgress += FLIP_SCORE_ROTATION;
    }

    if (gained > 0) {
      this.score += gained;
      this.scoreText.setText(`Score: ${this.score}`);
    }
  }
}
