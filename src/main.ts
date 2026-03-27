import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  GAME_BG_COLOR,
  GRAVITY_Y,
  CONSTRAINT_ITERATIONS,
  POSITION_ITERATIONS,
  VELOCITY_ITERATIONS,
} from './utils/constants';

const renderResolution = Math.min(window.devicePixelRatio || 1, 2);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  autoRound: false,
  backgroundColor: GAME_BG_COLOR,
  render: {
    antialias: true,
    roundPixels: false,
  },
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    expandParent: true,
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

const menuUi = document.getElementById('menu-ui');
const backButton = document.getElementById('back-button');
const playButton = document.getElementById('play-button');
const tutorialButton = document.getElementById('tutorial-button');
const settingsButton = document.getElementById('settings-button') as HTMLButtonElement | null;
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

playButton?.addEventListener('click', (event) => {
  event.preventDefault();
  getGameScene()?.startGameFromUi();
});

tutorialButton?.addEventListener('click', (event) => {
  event.preventDefault();
  getGameScene()?.startTutorialFromUi();
});

settingsButton?.addEventListener('click', (event) => {
  event.preventDefault();
  if (isSettingsOpen) {
    return;
  }
  getGameScene()?.toggleSettingsFromUi();
});

backButton?.addEventListener('click', (event) => {
  event.preventDefault();
  getGameScene()?.returnToMainMenuFromUi();
});

window.addEventListener('pancake:statechange', (event: Event) => {
  const state = (event as CustomEvent<{ state?: 'menu' | 'game' | 'tutorial' }>).detail?.state;
  if (!state) {
    return;
  }
  currentState = state;
  syncMenuVisibility();
  syncBackButtonVisibility();
});

window.addEventListener('pancake:settingschange', (event: Event) => {
  const nextOpen = (event as CustomEvent<{ isOpen?: boolean }>).detail?.isOpen;
  if (typeof nextOpen !== 'boolean') {
    return;
  }
  isSettingsOpen = nextOpen;
  syncMenuVisibility();
  syncSettingsButtonInteractivity();
});

syncSettingsButtonInteractivity();

// Debug erisimi - prototype'da kullanilacak, ship'te kaldirilacak
(window as unknown as Record<string, unknown>).__GAME__ = game;
