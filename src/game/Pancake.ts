import {
  PANCAKE_NODE_COUNT,
  PANCAKE_NODE_RADIUS,
  PANCAKE_NODE_SPACING,
  PANCAKE_NODE_RESTITUTION,
  PANCAKE_NODE_FRICTION,
  PANCAKE_NODE_FRICTION_AIR,
  PANCAKE_NODE_DENSITY,
  PANCAKE_NEIGHBOR_STIFFNESS,
  PANCAKE_SKIP1_STIFFNESS,
  PANCAKE_SKIP2_STIFFNESS,
  PANCAKE_END_STIFFNESS,
  PANCAKE_DAMPING,
  PANCAKE_COLOR,
  PANCAKE_SPAWN_X,
  PANCAKE_SPAWN_Y,
  CATEGORY_PAN,
  CATEGORY_PANCAKE,
} from '../utils/constants';

/**
 * Tek satır soft-body pancake.
 *
 * 5 node, dört katman constraint:
 *  1. Komşu        N0↔N1, N1↔N2, N2↔N3, N3↔N4
 *  2. Skip-1       N0↔N2, N1↔N3, N2↔N4
 *  3. Skip-2       N0↔N3, N1↔N4
 *  4. Uçtan uca    N0↔N4
 */
export class Pancake {
  private scene: Phaser.Scene;

  nodes: MatterJS.BodyType[] = [];
  private constraints: MatterJS.ConstraintType[] = [];
  private graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.createNodes();
    this.createConstraints();
  }

  private createNodes(): void {
    const totalWidth = (PANCAKE_NODE_COUNT - 1) * PANCAKE_NODE_SPACING;
    const startX = PANCAKE_SPAWN_X - totalWidth / 2;

    for (let i = 0; i < PANCAKE_NODE_COUNT; i++) {
      const node = this.scene.matter.add.circle(
        startX + i * PANCAKE_NODE_SPACING,
        PANCAKE_SPAWN_Y,
        PANCAKE_NODE_RADIUS,
        {
          restitution: PANCAKE_NODE_RESTITUTION,
          friction: PANCAKE_NODE_FRICTION,
          frictionAir: PANCAKE_NODE_FRICTION_AIR,
          density: PANCAKE_NODE_DENSITY,
          collisionFilter: { category: CATEGORY_PANCAKE, mask: CATEGORY_PAN },
          label: `pancake-${i}`,
        }
      );
      this.nodes.push(node);
    }
  }

  private createConstraints(): void {
    const s = PANCAKE_NODE_SPACING;

    // 1. Komşu
    for (let i = 0; i < PANCAKE_NODE_COUNT - 1; i++) {
      this.addConstraint(this.nodes[i], this.nodes[i + 1], s, PANCAKE_NEIGHBOR_STIFFNESS);
    }

    // 2. Skip-1 (bükülme direnci)
    for (let i = 0; i < PANCAKE_NODE_COUNT - 2; i++) {
      this.addConstraint(this.nodes[i], this.nodes[i + 2], s * 2, PANCAKE_SKIP1_STIFFNESS);
    }

    // 3. Skip-2 (uzunluk korunumu)
    for (let i = 0; i < PANCAKE_NODE_COUNT - 3; i++) {
      this.addConstraint(this.nodes[i], this.nodes[i + 3], s * 3, PANCAKE_SKIP2_STIFFNESS);
    }

    // 4. Uçtan uca (global boy kilidi)
    this.addConstraint(
      this.nodes[0],
      this.nodes[PANCAKE_NODE_COUNT - 1],
      s * (PANCAKE_NODE_COUNT - 1),
      PANCAKE_END_STIFFNESS
    );
  }

  private addConstraint(
    bodyA: MatterJS.BodyType, bodyB: MatterJS.BodyType,
    length: number, stiffness: number
  ): void {
    const c = this.scene.matter.add.constraint(bodyA, bodyB, length, stiffness, { damping: PANCAKE_DAMPING });
    this.constraints.push(c);
  }

  getCenter(): { x: number; y: number } {
    let sumX = 0, sumY = 0;
    for (const n of this.nodes) { sumX += n.position.x; sumY += n.position.y; }
    return { x: sumX / this.nodes.length, y: sumY / this.nodes.length };
  }

  /** Pancake'in uzun ekseni açısı (radyan) — flip tespiti için */
  getOrientationAngle(): number {
    const first = this.nodes[0];
    const last = this.nodes[PANCAKE_NODE_COUNT - 1];
    return Math.atan2(last.position.y - first.position.y, last.position.x - first.position.x);
  }

  update(): void {
    this.drawPill();
  }

  /**
   * Node'ların oluşturduğu eksen boyunca hizalanmış pill (yuvarlak dikdörtgen) çizer.
   * Tek satır yapısı için angle-sort yerine üst/alt profil doğru çalışır.
   */
  private drawPill(): void {
    this.graphics.clear();

    const axisAngle = this.getOrientationAngle();
    const cosAxis = Math.cos(axisAngle);
    const sinAxis = Math.sin(axisAngle);

    // Node'ları eksen boyunca sırala (sol → sağ)
    const center = this.getCenter();
    const sorted = [...this.nodes].sort((a, b) => {
      const projA = (a.position.x - center.x) * cosAxis + (a.position.y - center.y) * sinAxis;
      const projB = (b.position.x - center.x) * cosAxis + (b.position.y - center.y) * sinAxis;
      return projA - projB;
    });

    const r = PANCAKE_NODE_RADIUS + 3; // pill yarı-kalınlığı
    const perpAngle = axisAngle + Math.PI / 2;
    const cosP = Math.cos(perpAngle);
    const sinP = Math.sin(perpAngle);

    // Üst profil (sol→sağ) + alt profil (sağ→sol)
    const upper = sorted.map(n => ({
      x: n.position.x + cosP * r,
      y: n.position.y + sinP * r,
    }));
    const lower = sorted.map(n => ({
      x: n.position.x - cosP * r,
      y: n.position.y - sinP * r,
    })).reverse();

    const polygon = [...upper, ...lower];

    this.graphics.fillStyle(PANCAKE_COLOR, 0.92);
    this.graphics.fillPoints(polygon, true);
    this.graphics.lineStyle(2, 0x8b6914, 1);
    this.graphics.strokePoints(polygon, true);
  }

  destroy(): void {
    for (const c of this.constraints) this.scene.matter.world.removeConstraint(c);
    for (const n of this.nodes) this.scene.matter.world.remove(n);
    this.graphics.destroy();
  }
}
