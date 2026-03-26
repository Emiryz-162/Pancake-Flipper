import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  GAME_BG_COLOR,
  GRAVITY_Y,
  CONSTRAINT_ITERATIONS,
} from './utils/constants';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: GAME_BG_COLOR,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { x: 0, y: GRAVITY_Y },
      debug: true, // prototype'da açık, polish'te kapatılacak
      constraintIterations: CONSTRAINT_ITERATIONS,
    },
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);

// Debug erişimi — prototype'da kullanılacak, ship'te kaldırılacak
(window as unknown as Record<string, unknown>).__GAME__ = game;
