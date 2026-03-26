import {
  PANCAKE_COLS,
  PANCAKE_ROWS,
  PANCAKE_NODE_RADIUS,
  PANCAKE_COL_SPACING,
  PANCAKE_ROW_SPACING,
  PANCAKE_NODE_RESTITUTION,
  PANCAKE_NODE_FRICTION,
  PANCAKE_NODE_FRICTION_AIR,
  PANCAKE_NODE_DENSITY,
  PANCAKE_HORIZONTAL_STIFFNESS,
  PANCAKE_VERTICAL_STIFFNESS,
  PANCAKE_DIAGONAL_STIFFNESS,
  PANCAKE_DAMPING,
  PANCAKE_MAX_STRETCH,
  PANCAKE_COLOR,
  PANCAKE_SPAWN_X,
  PANCAKE_SPAWN_Y,
  CATEGORY_PAN,
  CATEGORY_PANCAKE,
} from '../utils/constants';

/**
 * 2 satır × 4 sütun pancake soft-body.
 *
 * Node dizilimi (grid[row][col]):
 *   T0 --- T1 --- T2 --- T3     (üst satır, row=0)
 *   |  \/  |  \/  |  \/  |
 *   |  /\  |  /\  |  /\  |
 *   B0 --- B1 --- B2 --- B3     (alt satır, row=1)
 *
 * Constraint tipleri:
 *   - Yatay: her satırda komşu sütunlar
 *   - Dikey: aynı sütunda üst↔alt
 *   - Çapraz: kayma önleme (T0↔B1, B0↔T1, vs.)
 */
export class Pancake {
  private scene: Phaser.Scene;

  /** Tüm fizik node'ları (düz dizi — grid[row][col] = nodes[row * COLS + col]) */
  nodes: MatterJS.BodyType[] = [];

  /** Tüm constraint'ler */
  private constraints: MatterJS.ConstraintType[] = [];

  /** Placeholder grafik */
  private graphics: Phaser.GameObjects.Graphics;

  /** Constraint rest uzunlukları (stretch kontrolü için) */
  private restLengths: Map<MatterJS.ConstraintType, number> = new Map();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.createNodes();
    this.createConstraints();
  }

  /** Grid'den node al: grid[row][col] */
  private nodeAt(row: number, col: number): MatterJS.BodyType {
    return this.nodes[row * PANCAKE_COLS + col];
  }

  private createNodes(): void {
    const totalWidth = (PANCAKE_COLS - 1) * PANCAKE_COL_SPACING;
    const totalHeight = (PANCAKE_ROWS - 1) * PANCAKE_ROW_SPACING;
    const startX = PANCAKE_SPAWN_X - totalWidth / 2;
    const startY = PANCAKE_SPAWN_Y - totalHeight / 2;

    for (let row = 0; row < PANCAKE_ROWS; row++) {
      for (let col = 0; col < PANCAKE_COLS; col++) {
        const x = startX + col * PANCAKE_COL_SPACING;
        const y = startY + row * PANCAKE_ROW_SPACING;

        const node = this.scene.matter.add.circle(
          x, y,
          PANCAKE_NODE_RADIUS,
          {
            restitution: PANCAKE_NODE_RESTITUTION,
            friction: PANCAKE_NODE_FRICTION,
            frictionAir: PANCAKE_NODE_FRICTION_AIR,
            density: PANCAKE_NODE_DENSITY,
            collisionFilter: {
              category: CATEGORY_PANCAKE,
              mask: CATEGORY_PAN,
            },
            label: `pancake-r${row}-c${col}`,
          }
        );
        this.nodes.push(node);
      }
    }
  }

  private createConstraints(): void {
    // Yatay constraint'ler: her satırda komşu sütunlar
    for (let row = 0; row < PANCAKE_ROWS; row++) {
      for (let col = 0; col < PANCAKE_COLS - 1; col++) {
        this.addConstraint(
          this.nodeAt(row, col),
          this.nodeAt(row, col + 1),
          PANCAKE_COL_SPACING,
          PANCAKE_HORIZONTAL_STIFFNESS
        );
      }
    }

    // Dikey constraint'ler: aynı sütunda üst↔alt
    for (let col = 0; col < PANCAKE_COLS; col++) {
      this.addConstraint(
        this.nodeAt(0, col),
        this.nodeAt(1, col),
        PANCAKE_ROW_SPACING,
        PANCAKE_VERTICAL_STIFFNESS
      );
    }

    // Çapraz constraint'ler: kayma/makaslamayı önler
    const diagLength = Math.sqrt(
      PANCAKE_COL_SPACING * PANCAKE_COL_SPACING +
      PANCAKE_ROW_SPACING * PANCAKE_ROW_SPACING
    );
    for (let col = 0; col < PANCAKE_COLS - 1; col++) {
      // Sol üst → Sağ alt
      this.addConstraint(
        this.nodeAt(0, col),
        this.nodeAt(1, col + 1),
        diagLength,
        PANCAKE_DIAGONAL_STIFFNESS
      );
      // Sol alt → Sağ üst
      this.addConstraint(
        this.nodeAt(1, col),
        this.nodeAt(0, col + 1),
        diagLength,
        PANCAKE_DIAGONAL_STIFFNESS
      );
    }
  }

  private addConstraint(
    bodyA: MatterJS.BodyType,
    bodyB: MatterJS.BodyType,
    length: number,
    stiffness: number
  ): void {
    const constraint = this.scene.matter.add.constraint(
      bodyA, bodyB, length, stiffness,
      { damping: PANCAKE_DAMPING }
    );
    this.constraints.push(constraint);
    this.restLengths.set(constraint, length);
  }

  /** Tüm node'ların merkez pozisyonunu döndürür */
  getCenter(): { x: number; y: number } {
    let sumX = 0;
    let sumY = 0;
    for (const node of this.nodes) {
      sumX += node.position.x;
      sumY += node.position.y;
    }
    return {
      x: sumX / this.nodes.length,
      y: sumY / this.nodes.length,
    };
  }

  /** Sol uç ve sağ uç arası orientation açısı (flip detection için) */
  getOrientationAngle(): number {
    // Sol kenar ortası
    const tl = this.nodeAt(0, 0);
    const bl = this.nodeAt(1, 0);
    const leftX = (tl.position.x + bl.position.x) / 2;
    const leftY = (tl.position.y + bl.position.y) / 2;

    // Sağ kenar ortası
    const tr = this.nodeAt(0, PANCAKE_COLS - 1);
    const br = this.nodeAt(1, PANCAKE_COLS - 1);
    const rightX = (tr.position.x + br.position.x) / 2;
    const rightY = (tr.position.y + br.position.y) / 2;

    return Math.atan2(rightY - leftY, rightX - leftX);
  }

  /** Fizik adımından önce çağrılır */
  prePhysicsUpdate(): void {
    this.clampStretch();
  }

  /** Her frame çağrılır */
  update(): void {
    this.drawPlaceholder();
  }

  /** Aşırı uzamayı önle — güvenlik ağı */
  private clampStretch(): void {
    for (const constraint of this.constraints) {
      const restLength = this.restLengths.get(constraint)!;
      const maxLength = restLength * PANCAKE_MAX_STRETCH;

      const bodyA = constraint.bodyA;
      const bodyB = constraint.bodyB;
      if (!bodyA || !bodyB) continue;

      const dx = bodyB.position.x - bodyA.position.x;
      const dy = bodyB.position.y - bodyA.position.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > maxLength) {
        const mid = {
          x: (bodyA.position.x + bodyB.position.x) / 2,
          y: (bodyA.position.y + bodyB.position.y) / 2,
        };
        const halfTarget = maxLength / 2;
        const angle = Math.atan2(dy, dx);

        this.scene.matter.body.setPosition(bodyA, {
          x: mid.x - Math.cos(angle) * halfTarget,
          y: mid.y - Math.sin(angle) * halfTarget,
        });
        this.scene.matter.body.setPosition(bodyB, {
          x: mid.x + Math.cos(angle) * halfTarget,
          y: mid.y + Math.sin(angle) * halfTarget,
        });
      }
    }
  }

  private drawPlaceholder(): void {
    this.graphics.clear();

    // Dış kenar node'larını saat yönünde topla → kapalı polygon
    // Üst satır soldan sağa, sonra alt satır sağdan sola
    const pad = PANCAKE_NODE_RADIUS + 2;
    const outline: { x: number; y: number }[] = [];

    // Üst kenar: üst satır soldan sağa
    for (let col = 0; col < PANCAKE_COLS; col++) {
      const n = this.nodeAt(0, col);
      outline.push({ x: n.position.x, y: n.position.y - pad });
    }

    // Sağ kenar: sağ sütun üstten alta
    for (let row = 0; row < PANCAKE_ROWS; row++) {
      const n = this.nodeAt(row, PANCAKE_COLS - 1);
      outline.push({ x: n.position.x + pad, y: n.position.y });
    }

    // Alt kenar: alt satır sağdan sola
    for (let col = PANCAKE_COLS - 1; col >= 0; col--) {
      const n = this.nodeAt(1, col);
      outline.push({ x: n.position.x, y: n.position.y + pad });
    }

    // Sol kenar: sol sütun alttan üste
    for (let row = PANCAKE_ROWS - 1; row >= 0; row--) {
      const n = this.nodeAt(row, 0);
      outline.push({ x: n.position.x - pad, y: n.position.y });
    }

    this.graphics.fillStyle(PANCAKE_COLOR, 0.9);
    this.graphics.fillPoints(outline, true);

    this.graphics.lineStyle(2, 0x8b6914, 1);
    this.graphics.strokePoints(outline, true);
  }

  destroy(): void {
    for (const constraint of this.constraints) {
      this.scene.matter.world.removeConstraint(constraint);
    }
    for (const node of this.nodes) {
      this.scene.matter.world.remove(node);
    }
    this.graphics.destroy();
  }
}
