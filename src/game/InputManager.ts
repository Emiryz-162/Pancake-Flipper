import Phaser from 'phaser';

export class InputManager {
  private scene: Phaser.Scene;
  private enabled = true;

  /** Oyuncu şu an basılı tutuyor mu */
  isHolding = false;

  /** Basılı tutma süresi (ms) — her pointer up'ta sıfırlanır */
  holdDuration = 0;

  /** Basılı tutmaya başlama zamanı (ms) */
  private holdStartTime = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.scene.input.on('pointerdown', this.onPointerDown, this);
    this.scene.input.on('pointerup', this.onPointerUp, this);
  }

  private onPointerDown(): void {
    if (!this.enabled) {
      return;
    }
    this.isHolding = true;
    this.holdStartTime = this.scene.time.now;
    this.holdDuration = 0;
  }

  private onPointerUp(): void {
    if (!this.enabled) {
      return;
    }
    this.isHolding = false;
    this.holdDuration = this.scene.time.now - this.holdStartTime;
  }

  /** Her frame çağrılır — holdDuration'ı günceller */
  update(): void {
    if (!this.enabled) {
      return;
    }
    if (this.isHolding) {
      this.holdDuration = this.scene.time.now - this.holdStartTime;
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.isHolding = false;
      this.holdDuration = 0;
    }
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onPointerDown, this);
    this.scene.input.off('pointerup', this.onPointerUp, this);
  }
}
