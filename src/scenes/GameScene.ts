import Phaser from 'phaser';
import { InputManager } from '../game/InputManager';
import { Pan } from '../game/Pan';

export class GameScene extends Phaser.Scene {
  private inputManager!: InputManager;
  private pan!: Pan;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    this.inputManager = new InputManager(this);
    this.pan = new Pan(this);
  }

  update(): void {
    this.inputManager.update();
    this.pan.update(this.inputManager.isHolding);
  }
}
