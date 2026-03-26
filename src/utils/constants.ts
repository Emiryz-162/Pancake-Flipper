// ============================================
// Oyun sabitleri — tüm tunable değerler burada
// ============================================

// -- Ekran / Layout --
export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const GAME_BG_COLOR = 0x87ceeb; // açık mavi, placeholder

// -- Fizik (Matter.js) --
export const GRAVITY_Y = 1.5;
export const CONSTRAINT_ITERATIONS = 8;

// -- Tava (Pan) --
export const PAN_WIDTH = 200;
export const PAN_HEIGHT = 22;
export const PAN_REST_X = GAME_WIDTH / 2;
export const PAN_REST_Y = GAME_HEIGHT * 0.7;
export const PAN_REST_ANGLE = 0; // radyan, yatay
export const PAN_TILT_ANGLE = -0.5; // radyan, sağ uç yukarı kalkar (~28°)
export const PAN_HANDLE_WIDTH = 40; // placeholder sap genişliği
export const PAN_PIVOT_TO_CENTER_X = PAN_WIDTH / 2 + PAN_HANDLE_WIDTH; // elde tutulan sap noktasından tava merkezine yatay mesafe
export const PAN_RAISE_LERP = 0.12; // basılı tutarken açı lerp hızı
export const PAN_DROP_LERP = 0.22; // bırakıldığında geri dönüş lerp hızı
export const PAN_RAISE_Y_OFFSET = -30; // basılı tutarken yukarı kayma (px)
export const PAN_MAX_ANGLE_STEP = 0.038; // tek framede izin verilen max açı değişimi (radyan)
export const PAN_FRICTION = 0.22; // yapışmayı azaltıp ayrışmayı kolaylaştırır
export const PAN_STATIC_FRICTION = 0.25;
export const PAN_RESTITUTION = 0.28;

// -- Tava Fırlatma (Launch) --
export const PAN_LAUNCH_BASE_FORCE = 0.04; // temel fırlatma kuvveti
export const PAN_LAUNCH_ANGLE = -Math.PI / 3; // fırlatma yönü (~-60°, yukarı-sola)
export const PAN_ANGULAR_VELOCITY_FRAMES = 5; // açısal hız hesabı için kaç frame geriye bak

// -- Kol (Arm) --
export const ARM_SHOULDER_X = GAME_WIDTH * 0.35;
export const ARM_SHOULDER_Y = GAME_HEIGHT * 0.85;
export const ARM_COLOR = 0xdeb887; // placeholder ten rengi
export const ARM_THICKNESS = 12;

// -- Pancake Soft-Body --
export const PANCAKE_COLS = 4; // yatayda sütun sayısı
export const PANCAKE_ROWS = 2; // dikeyde satır sayısı (ince tutmak için 2)
export const PANCAKE_NODE_RADIUS = 7; // her node'un fizik yarıçapı
export const PANCAKE_COL_SPACING = 24; // yatay komşu node'lar arası mesafe (px)
export const PANCAKE_ROW_SPACING = 10; // dikey satır arası mesafe (px) — ince görünüm
export const PANCAKE_NODE_RESTITUTION = 0.22;
export const PANCAKE_NODE_FRICTION = 0.35;
export const PANCAKE_NODE_FRICTION_AIR = 0.012;
export const PANCAKE_NODE_DENSITY = 0.003;
export const PANCAKE_HORIZONTAL_STIFFNESS = 0.2; // yatay komşu constraint sertliği
export const PANCAKE_VERTICAL_STIFFNESS = 0.4; // dikey (üst↔alt) constraint sertliği — kalınlık korunumu
export const PANCAKE_DIAGONAL_STIFFNESS = 0.15; // çapraz constraint sertliği — kayma önleme
export const PANCAKE_DAMPING = 0.05; // tüm constraint'lerin sönümlenmesi
export const PANCAKE_MAX_STRETCH = 1.75; // güvenlik: max uzama oranı
export const PANCAKE_COLOR = 0xd4a030; // placeholder pancake rengi
export const PANCAKE_SPAWN_X = PAN_REST_X; // tava merkezinin üstünde
export const PANCAKE_SPAWN_Y = PAN_REST_Y - 30; // tavadan biraz yukarıda

// -- Flip Detection --
export const FLIP_FULL_ROTATION = Math.PI * 2; // 360° = 1 flip

// -- Fail State --
export const FAIL_MARGIN_X = 100; // ekran kenarından bu kadar dışarı çıkarsa fail
export const FAIL_MARGIN_BOTTOM = 50; // ekranın altından bu kadar aşağı düşerse fail

// -- Collision Kategorileri --
export const CATEGORY_PAN = 0x0001;
export const CATEGORY_PANCAKE = 0x0002;

// -- Skor UI --
export const SCORE_TEXT_X = GAME_WIDTH / 2;
export const SCORE_TEXT_Y = 50;
