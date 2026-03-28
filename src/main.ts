import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import {
  GAME_BG_COLOR,
  GRAVITY_Y,
  CONSTRAINT_ITERATIONS,
  POSITION_ITERATIONS,
  VELOCITY_ITERATIONS,
} from './utils/constants';

const renderResolution = Math.min(window.devicePixelRatio || 1, 3);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: window.innerWidth,
  height: window.innerHeight,
  autoRound: true,
  backgroundColor: GAME_BG_COLOR,
  render: {
    antialias: true,
    roundPixels: true,
  },
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    expandParent: false,
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { x: 0, y: GRAVITY_Y },
      debug: false,
      constraintIterations: CONSTRAINT_ITERATIONS,
      positionIterations: POSITION_ITERATIONS,
      velocityIterations: VELOCITY_ITERATIONS,
    },
  },
  scene: [GameScene],
};

(
  config as Phaser.Types.Core.GameConfig & {
    resolution: number;
  }
).resolution = renderResolution;

const game = new Phaser.Game(config);

const getGameScene = (): GameScene | undefined => {
  const scene = game.scene.keys.GameScene;
  return scene instanceof GameScene ? scene : undefined;
};

const runWhenSceneReady = (
  run: (scene: GameScene) => void,
  attemptsLeft = 60
): void => {
  const scene = getGameScene();
  if (scene && scene.isUiReady()) {
    run(scene);
    return;
  }
  if (attemptsLeft <= 0) {
    return;
  }
  window.setTimeout(() => {
    runWhenSceneReady(run, attemptsLeft - 1);
  }, 50);
};

const menuUi = document.getElementById('menu-ui');
const backButton = document.getElementById('back-button');
const playButton = document.getElementById('play-button');
const tutorialButton = document.getElementById('tutorial-button');
const settingsButton = document.getElementById('settings-button') as HTMLButtonElement | null;
const scoreHud = document.getElementById('score-hud');
const scoreValue = document.getElementById('score-value');
const tutorialOverlay = document.getElementById('tutorial-overlay');
const tutorialCard = document.getElementById('tutorial-card');
const tutorialText = document.getElementById('tutorial-text');
const tutorialOk = document.getElementById('tutorial-ok');
let currentState: 'menu' | 'game' | 'tutorial' = 'menu';
let isSettingsOpen = false;

const syncMenuVisibility = (): void => {
  if (!menuUi) {
    return;
  }
  const showMenu = currentState === 'menu' && !isSettingsOpen;
  menuUi.classList.toggle('hidden', !showMenu);
};

const syncBackButtonVisibility = (): void => {
  if (!backButton) {
    return;
  }
  const showBack = currentState !== 'menu';
  backButton.classList.toggle('hidden', !showBack);
};

const syncSettingsButtonInteractivity = (): void => {
  if (!settingsButton) {
    return;
  }
  settingsButton.disabled = isSettingsOpen;
  settingsButton.classList.toggle('opacity-60', isSettingsOpen);
  settingsButton.classList.toggle('pointer-events-none', isSettingsOpen);
  settingsButton.classList.toggle('cursor-not-allowed', isSettingsOpen);
};

const syncScoreHudVisibility = (): void => {
  if (!scoreHud) {
    return;
  }
  const showHud = currentState !== 'menu' && !isSettingsOpen;
  scoreHud.classList.toggle('hidden', !showHud);
};

const updateScoreHud = (score: number, pulse: boolean): void => {
  if (scoreValue) {
    scoreValue.textContent = String(score);
  }
  if (!scoreHud || !pulse) {
    return;
  }
  scoreHud.classList.remove('score-hud-pop');
  // Restart animation on each score increment.
  void scoreHud.offsetWidth;
  scoreHud.classList.add('score-hud-pop');
};

const requestTutorialClose = (event?: Event): void => {
  event?.preventDefault();
  event?.stopPropagation();
  window.dispatchEvent(new CustomEvent('pancake:tutorialclose'));
};

playButton?.addEventListener('click', (event) => {
  event.preventDefault();
  runWhenSceneReady((scene) => scene.startGameFromUi());
});

tutorialButton?.addEventListener('click', (event) => {
  event.preventDefault();
  runWhenSceneReady((scene) => scene.startTutorialFromUi());
});

settingsButton?.addEventListener('click', (event) => {
  event.preventDefault();
  if (isSettingsOpen) {
    return;
  }
  runWhenSceneReady((scene) => scene.toggleSettingsFromUi());
});

backButton?.addEventListener('click', (event) => {
  event.preventDefault();
  runWhenSceneReady((scene) => scene.returnToMainMenuFromUi());
});

window.addEventListener('pancake:statechange', (event: Event) => {
  const state = (event as CustomEvent<{ state?: 'menu' | 'game' | 'tutorial' }>).detail?.state;
  if (!state) {
    return;
  }
  currentState = state;
  syncMenuVisibility();
  syncBackButtonVisibility();
  syncScoreHudVisibility();
});

window.addEventListener('pancake:settingschange', (event: Event) => {
  const nextOpen = (event as CustomEvent<{ isOpen?: boolean }>).detail?.isOpen;
  if (typeof nextOpen !== 'boolean') {
    return;
  }
  isSettingsOpen = nextOpen;
  syncMenuVisibility();
  syncSettingsButtonInteractivity();
  syncScoreHudVisibility();
});

window.addEventListener('pancake:scorechange', (event: Event) => {
  const detail = (event as CustomEvent<{ score?: number; pulse?: boolean }>).detail;
  if (!detail || typeof detail.score !== 'number') {
    return;
  }
  updateScoreHud(detail.score, Boolean(detail.pulse));
});

window.addEventListener('pancake:tutorialpopup', (event: Event) => {
  const detail = (event as CustomEvent<{ isOpen?: boolean; text?: string }>).detail;
  if (!tutorialOverlay || !detail || typeof detail.isOpen !== 'boolean') {
    return;
  }
  tutorialOverlay.classList.toggle('hidden', !detail.isOpen);
  if (detail.isOpen && tutorialText) {
    tutorialText.textContent = detail.text ?? '';
  }
});

tutorialOverlay?.addEventListener('click', requestTutorialClose);
tutorialOk?.addEventListener('click', requestTutorialClose);
tutorialCard?.addEventListener('click', (event) => event.stopPropagation());

syncSettingsButtonInteractivity();
syncScoreHudVisibility();
