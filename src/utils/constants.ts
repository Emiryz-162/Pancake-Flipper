// ============================================
// Oyun sabitleri — tüm tunable değerler burada
// ============================================

// -- Ekran / Layout --
export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const GAME_BG_COLOR = 0x87ceeb; // açık mavi, placeholder

// -- Fizik (Matter.js) --
export const GRAVITY_Y = 1.5;
export const CONSTRAINT_ITERATIONS = 4;

// -- Tava (Pan) --
export const PAN_WIDTH = 200;
export const PAN_HEIGHT = 14;
export const PAN_REST_X = GAME_WIDTH / 2;
export const PAN_REST_Y = GAME_HEIGHT * 0.7;
export const PAN_REST_ANGLE = 0; // radyan, yatay
export const PAN_TILT_ANGLE = -0.5; // radyan, sağ uç yukarı kalkar (~28°)
export const PAN_HANDLE_WIDTH = 40; // placeholder sap genişliği
export const PAN_PIVOT_TO_CENTER_X = PAN_WIDTH / 2 + PAN_HANDLE_WIDTH; // elde tutulan sap noktasından tava merkezine yatay mesafe
export const PAN_RAISE_LERP = 0.12; // basılı tutarken açı lerp hızı
export const PAN_DROP_LERP = 0.22; // bırakıldığında geri dönüş lerp hızı
export const PAN_RAISE_Y_OFFSET = -30; // basılı tutarken yukarı kayma (px)

// -- Tava Fırlatma (Launch) --
export const PAN_LAUNCH_BASE_FORCE = 0.04; // temel fırlatma kuvveti
export const PAN_LAUNCH_ANGLE = -Math.PI / 3; // fırlatma yönü (~-60°, yukarı-sola)
export const PAN_ANGULAR_VELOCITY_FRAMES = 5; // açısal hız hesabı için kaç frame geriye bak

// -- Kol (Arm) --
export const ARM_SHOULDER_X = GAME_WIDTH * 0.35;
export const ARM_SHOULDER_Y = GAME_HEIGHT * 0.85;
export const ARM_COLOR = 0xdeb887; // placeholder ten rengi
export const ARM_THICKNESS = 12;

// -- Omlet (Omelette) Soft-Body --
export const OMELETTE_NODE_COUNT = 6; // dış node sayısı
export const OMELETTE_CENTER_RADIUS = 12;
export const OMELETTE_OUTER_RADIUS = 10;
export const OMELETTE_RING_RADIUS = 40; // merkeze uzaklık
export const OMELETTE_STIFFNESS = 0.08;
export const OMELETTE_DAMPING = 0.05;
export const OMELETTE_MAX_STRETCH = 1.8; // güvenlik: max constraint uzama oranı
export const OMELETTE_COLOR = 0xffd700; // placeholder sarı
export const OMELETTE_SPAWN_X = GAME_WIDTH / 2;
export const OMELETTE_SPAWN_Y = PAN_REST_Y - 60;

// -- Flip Detection --
export const FLIP_FULL_ROTATION = Math.PI * 2; // 360° = 1 flip

// -- Fail State --
export const FAIL_MARGIN_X = 100; // ekran kenarından bu kadar dışarı çıkarsa fail
export const FAIL_MARGIN_BOTTOM = 50; // ekranın altından bu kadar aşağı düşerse fail

// -- Collision Kategorileri --
export const CATEGORY_PAN = 0x0001;
export const CATEGORY_OMELETTE = 0x0002;

// -- Skor UI --
export const SCORE_TEXT_X = GAME_WIDTH / 2;
export const SCORE_TEXT_Y = 50;
