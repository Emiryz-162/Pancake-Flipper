// ============================================
// Oyun sabitleri — tüm tunable değerler burada
// ============================================

// -- Ekran / Layout --
export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const GAME_BG_COLOR = 0x87ceeb; // açık mavi, placeholder

// -- Fizik (Matter.js) --
export const GRAVITY_Y = 1.5;
export const CONSTRAINT_ITERATIONS = 10;

// -- Tava (Pan) --
export const PAN_WIDTH = 200;
export const PAN_HEIGHT = 22;
export const PAN_REST_X = GAME_WIDTH / 2;
export const PAN_REST_Y = GAME_HEIGHT * 0.7;
export const PAN_REST_ANGLE = 0.08; // radyan, dinlenmede hafif sağa yatık
export const PAN_TILT_ANGLE = -0.58; // radyan, sağ uç daha fazla yukarı kalkar (~33°)
export const PAN_HANDLE_WIDTH = 40; // placeholder sap genişliği
export const PAN_PIVOT_TO_CENTER_X = PAN_WIDTH / 2 + PAN_HANDLE_WIDTH; // elde tutulan sap noktasından tava merkezine yatay mesafe
export const PAN_RAISE_LERP = 0.12; // basılı tutarken açı lerp hızı
export const PAN_DROP_LERP = 0.22; // bırakıldığında geri dönüş lerp hızı
export const PAN_RAISE_Y_OFFSET = -30; // basılı tutarken yukarı kayma (px)
export const PAN_MAX_ANGLE_STEP = 0.042; // tek framede izin verilen max açı değişimi (radyan)
export const PAN_FRICTION = 0.16; // yapışmayı azaltıp ayrışmayı kolaylaştırır
export const PAN_STATIC_FRICTION = 0.18;
export const PAN_RESTITUTION = 0.45;

// -- Tava Fırlatma (Launch) --
export const PAN_LAUNCH_BASE_FORCE = 0.04; // temel fırlatma kuvveti
export const PAN_LAUNCH_ANGLE = -Math.PI / 3; // fırlatma yönü (~-60°, yukarı-sola)
export const PAN_ANGULAR_VELOCITY_FRAMES = 5; // açısal hız hesabı için kaç frame geriye bak

// -- Kol (Arm) --
export const ARM_SHOULDER_X = GAME_WIDTH * 0.35;
export const ARM_SHOULDER_Y = GAME_HEIGHT * 0.85;
export const ARM_COLOR = 0xdeb887; // placeholder ten rengi
export const ARM_THICKNESS = 12;

// -- Pancake Soft-Body (tek satır, 6 node) --
export const PANCAKE_NODE_COUNT = 6;
export const PANCAKE_NODE_RADIUS = 10;
export const PANCAKE_NODE_SPACING = 18;            // komşu node'lar hafif bindirilir, temas boşluğu azalır
export const PANCAKE_NODE_RESTITUTION = 0.42;
export const PANCAKE_NODE_FRICTION = 0.18;
export const PANCAKE_NODE_FRICTION_AIR = 0.008;
export const PANCAKE_NODE_DENSITY = 0.002;
export const PANCAKE_NEIGHBOR_STIFFNESS = 0.85;    // komşu — şekil iskeleti
export const PANCAKE_SKIP1_STIFFNESS = 0.68;       // 1 atlama — bükülme direnci
export const PANCAKE_SKIP2_STIFFNESS = 0.52;       // 2 atlama — uzunluk korunumu
export const PANCAKE_END_STIFFNESS = 0.45;         // uçtan uca — global boy kilidi
export const PANCAKE_DAMPING = 0.03;
export const PANCAKE_COLOR = 0xd4a030;
export const PANCAKE_SPAWN_X = PAN_REST_X;
export const PANCAKE_SPAWN_Y = PAN_REST_Y - 30;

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
