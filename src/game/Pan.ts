import {
  PAN_WIDTH,
  PAN_HEIGHT,
  PAN_REST_X,
  PAN_REST_Y,
  PAN_REST_ANGLE,
  PAN_TILT_ANGLE,
  PAN_PIVOT_TO_CENTER_X,
  PAN_RAISE_LERP,
  PAN_DROP_LERP,
  PAN_MAX_ANGLE_STEP,
  PAN_FRICTION,
  PAN_STATIC_FRICTION,
  PAN_RESTITUTION,
  PAN_GUIDE_OFFSET_Y,
  PAN_VISUAL_METAL_HEIGHT,
  PAN_VISUAL_EDGE_INSET,
  PAN_VISUAL_FRONT_RIM,
  PAN_VISUAL_HANDLE_LENGTH,
  PAN_VISUAL_HANDLE_THICKNESS,
  PAN_VISUAL_HANDLE_ATTACH_INSET,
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
  private currentCenterX = PAN_REST_X;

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
    this.currentCenterX = bodyX;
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

  getCenter(): { x: number; y: number } {
    return { x: this.currentCenterX, y: this.currentCenterY };
  }

  getGuidePoint(): { x: number; y: number } {
    return { x: this.currentCenterX, y: this.currentCenterY + PAN_GUIDE_OFFSET_Y };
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

    // Metal gövde — ince ve kenarları kırpılmış pan formu
    const metalHalfW = PAN_WIDTH / 2;
    const metalHalfH = PAN_VISUAL_METAL_HEIGHT / 2;
    const edgeInset = PAN_VISUAL_EDGE_INSET;
    const frontRim = PAN_VISUAL_FRONT_RIM;

    const panLocal = [
      { x: -metalHalfW + edgeInset, y: -metalHalfH },
      { x: metalHalfW - edgeInset, y: -metalHalfH - frontRim },
      { x: metalHalfW, y: 0 },
      { x: metalHalfW - edgeInset, y: metalHalfH + frontRim },
      { x: -metalHalfW + edgeInset, y: metalHalfH },
      { x: -metalHalfW, y: 0 },
    ];
    const panCorners = panLocal.map((p) =>
      this.rotatePoint(centerX + p.x, centerY + p.y, centerX, centerY, cos, sin)
    );

    this.graphics.fillStyle(0x444444, 1);
    this.graphics.fillPoints(panCorners, true);
    this.graphics.lineStyle(2, 0x2e2e2e, 1);
    this.graphics.strokePoints(panCorners, true);

    // Sap — daha ince, daha uzun ve hafif taper
    const handleLength = PAN_VISUAL_HANDLE_LENGTH;
    const handleThickness = PAN_VISUAL_HANDLE_THICKNESS;
    const handleAttachX = centerX - metalHalfW + PAN_VISUAL_HANDLE_ATTACH_INSET;
    const handleCorners = [
      this.rotatePoint(handleAttachX, centerY - handleThickness / 2, centerX, centerY, cos, sin),
      this.rotatePoint(
        handleAttachX - handleLength * 0.25,
        centerY - handleThickness * 0.7,
        centerX,
        centerY,
        cos,
        sin
      ),
      this.rotatePoint(
        handleAttachX - handleLength,
        centerY - handleThickness * 0.45,
        centerX,
        centerY,
        cos,
        sin
      ),
      this.rotatePoint(
        handleAttachX - handleLength,
        centerY + handleThickness * 0.45,
        centerX,
        centerY,
        cos,
        sin
      ),
      this.rotatePoint(
        handleAttachX - handleLength * 0.25,
        centerY + handleThickness * 0.7,
        centerX,
        centerY,
        cos,
        sin
      ),
      this.rotatePoint(handleAttachX, centerY + handleThickness / 2, centerX, centerY, cos, sin),
    ];

    this.graphics.fillStyle(0x8b4513, 1);
    this.graphics.fillPoints(handleCorners, true);
    this.graphics.lineStyle(1, 0x5e2f12, 1);
    this.graphics.strokePoints(handleCorners, true);
  }

  destroy(): void {
    this.scene.matter.world.remove(this.body);
    this.graphics.destroy();
  }
}
