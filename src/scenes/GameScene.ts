import Phaser from 'phaser';
import { InputManager } from '../game/InputManager';
import { Pan } from '../game/Pan';
import { Pancake } from '../game/Pancake';

export class GameScene extends Phaser.Scene {
  private inputManager!: InputManager;
  private pan!: Pan;
  private pancake!: Pancake;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    this.inputManager = new InputManager(this);
    this.pan = new Pan(this);
    this.pancake = new Pancake(this);

    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    });
  }

  private handlePreUpdate(): void {
    this.inputManager.update();
    this.pan.update(this.inputManager.isHolding);
    this.pancake.prePhysicsUpdate();
  }

  update(): void {
    this.pancake.update();
  }
}
