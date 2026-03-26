import {
  PAN_WIDTH,
  PAN_HEIGHT,
  PAN_REST_X,
  PAN_REST_Y,
  PAN_REST_ANGLE,
  PAN_TILT_ANGLE,
  PAN_PIVOT_TO_CENTER_X,
  PAN_HANDLE_WIDTH,
  PAN_RAISE_LERP,
  PAN_DROP_LERP,
  PAN_MAX_ANGLE_STEP,
  PAN_FRICTION,
  PAN_STATIC_FRICTION,
  PAN_RESTITUTION,
  PAN_ANGULAR_VELOCITY_FRAMES,
  CATEGORY_PAN,
  CATEGORY_PANCAKE,
} from '../utils/constants';

type VelocityAwareBodyApi = {
  setPosition: (
    body: MatterJS.BodyType,
    position: { x: number; y: number },
    updateVelocity?: boolean
  ) => void;
  setAngle: (
    body: MatterJS.BodyType,
    angle: number,
    updateVelocity?: boolean
  ) => void;
};

export class Pan {
  private scene: Phaser.Scene;

  /** Matter.js static body */
  body: MatterJS.BodyType;

  /** Mevcut açı (radyan) — lerp ile güncellenir */
  private currentAngle = PAN_REST_ANGLE;

  /** Mevcut merkez Y pozisyonu — pivottan türetilir */
  private currentCenterY = PAN_REST_Y;

  /** Açı geçmişi — angular velocity hesabı için */
  private angleHistory: number[] = [];

  /** Debug/placeholder grafik */
  private graphics: Phaser.GameObjects.Graphics;

  /** Pivot noktası: sapın tutulduğu dünya uzayı noktası (sabit) */
  private pivotX = PAN_REST_X - PAN_PIVOT_TO_CENTER_X;
  private pivotY = PAN_REST_Y;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // Static rectangle body — fizik etkileşimi var ama kuvvetlerden etkilenmez
    this.body = scene.matter.add.rectangle(
      PAN_REST_X,
      PAN_REST_Y,
      PAN_WIDTH,
      PAN_HEIGHT,
      {
        isStatic: true,
        collisionFilter: {
          category: CATEGORY_PAN,
          mask: CATEGORY_PANCAKE,
        },
        friction: PAN_FRICTION,
        frictionStatic: PAN_STATIC_FRICTION,
        restitution: PAN_RESTITUTION,
        label: 'pan',
      }
    );

    // Placeholder grafik
    this.graphics = scene.add.graphics();

    // Açı geçmişini başlangıç değeriyle doldur
    for (let i = 0; i < PAN_ANGULAR_VELOCITY_FRAMES; i++) {
      this.angleHistory.push(PAN_REST_ANGLE);
    }
  }

  /**
   * Her frame çağrılır.
   * @param isHolding — oyuncu basılı tutuyor mu
   */
  update(isHolding: boolean): void {
    // Hedef açı ve Y pozisyonunu belirle
    const targetAngle = isHolding ? PAN_TILT_ANGLE : PAN_REST_ANGLE;
    const lerp = isHolding ? PAN_RAISE_LERP : PAN_DROP_LERP;

    // Açıyı lerp ile güncelle
    const angleDelta = (targetAngle - this.currentAngle) * lerp;
    const clampedDelta = Phaser.Math.Clamp(
      angleDelta,
      -PAN_MAX_ANGLE_STEP,
      PAN_MAX_ANGLE_STEP
    );
    this.currentAngle += clampedDelta;

    // Açı geçmişini kaydet (FIFO)
    this.angleHistory.push(this.currentAngle);
    if (this.angleHistory.length > PAN_ANGULAR_VELOCITY_FRAMES) {
      this.angleHistory.shift();
    }

    // Pivot etrafında döndürülmüş pozisyonu hesapla
    // Tavanın merkezi, sabit pivottan sağa doğru
    const offsetX = PAN_PIVOT_TO_CENTER_X;
    const offsetY = 0;
    const cos = Math.cos(this.currentAngle);
    const sin = Math.sin(this.currentAngle);
    const rotatedX = offsetX * cos - offsetY * sin;
    const rotatedY = offsetX * sin + offsetY * cos;

    const bodyX = this.pivotX + rotatedX;
    const bodyY = this.pivotY + rotatedY;
    this.currentCenterY = bodyY;

    // Kinematik taşıma hızını Matter'a bildir (collision çözümü daha tutarlı olur)
    const bodyApi = this.scene.matter.body as unknown as VelocityAwareBodyApi;
    bodyApi.setPosition(this.body, { x: bodyX, y: bodyY }, true);
    bodyApi.setAngle(this.body, this.currentAngle, true);

    // Placeholder grafiği çiz
    this.drawPlaceholder(bodyX, bodyY);
  }

  /**
   * Son N frame'deki açısal hız (rad/frame).
   * İleride omlet fırlatma kuvveti hesabında kullanılacak.
   */
  getAngularVelocity(): number {
    if (this.angleHistory.length < 2) return 0;
    const oldest = this.angleHistory[0];
    const newest = this.angleHistory[this.angleHistory.length - 1];
    return (newest - oldest) / this.angleHistory.length;
  }

  /** Tavanın üst yüzeyinin Y pozisyonu (yaklaşık) */
  getTopY(): number {
    return this.currentCenterY - PAN_HEIGHT / 2;
  }

  /** Bir noktayı (cx, cy) merkezi etrafında açıya göre döndürür */
  private rotatePoint(
    px: number, py: number,
    cx: number, cy: number,
    cos: number, sin: number
  ): { x: number; y: number } {
    const dx = px - cx;
    const dy = py - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    };
  }

  private drawPlaceholder(centerX: number, centerY: number): void {
    this.graphics.clear();
    const cos = Math.cos(this.currentAngle);
    const sin = Math.sin(this.currentAngle);

    // Tava yüzeyi — döndürülmüş dikdörtgen
    const hw = PAN_WIDTH / 2;
    const hh = PAN_HEIGHT / 2;
    const panCorners = [
      this.rotatePoint(centerX - hw, centerY - hh, centerX, centerY, cos, sin),
      this.rotatePoint(centerX + hw, centerY - hh, centerX, centerY, cos, sin),
      this.rotatePoint(centerX + hw, centerY + hh, centerX, centerY, cos, sin),
      this.rotatePoint(centerX - hw, centerY + hh, centerX, centerY, cos, sin),
    ];

    this.graphics.fillStyle(0x444444, 1);
    this.graphics.fillPoints(panCorners, true);

    // Sap — sol taraftaki küçük dikdörtgen
    const handleW = PAN_HANDLE_WIDTH;
    const handleH = PAN_HEIGHT + 4;
    const handleRight = centerX - hw;
    const handleTop = centerY - handleH / 2;
    const handleCorners = [
      this.rotatePoint(handleRight - handleW, handleTop, centerX, centerY, cos, sin),
      this.rotatePoint(handleRight, handleTop, centerX, centerY, cos, sin),
      this.rotatePoint(handleRight, handleTop + handleH, centerX, centerY, cos, sin),
      this.rotatePoint(handleRight - handleW, handleTop + handleH, centerX, centerY, cos, sin),
    ];

    this.graphics.fillStyle(0x8b4513, 1);
    this.graphics.fillPoints(handleCorners, true);
  }

  destroy(): void {
    this.scene.matter.world.remove(this.body);
    this.graphics.destroy();
  }
}
