import Phaser from 'phaser';
import { InputManager } from '../game/InputManager';
import { Pan } from '../game/Pan';
import { Pancake } from '../game/Pancake';
import {
  GAME_BG_COLOR,
  GAME_WIDTH,
  GAME_HEIGHT,
  PANCAKE_RESPAWN_OFFSET_Y,
  PANCAKE_DESPAWN_MARGIN,
  PANCAKE_PENETRATION_PASSES,
  FLIP_SCORE_ROTATION,
  SCORE_TEXT_X,
  SCORE_TEXT_Y,
  POINT_POPUP_RANDOM_X,
  POINT_POPUP_RANDOM_Y,
  POINT_POPUP_RISE_Y,
  POINT_POPUP_DURATION,
  POINT_POPUP_FONT_SIZE,
  POINT_POPUP_DEPTH,
  POINT_SFX_VOLUME,
  SETTINGS_SAFE_TOP_DESKTOP,
  SETTINGS_SAFE_TOP_MOBILE,
  SETTINGS_BUTTON_RADIUS,
  SETTINGS_BUTTON_MARGIN_RIGHT,
  SETTINGS_MODAL_WIDTH,
  SETTINGS_MODAL_HEIGHT,
  SETTINGS_UI_DEPTH,
  MENU_LOGO_SCALE_MOBILE,
  MENU_LOGO_SCALE_DESKTOP,
  MENU_PANCAKE_DEPTH,
  MENU_PANCAKE_MAX_ACTIVE,
  MENU_PANCAKE_SPAWN_INTERVAL_MIN_MS,
  MENU_PANCAKE_SPAWN_INTERVAL_MAX_MS,
  MENU_PANCAKE_SPAWN_MARGIN_X,
  MENU_PANCAKE_SPAWN_Y_MIN,
  MENU_PANCAKE_SPAWN_Y_MAX,
  MENU_PANCAKE_DESPAWN_MARGIN,
  MENU_PANCAKE_BASE_VX_MIN,
  MENU_PANCAKE_BASE_VX_MAX,
  MENU_PANCAKE_BASE_VY_MIN,
  MENU_PANCAKE_BASE_VY_MAX,
  MENU_PANCAKE_SPIN_VX_MIN,
  MENU_PANCAKE_SPIN_VX_MAX,
  MENU_PANCAKE_SPIN_VY_MIN,
  MENU_PANCAKE_SPIN_VY_MAX,
  MENU_PANCAKE_NODE_VX_JITTER,
  MENU_PANCAKE_NODE_VY_JITTER,
  MENU_PANCAKE_RANDOM_FORCE_PUSH_X,
  MENU_PANCAKE_RANDOM_FORCE_PUSH_Y,
  MENU_PANCAKE_RANDOM_FORCE_TORQUE_Y,
  MENU_PANCAKE_MOTION_FREQ_MIN,
  MENU_PANCAKE_MOTION_FREQ_MAX,
  TUTORIAL_BUTTON_WIDTH,
  TUTORIAL_BUTTON_HEIGHT,
  TUTORIAL_BUTTON_Y,
  TUTORIAL_POPUP_WIDTH,
  TUTORIAL_POPUP_HEIGHT,
  TUTORIAL_UI_DEPTH,
  TUTORIAL_POPUP_MOBILE_SCALE,
  BACK_MENU_BUTTON_RADIUS,
  BACK_MENU_BUTTON_MARGIN_LEFT,
  BACK_MENU_BUTTON_DEPTH,
  UI_FONT_FAMILY,
  UI_FONT_STYLE,
  UI_TEXT_PRIMARY_COLOR,
  UI_TEXT_SECONDARY_COLOR,
  UI_TEXT_STROKE_COLOR,
} from '../utils/constants';

type SettingsState = {
  music: boolean;
  fx: boolean;
  haptics: boolean;
};

type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'error';

type SettingRowUI = {
  key: keyof SettingsState;
  toggleBg: Phaser.GameObjects.Graphics;
  toggleHandle: Phaser.GameObjects.Graphics;
  baseY: number;
};

type TutorialStep = 'none' | 'spawn_prompt' | 'wait_pan_touch' | 'wait_flip' | 'completed';

type MenuPancakeMotion = {
  forceX: number;
  forceY: number;
  torqueY: number;
  phaseX: number;
  phaseY: number;
  phaseTorque: number;
  freqX: number;
  freqY: number;
  freqTorque: number;
};

export class GameScene extends Phaser.Scene {
  private static readonly SETTINGS_STORAGE_KEY = 'pancake.settings.v1';

  private readonly isMobile = window.matchMedia('(pointer: coarse)').matches;

  private inputManager!: InputManager;
  private pan?: Pan;
  private pancake?: Pancake;

  private scoreContainer!: Phaser.GameObjects.Container;
  private scoreText!: Phaser.GameObjects.Text;
  private bestContainer!: Phaser.GameObjects.Container;
  private bestText!: Phaser.GameObjects.Text;
  private score = 0;
  private previousPancakeAngle?: number;
  private flipProgress = 0;
  private hasSubmittedScoreForCurrentPancake = false;

  private settings: SettingsState = { music: true, fx: true, haptics: true };
  private settingsButton!: Phaser.GameObjects.Container;
  private settingsBackdrop!: Phaser.GameObjects.Rectangle;
  private settingsPanel!: Phaser.GameObjects.Container;
  private settingRows: SettingRowUI[] = [];
  private isSettingsOpen = false;

  private backgroundMusic?: Phaser.Sound.BaseSound;

  // -- Menu state --
  private gameState: 'menu' | 'game' | 'tutorial' = 'menu';
  private menuOverlay?: Phaser.GameObjects.Rectangle;
  private menuContainer?: Phaser.GameObjects.Container;
  private menuPancakes: Pancake[] = [];
  private menuPancakeMotions = new Map<Pancake, MenuPancakeMotion>();
  private menuPancakeSpawnTimer?: Phaser.Time.TimerEvent;
  private tutorialStep: TutorialStep = 'none';
  private tutorialBackdrop!: Phaser.GameObjects.Rectangle;
  private tutorialPopup!: Phaser.GameObjects.Container;
  private tutorialText!: Phaser.GameObjects.Text;
  private tutorialOkHit!: Phaser.GameObjects.Rectangle;
  private tutorialOnClose?: () => void;
  private isTutorialPopupOpen = false;
  private backMenuButton!: Phaser.GameObjects.Container;

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    this.load.image('arm', 'assets/hand.png');
    this.load.image('logo', 'assets/Logo.png');
    this.load.audio('point', 'assets/Point.mp3');
    this.load.audio('bgm', 'assets/Pancake Main Theme.mp3');
  }

  create(): void {
    this.settings = this.loadSettings();

    this.inputManager = new InputManager(this);
    this.inputManager.setEnabled(false);
    this.createScoreUI();
    this.createMenuUI();
    this.startMenuPancakeRain();
    this.createSettingsUI();
    this.createTutorialUI();
    this.createBackMenuButton();
    this.layoutTutorialUI();
    this.layoutBackMenuButton();
    this.updateBackMenuButtonVisibility();
    this.createMusic();

    this.input.on('pointerdown', this.handlePointerDown, this);
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    this.matter.world.on('collisionstart', this.handleCollisionStart, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.handlePointerDown, this);
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.matter.world.off('collisionstart', this.handleCollisionStart, this);

      if (this.pancake) {
        this.pancake.destroy();
        this.pancake = undefined;
      }
      if (this.pan) {
        this.pan.destroy();
        this.pan = undefined;
      }
      this.stopMenuPancakeRain();

      this.menuOverlay?.destroy();
      this.menuContainer?.destroy();

      this.scoreContainer?.destroy();
      this.bestContainer?.destroy();
      this.settingsButton.destroy();
      this.settingsBackdrop.destroy();
      this.settingsPanel.destroy();
      this.tutorialPopup.destroy();
      this.tutorialBackdrop.destroy();
      this.backMenuButton.destroy();

      if (this.backgroundMusic) {
        this.backgroundMusic.stop();
        this.backgroundMusic.destroy();
        this.backgroundMusic = undefined;
      }
    });
  }

  private handlePointerDown(): void {
    // Browser audio lock'u ilk kullanıcı etkileşiminde açılır.
    this.applyMusicSetting();

    if (this.gameState !== 'game' && this.gameState !== 'tutorial') {
      return;
    }

    if (this.isSettingsOpen) {
      return;
    }

    if (this.isTutorialPopupOpen) {
      return;
    }

    if (this.pancake) {
      return;
    }

    if (!this.pan) {
      return;
    }

    const panCenter = this.pan.getCenter();
    const spawnY = this.pan.getTopY() - PANCAKE_RESPAWN_OFFSET_Y;
    this.pancake = new Pancake(this, panCenter.x, spawnY, { centerExpand: true });

    this.score = 0;
    this.refreshScoreUI();
    this.previousPancakeAngle = this.pancake.getOrientationAngle();
    this.flipProgress = 0;
    this.hasSubmittedScoreForCurrentPancake = false;

    if (this.gameState === 'tutorial' && this.tutorialStep === 'spawn_prompt') {
      this.tutorialStep = 'wait_pan_touch';
    }
  }

  private handlePreUpdate(): void {
    if (this.gameState !== 'game' && this.gameState !== 'tutorial') {
      return;
    }

    if (this.isTutorialPopupOpen) {
      return;
    }

    this.inputManager.update();
    if (!this.pan) {
      return;
    }
    this.pan.update(this.inputManager.isHolding);

    if (!this.pancake) {
      return;
    }

    const guidePoint = this.pan.getGuidePoint();
    this.pancake.applySubtleGuide(guidePoint.x, guidePoint.y, this.pan.getTopY());
  }

  update(): void {
    if (this.gameState === 'menu') {
      this.updateMenuPancakes();
      return;
    }

    if (!this.pancake) {
      return;
    }
    if (!this.pan) {
      return;
    }

    for (let i = 0; i < PANCAKE_PENETRATION_PASSES; i++) {
      this.pancake.resolvePenetrationAgainst(this.pan.body);
    }

    this.updateFlipScore();
    this.pancake.update();

    if (this.pancake.isOutOfBounds(GAME_WIDTH, GAME_HEIGHT, PANCAKE_DESPAWN_MARGIN)) {
      if (this.gameState === 'game' && !this.hasSubmittedScoreForCurrentPancake) {
        this.submitFinalScore(this.score);
        this.hasSubmittedScoreForCurrentPancake = true;
      }
      this.pancake.destroy();
      this.pancake = undefined;
      this.previousPancakeAngle = undefined;
      this.flipProgress = 0;
    }
  }

  private createScoreUI(): void {
    // Current Score Container
    this.scoreContainer = this.add.container(SCORE_TEXT_X, -80).setDepth(1000).setAlpha(0);

    const scoreBg = this.add.graphics();
    scoreBg.fillStyle(0xfff3e0, 0.9);
    scoreBg.fillRoundedRect(-65, -38, 130, 76, 30);
    scoreBg.lineStyle(5, 0xffa000, 1);
    scoreBg.strokeRoundedRect(-65, -38, 130, 76, 30);

    this.scoreText = this.add.text(0, -2, '0', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '52px',
      color: UI_TEXT_PRIMARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 8,
    }).setOrigin(0.5, 0.5);

    this.scoreContainer.add([scoreBg, this.scoreText]);

    // Best Score Container
    this.bestContainer = this.add.container(SCORE_TEXT_X, -38).setDepth(1000).setAlpha(0);

    const bestBg = this.add.graphics();
    bestBg.fillStyle(0xff8c00, 1);
    bestBg.fillRoundedRect(-54, -18, 108, 36, 18);
    bestBg.lineStyle(3, 0xffe082, 1);
    bestBg.strokeRoundedRect(-54, -18, 108, 36, 18);

    this.bestText = this.add.text(0, 0, 'FLIP +1', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '18px',
      color: UI_TEXT_SECONDARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 3,
    }).setOrigin(0.5, 0.5);

    this.bestContainer.add([bestBg, this.bestText]);

    this.refreshScoreUI();
  }

  private refreshScoreUI(): void {
    if (this.scoreText) {
      this.scoreText.setText(this.score.toString());
    }
    if (this.bestText) {
      this.bestText.setText('FLIP +1');
    }
  }

  private updateFlipScore(): void {
    if (!this.pancake) {
      return;
    }

    const currentAngle = this.pancake.getOrientationAngle();
    if (this.previousPancakeAngle === undefined) {
      this.previousPancakeAngle = currentAngle;
      return;
    }

    const delta = Phaser.Math.Angle.Wrap(currentAngle - this.previousPancakeAngle);
    this.previousPancakeAngle = currentAngle;
    this.flipProgress += delta;

    let gained = 0;
    while (this.flipProgress >= FLIP_SCORE_ROTATION) {
      gained += 1;
      this.flipProgress -= FLIP_SCORE_ROTATION;
    }
    while (this.flipProgress <= -FLIP_SCORE_ROTATION) {
      gained += 1;
      this.flipProgress += FLIP_SCORE_ROTATION;
    }

    if (gained <= 0) {
      return;
    }

    this.score += gained;
    this.refreshScoreUI();

    if (this.gameState === 'tutorial' && this.tutorialStep === 'wait_flip') {
      this.tutorialStep = 'completed';
      this.showTutorialPopup(
        'Great! Every 180° flip gives +1 point.\nKeep flipping to build your score.'
      );
    }

    if (this.scoreContainer) {
      this.tweens.add({
        targets: this.scoreContainer,
        scaleX: 1.25,
        scaleY: 1.25,
        duration: 120,
        yoyo: true,
        ease: 'Quad.easeOut'
      });
    }

    const center = this.pancake.getCenter();
    for (let i = 0; i < gained; i++) {
      this.spawnPointPopup(center.x, center.y);
      if (this.settings.fx) {
        this.sound.play('point', { volume: POINT_SFX_VOLUME });
      }
      this.triggerHaptic('light');
    }
  }

  private spawnPointPopup(centerX: number, centerY: number): void {
    const x = centerX + Phaser.Math.FloatBetween(-POINT_POPUP_RANDOM_X, POINT_POPUP_RANDOM_X);
    const y = centerY + Phaser.Math.FloatBetween(-POINT_POPUP_RANDOM_Y, POINT_POPUP_RANDOM_Y);

    const popup = this.add.text(x, y, '+1', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: `${POINT_POPUP_FONT_SIZE}px`,
      color: UI_TEXT_PRIMARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 6,
    });
    popup.setShadow(0, 4, '#703300', 0, false, true);
    popup.setOrigin(0.5, 0.5);
    popup.setDepth(POINT_POPUP_DEPTH);

    this.tweens.add({
      targets: popup,
      y: y - POINT_POPUP_RISE_Y,
      alpha: 0,
      scale: 1.12,
      duration: POINT_POPUP_DURATION,
      ease: 'Cubic.Out',
      onComplete: () => popup.destroy(),
    });
  }

  private createMusic(): void {
    this.backgroundMusic = this.sound.add('bgm', { loop: true, volume: 0.42 });
    this.applyMusicSetting();
    this.sound.once('unlocked', () => {
      this.applyMusicSetting();
    });
  }

  private applyMusicSetting(): void {
    if (!this.backgroundMusic) {
      return;
    }

    if (!this.settings.music) {
      if (this.backgroundMusic.isPlaying) {
        this.backgroundMusic.stop();
      }
      return;
    }

    if (this.sound.locked) {
      return;
    }

    if (!this.backgroundMusic.isPlaying) {
      this.backgroundMusic.play();
    }
  }

  private createMenuUI(): void {
    const view = this.scale.getViewPort();
    const cx = view.x + view.width / 2;
    const cy = view.y + view.height / 2;

    this.menuOverlay = this.add
      .rectangle(view.x, view.y, view.width, view.height, GAME_BG_COLOR, 1)
      .setOrigin(0, 0)
      .setDepth(1500)
      .setInteractive();

    this.menuContainer = this.add.container(cx, cy).setDepth(1501);

    const titleBaseY = this.isMobile ? -108 : -136;
    const titleFloatY = this.isMobile ? -118 : -151;
    const logoScale = this.isMobile ? MENU_LOGO_SCALE_MOBILE : MENU_LOGO_SCALE_DESKTOP;

    // Title logo (text yerine asset)
    const titleLogo = this.add.image(0, titleBaseY, 'logo').setOrigin(0.5).setScale(logoScale);

    // Floating title animation
    this.tweens.add({
      targets: titleLogo,
      y: titleFloatY,
      duration: 1500,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    // Play Button Group inside container
    const playBtnContainer = this.add.container(0, 72);

    const btnWidth = 240;
    const btnHeight = 80;
    
    // Bottom shadow lip for 3d effect
    const playBtnShadow = this.add.graphics();
    playBtnShadow.fillStyle(0xc25100, 1);
    playBtnShadow.fillRoundedRect(-btnWidth/2, -btnHeight/2 + 8, btnWidth, btnHeight, 40);

    const playBtnBg = this.add.graphics();
    playBtnBg.fillStyle(0xff6a00, 1);
    playBtnBg.fillRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);
    playBtnBg.lineStyle(6, 0xffffff, 1);
    playBtnBg.strokeRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);

    const playText = this.add.text(0, 0, '▶ PLAY', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '36px',
      color: UI_TEXT_SECONDARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 5,
    }).setOrigin(0.5, 0.5);

    const playBtnHit = this.add
      .rectangle(0, 0, btnWidth, btnHeight, 0xffffff, 0.001)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });

    playBtnContainer.add([playBtnShadow, playBtnBg, playText, playBtnHit]);
    playBtnContainer.setSize(btnWidth, btnHeight);

    // Breathing pulse animation for play button
    const pulseTween = this.tweens.add({
      targets: playBtnContainer,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 800,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    // Interactions
    playBtnHit.on('pointerover', () => {
      pulseTween.pause();
      this.tweens.add({
        targets: playBtnContainer,
        scaleX: 1.1,
        scaleY: 1.1,
        duration: 150,
      });
      playBtnBg.clear();
      playBtnBg.fillStyle(0xff8c42, 1); // Brighter hover color
      playBtnBg.fillRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);
      playBtnBg.lineStyle(6, 0xffffff, 1);
      playBtnBg.strokeRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);
    });

    playBtnHit.on('pointerout', () => {
      this.tweens.add({
        targets: playBtnContainer,
        scaleX: 1,
        scaleY: 1,
        duration: 150,
        onComplete: () => pulseTween.resume()
      });
      playBtnBg.clear();
      playBtnBg.fillStyle(0xff6a00, 1);
      playBtnBg.fillRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);
      playBtnBg.lineStyle(6, 0xffffff, 1);
      playBtnBg.strokeRoundedRect(-btnWidth/2, -btnHeight/2, btnWidth, btnHeight, 40);
    });

    playBtnHit.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        this.triggerHaptic('medium');
        
        // Push in animation
        this.tweens.add({
          targets: playBtnContainer,
          scaleX: 0.95,
          scaleY: 0.95,
          y: playBtnContainer.y + 6,
          duration: 100,
          yoyo: true,
          onComplete: () => this.startGame()
        });
      }
    );

    const tutorialBtnContainer = this.add.container(0, TUTORIAL_BUTTON_Y);
    const tutorialShadow = this.add.graphics();
    tutorialShadow.fillStyle(0x7a3a00, 1);
    tutorialShadow.fillRoundedRect(
      -TUTORIAL_BUTTON_WIDTH / 2,
      -TUTORIAL_BUTTON_HEIGHT / 2 + 6,
      TUTORIAL_BUTTON_WIDTH,
      TUTORIAL_BUTTON_HEIGHT,
      28
    );

    const tutorialBg = this.add.graphics();
    tutorialBg.fillStyle(0xffb347, 1);
    tutorialBg.fillRoundedRect(
      -TUTORIAL_BUTTON_WIDTH / 2,
      -TUTORIAL_BUTTON_HEIGHT / 2,
      TUTORIAL_BUTTON_WIDTH,
      TUTORIAL_BUTTON_HEIGHT,
      28
    );
    tutorialBg.lineStyle(4, 0xffffff, 1);
    tutorialBg.strokeRoundedRect(
      -TUTORIAL_BUTTON_WIDTH / 2,
      -TUTORIAL_BUTTON_HEIGHT / 2,
      TUTORIAL_BUTTON_WIDTH,
      TUTORIAL_BUTTON_HEIGHT,
      28
    );

    const tutorialText = this.add.text(0, 0, 'TUTORIAL', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '28px',
      color: '#fff6e3',
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 4,
    }).setOrigin(0.5, 0.5);

    const tutorialHit = this.add
      .rectangle(0, 0, TUTORIAL_BUTTON_WIDTH, TUTORIAL_BUTTON_HEIGHT, 0xffffff, 0.001)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });

    tutorialHit.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        this.triggerHaptic('light');
        this.tweens.add({
          targets: tutorialBtnContainer,
          scaleX: 0.96,
          scaleY: 0.96,
          duration: 90,
          yoyo: true,
          onComplete: () => this.startTutorial(),
        });
      }
    );

    tutorialBtnContainer.add([tutorialShadow, tutorialBg, tutorialText, tutorialHit]);
    tutorialBtnContainer.setSize(TUTORIAL_BUTTON_WIDTH, TUTORIAL_BUTTON_HEIGHT);

    this.menuContainer.add([titleLogo, playBtnContainer, tutorialBtnContainer]);
  }

  private startMenuPancakeRain(): void {
    this.stopMenuPancakeRain();

    this.spawnMenuPancake();
    this.spawnMenuPancake();
    this.scheduleNextMenuPancakeSpawn();
  }

  private scheduleNextMenuPancakeSpawn(): void {
    if (this.gameState !== 'menu') {
      return;
    }

    const delay = Phaser.Math.Between(
      MENU_PANCAKE_SPAWN_INTERVAL_MIN_MS,
      MENU_PANCAKE_SPAWN_INTERVAL_MAX_MS
    );
    this.menuPancakeSpawnTimer = this.time.delayedCall(delay, () => {
      this.menuPancakeSpawnTimer = undefined;
      if (this.gameState !== 'menu') {
        return;
      }
      this.spawnMenuPancake();
      this.scheduleNextMenuPancakeSpawn();
    });
  }

  private spawnMenuPancake(): void {
    if (this.gameState !== 'menu') {
      return;
    }

    if (this.menuPancakes.length >= MENU_PANCAKE_MAX_ACTIVE) {
      const oldestPancake = this.menuPancakes.shift();
      if (oldestPancake) {
        this.menuPancakeMotions.delete(oldestPancake);
      }
      oldestPancake?.destroy();
    }

    const view = this.scale.getViewPort();
    const minX = view.x + MENU_PANCAKE_SPAWN_MARGIN_X;
    const maxX = view.x + view.width - MENU_PANCAKE_SPAWN_MARGIN_X;
    const spawnX = Phaser.Math.FloatBetween(minX, maxX);
    const spawnY = view.y + Phaser.Math.FloatBetween(MENU_PANCAKE_SPAWN_Y_MIN, MENU_PANCAKE_SPAWN_Y_MAX);

    const pancake = new Pancake(this, spawnX, spawnY);
    pancake.setVisualDepth(MENU_PANCAKE_DEPTH);
    this.setMenuPancakeInitialVelocity(pancake);
    this.menuPancakeMotions.set(pancake, this.createMenuPancakeMotionProfile());
    this.menuPancakes.push(pancake);
  }

  private setMenuPancakeInitialVelocity(pancake: Pancake): void {
    const bodyApi = this.matter.body as unknown as {
      setVelocity: (
        body: MatterJS.BodyType,
        velocity: { x: number; y: number }
      ) => void;
    };
    const baseVX = Phaser.Math.FloatBetween(MENU_PANCAKE_BASE_VX_MIN, MENU_PANCAKE_BASE_VX_MAX);
    const baseVY = Phaser.Math.FloatBetween(MENU_PANCAKE_BASE_VY_MIN, MENU_PANCAKE_BASE_VY_MAX);
    const spinSign = Phaser.Math.Between(0, 1) === 0 ? -1 : 1;
    const spinVX = spinSign * Phaser.Math.FloatBetween(MENU_PANCAKE_SPIN_VX_MIN, MENU_PANCAKE_SPIN_VX_MAX);
    const spinVY = spinSign * Phaser.Math.FloatBetween(MENU_PANCAKE_SPIN_VY_MIN, MENU_PANCAKE_SPIN_VY_MAX);
    const nodeCount = pancake.nodes.length;
    const midIndex = (nodeCount - 1) / 2;

    for (let i = 0; i < nodeCount; i++) {
      const node = pancake.nodes[i];
      const normalizedOffset = midIndex > 0 ? (i - midIndex) / midIndex : 0;
      bodyApi.setVelocity(node, {
        x: baseVX + normalizedOffset * spinVX + Phaser.Math.FloatBetween(-MENU_PANCAKE_NODE_VX_JITTER, MENU_PANCAKE_NODE_VX_JITTER),
        y: baseVY - normalizedOffset * spinVY + Phaser.Math.FloatBetween(-MENU_PANCAKE_NODE_VY_JITTER, MENU_PANCAKE_NODE_VY_JITTER),
      });
    }
  }

  private updateMenuPancakes(): void {
    for (let i = this.menuPancakes.length - 1; i >= 0; i--) {
      const menuPancake = this.menuPancakes[i];

      this.applyMenuPancakeMotion(menuPancake);
      menuPancake.update();

      if (menuPancake.isOutOfBounds(GAME_WIDTH, GAME_HEIGHT, MENU_PANCAKE_DESPAWN_MARGIN)) {
        this.menuPancakeMotions.delete(menuPancake);
        menuPancake.destroy();
        this.menuPancakes.splice(i, 1);
      }
    }
  }

  private createMenuPancakeMotionProfile(): MenuPancakeMotion {
    return {
      forceX: Phaser.Math.FloatBetween(-MENU_PANCAKE_RANDOM_FORCE_PUSH_X, MENU_PANCAKE_RANDOM_FORCE_PUSH_X),
      forceY: Phaser.Math.FloatBetween(-MENU_PANCAKE_RANDOM_FORCE_PUSH_Y, MENU_PANCAKE_RANDOM_FORCE_PUSH_Y),
      torqueY: Phaser.Math.FloatBetween(-MENU_PANCAKE_RANDOM_FORCE_TORQUE_Y, MENU_PANCAKE_RANDOM_FORCE_TORQUE_Y),
      phaseX: Phaser.Math.FloatBetween(0, Math.PI * 2),
      phaseY: Phaser.Math.FloatBetween(0, Math.PI * 2),
      phaseTorque: Phaser.Math.FloatBetween(0, Math.PI * 2),
      freqX: Phaser.Math.FloatBetween(MENU_PANCAKE_MOTION_FREQ_MIN, MENU_PANCAKE_MOTION_FREQ_MAX),
      freqY: Phaser.Math.FloatBetween(MENU_PANCAKE_MOTION_FREQ_MIN, MENU_PANCAKE_MOTION_FREQ_MAX),
      freqTorque: Phaser.Math.FloatBetween(MENU_PANCAKE_MOTION_FREQ_MIN, MENU_PANCAKE_MOTION_FREQ_MAX),
    };
  }

  private applyMenuPancakeMotion(menuPancake: Pancake): void {
    if (menuPancake.nodes.length < 2) {
      return;
    }
    const motion = this.menuPancakeMotions.get(menuPancake);
    if (!motion) {
      return;
    }

    const bodyApi = this.matter.body as unknown as {
      applyForce: (
        body: MatterJS.BodyType,
        position: { x: number; y: number },
        force: { x: number; y: number }
      ) => void;
    };

    const time = this.time.now * 0.001;
    const pushX = Math.sin(time * motion.freqX + motion.phaseX) * motion.forceX;
    const pushY = Math.cos(time * motion.freqY + motion.phaseY) * motion.forceY;

    for (const node of menuPancake.nodes) {
      bodyApi.applyForce(node, node.position, { x: pushX, y: pushY });
    }

    const first = menuPancake.nodes[0];
    const last = menuPancake.nodes[menuPancake.nodes.length - 1];
    const torqueY = Math.sin(time * motion.freqTorque + motion.phaseTorque) * motion.torqueY;
    bodyApi.applyForce(first, first.position, { x: 0, y: -torqueY });
    bodyApi.applyForce(last, last.position, { x: 0, y: torqueY });
  }

  private stopMenuPancakeRain(): void {
    this.menuPancakeSpawnTimer?.remove(false);
    this.menuPancakeSpawnTimer = undefined;

    for (const menuPancake of this.menuPancakes) {
      menuPancake.destroy();
    }
    this.menuPancakes.length = 0;
    this.menuPancakeMotions.clear();
  }

  private createBackMenuButton(): void {
    this.backMenuButton = this.add.container(0, 0).setDepth(BACK_MENU_BUTTON_DEPTH).setVisible(false);

    const radius = BACK_MENU_BUTTON_RADIUS;

    const shadow = this.add.graphics();
    shadow.fillStyle(0xc56000, 1);
    shadow.fillCircle(0, 4, radius);

    const bg = this.add.graphics();
    bg.fillStyle(0xff8c00, 1);
    bg.fillCircle(0, 0, radius);
    bg.lineStyle(4, 0xffffff, 1);
    bg.strokeCircle(0, 0, radius);

    const icon = this.add.text(0, -1, '<', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '30px',
      color: '#fff6e3',
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 4,
    }).setOrigin(0.5, 0.5);

    const hit = this.add.circle(0, 0, radius, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => {
      event.stopPropagation();
      this.triggerHaptic('light');
      this.tweens.add({
        targets: this.backMenuButton,
        scaleX: 0.9,
        scaleY: 0.9,
        duration: 90,
        yoyo: true,
        onComplete: () => this.returnToMainMenu(),
      });
    });

    this.backMenuButton.add([shadow, bg, icon, hit]);
  }

  private layoutBackMenuButton(): void {
    const view = this.scale.getViewPort();
    const safeTopPx = this.isMobile ? SETTINGS_SAFE_TOP_MOBILE : SETTINGS_SAFE_TOP_DESKTOP;
    const safeTopWorld = this.getSafeTopWorld(safeTopPx);
    const y = view.y + safeTopWorld + BACK_MENU_BUTTON_RADIUS;
    this.backMenuButton.setPosition(
      view.x + BACK_MENU_BUTTON_MARGIN_LEFT + BACK_MENU_BUTTON_RADIUS,
      y
    );
  }

  private updateBackMenuButtonVisibility(): void {
    this.backMenuButton.setVisible(this.gameState === 'game' || this.gameState === 'tutorial');
  }

  private returnToMainMenu(): void {
    if (this.gameState === 'menu') {
      return;
    }

    this.gameState = 'menu';
    this.tutorialStep = 'none';
    this.setWorldPaused(false);

    if (this.isTutorialPopupOpen) {
      this.isTutorialPopupOpen = false;
      this.tutorialOnClose = undefined;
      this.tutorialBackdrop.setVisible(false);
      this.tutorialPopup.setVisible(false);
    }
    if (this.isSettingsOpen) {
      this.closeSettingsModal();
    }

    this.inputManager.setEnabled(false);

    if (this.pancake) {
      this.pancake.destroy();
      this.pancake = undefined;
    }
    if (this.pan) {
      this.pan.destroy();
      this.pan = undefined;
    }

    this.previousPancakeAngle = undefined;
    this.flipProgress = 0;

    this.scoreContainer.setAlpha(0).setY(-80).setScale(1);
    this.bestContainer.setAlpha(0).setY(-38);

    this.menuOverlay?.destroy();
    this.menuContainer?.destroy();
    this.menuOverlay = undefined;
    this.menuContainer = undefined;

    this.createMenuUI();
    this.startMenuPancakeRain();
    this.updateBackMenuButtonVisibility();
  }

  private createTutorialUI(): void {
    const view = this.scale.getViewPort();
    this.tutorialBackdrop = this.add
      .rectangle(0, 0, view.width, view.height, 0x000000, 0.55)
      .setOrigin(0, 0)
      .setDepth(TUTORIAL_UI_DEPTH)
      .setVisible(false)
      .setInteractive();

    const panelShadow = this.add.graphics();
    panelShadow.fillStyle(0x703300, 0.35);
    panelShadow.fillRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2,
      -TUTORIAL_POPUP_HEIGHT / 2 + 8,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      24
    );

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0xfff8ee, 1);
    panelBg.fillRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2,
      -TUTORIAL_POPUP_HEIGHT / 2,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      24
    );
    panelBg.lineStyle(6, 0xffa000, 1);
    panelBg.strokeRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2,
      -TUTORIAL_POPUP_HEIGHT / 2,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      24
    );

    this.tutorialText = this.add.text(0, -34, '', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '30px',
      align: 'center',
      color: UI_TEXT_SECONDARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 4,
      wordWrap: { width: TUTORIAL_POPUP_WIDTH - 56 },
    }).setOrigin(0.5, 0.5);

    const okBg = this.add.graphics();
    okBg.fillStyle(0xff8c00, 1);
    okBg.fillRoundedRect(-86, 62, 172, 56, 20);
    okBg.lineStyle(4, 0xffffff, 1);
    okBg.strokeRoundedRect(-86, 62, 172, 56, 20);

    const okText = this.add.text(0, 90, 'OK', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '28px',
      color: '#fff6e3',
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 4,
    }).setOrigin(0.5, 0.5);

    this.tutorialOkHit = this.add.rectangle(0, 90, 172, 56, 0xffffff, 0.001)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    this.tutorialOkHit.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => {
      event.stopPropagation();
      this.closeTutorialPopup();
    });

    this.tutorialPopup = this.add.container(0, 0, [
      panelShadow,
      panelBg,
      this.tutorialText,
      okBg,
      okText,
      this.tutorialOkHit,
    ]);
    this.tutorialPopup.setScale(this.isMobile ? TUTORIAL_POPUP_MOBILE_SCALE : 1);
    this.tutorialPopup.setDepth(TUTORIAL_UI_DEPTH + 1);
    this.tutorialPopup.setVisible(false);
  }

  private showTutorialPopup(text: string, onClose?: () => void): void {
    this.tutorialText.setText(text);
    this.tutorialOnClose = onClose;
    this.isTutorialPopupOpen = true;
    this.tutorialBackdrop.setVisible(true);
    this.tutorialPopup.setVisible(true);
    this.setWorldPaused(true);
    this.inputManager.setEnabled(false);
  }

  private closeTutorialPopup(): void {
    if (!this.isTutorialPopupOpen) {
      return;
    }

    this.isTutorialPopupOpen = false;
    this.tutorialBackdrop.setVisible(false);
    this.tutorialPopup.setVisible(false);
    this.setWorldPaused(false);

    if (!this.isSettingsOpen && (this.gameState === 'game' || this.gameState === 'tutorial')) {
      this.inputManager.setEnabled(true);
    }

    const onClose = this.tutorialOnClose;
    this.tutorialOnClose = undefined;
    onClose?.();
  }

  private setWorldPaused(paused: boolean): void {
    const world = this.matter.world as any;
    if (paused) {
      if (typeof world.pause === 'function') {
        world.pause();
        return;
      }
      if (world.engine?.timing) {
        world.engine.timing.timeScale = 0;
      }
      return;
    }

    if (typeof world.resume === 'function') {
      world.resume();
      return;
    }
    if (world.engine?.timing) {
      world.engine.timing.timeScale = 1;
    }
  }

  private handleCollisionStart(event: any): void {
    if (
      this.gameState !== 'tutorial' ||
      this.tutorialStep !== 'wait_pan_touch' ||
      !this.pan ||
      !this.pancake ||
      this.isTutorialPopupOpen
    ) {
      return;
    }

    const panBody = this.pan.body;
    for (const pair of event.pairs ?? []) {
      const bodyA = pair.bodyA as MatterJS.BodyType;
      const bodyB = pair.bodyB as MatterJS.BodyType;
      const hitPan = bodyA === panBody || bodyB === panBody;
      if (!hitPan) {
        continue;
      }

      const other = bodyA === panBody ? bodyB : bodyA;
      if (this.pancake.nodes.includes(other)) {
        this.tutorialStep = 'wait_flip';
        this.showTutorialPopup('Click and hold to move the pan.\nTry to flip!');
        break;
      }
    }
  }

  private startTutorial(): void {
    if (this.gameState !== 'menu') return;
    this.gameState = 'tutorial';
    this.tutorialStep = 'spawn_prompt';
    this.pan = new Pan(this);
    this.stopMenuPancakeRain();

    this.tweens.add({
      targets: [this.menuOverlay, this.menuContainer],
      alpha: 0,
      duration: 320,
      ease: 'Power2.In',
      onComplete: () => {
        this.menuOverlay?.destroy();
        this.menuContainer?.destroy();
        this.menuOverlay = undefined;
        this.menuContainer = undefined;
      },
    });

    this.tweens.add({
      targets: this.scoreContainer,
      y: SCORE_TEXT_Y,
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 180,
    });
    this.tweens.add({
      targets: this.bestContainer,
      y: SCORE_TEXT_Y + 65,
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 260,
    });

    this.showTutorialPopup('Tap anywhere to spawn a pancake.');
    this.updateBackMenuButtonVisibility();
  }

  private startGame(): void {
    if (this.gameState !== 'menu') return;
    this.gameState = 'game';
    this.tutorialStep = 'none';
    this.pan = new Pan(this);
    this.stopMenuPancakeRain();
    this.inputManager.setEnabled(true);
    this.updateBackMenuButtonVisibility();

    // Fade out menu elements
    this.tweens.add({
      targets: [this.menuOverlay, this.menuContainer],
      alpha: 0,
      duration: 320,
      ease: 'Power2.In',
      onComplete: () => {
        this.menuOverlay?.destroy();
        this.menuContainer?.destroy();
        this.menuOverlay = undefined;
        this.menuContainer = undefined;
      },
    });

    // Score UI enters
    this.tweens.add({
      targets: this.scoreContainer,
      y: SCORE_TEXT_Y,
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 180,
    });
    this.tweens.add({
      targets: this.bestContainer,
      y: SCORE_TEXT_Y + 65,
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 260,
    });
  }

  private createSettingsUI(): void {
    const view = this.scale.getViewPort();
    this.settingsBackdrop = this.add
      .rectangle(0, 0, view.width, view.height, 0x000000, 0.55)
      .setOrigin(0, 0)
      .setDepth(SETTINGS_UI_DEPTH)
      .setVisible(false)
      .setInteractive();

    this.settingsBackdrop.on('pointerdown', (_p: any,  _x: any,  _y: any, event: any) => {
      event.stopPropagation();
      this.closeSettingsModal();
    });

    const modalWidth = SETTINGS_MODAL_WIDTH;
    const modalHeight = SETTINGS_MODAL_HEIGHT + 40;

    const panelShadow = this.add.graphics();
    panelShadow.fillStyle(0x703300, 0.35);
    panelShadow.fillRoundedRect(-modalWidth / 2, -modalHeight / 2 + 8, modalWidth, modalHeight, 28);

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0xfff8ee, 1);
    panelBg.fillRoundedRect(-modalWidth / 2, -modalHeight / 2, modalWidth, modalHeight, 28);
    panelBg.lineStyle(6, 0xffa000, 1);
    panelBg.strokeRoundedRect(-modalWidth / 2, -modalHeight / 2, modalWidth, modalHeight, 28);

    const panelHitArea = this.add.rectangle(0, 0, modalWidth, modalHeight, 0xffffff, 0.001).setInteractive();
    panelHitArea.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => event.stopPropagation());

    const title = this.add.text(0, -96, 'SETTINGS', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '34px',
      color: UI_TEXT_PRIMARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 6,
    }).setOrigin(0.5, 0.5);

    this.settingsPanel = this.add.container(0, 0, [panelShadow, panelBg, panelHitArea, title]);
    this.settingsPanel.setDepth(SETTINGS_UI_DEPTH + 1);
    this.settingsPanel.setVisible(false);

    this.createSettingRow('Music', 'music', -35);
    this.createSettingRow('FX', 'fx', 25);
    this.createSettingRow('Haptics', 'haptics', 85);

    this.settingsButton = this.add.container(0, 0).setDepth(SETTINGS_UI_DEPTH + 2);

    const btnRadius = SETTINGS_BUTTON_RADIUS;
    const sBtnShadow = this.add.graphics();
    sBtnShadow.fillStyle(0xc56000, 1);
    sBtnShadow.fillCircle(0, 5, btnRadius);

    const sBtnBg = this.add.graphics();
    sBtnBg.fillStyle(0xff8c00, 1);
    sBtnBg.fillCircle(0, 0, btnRadius);
    sBtnBg.lineStyle(4, 0xffffff, 1);
    sBtnBg.strokeCircle(0, 0, btnRadius);

    const sBtnIcon = this.add.text(0, 0, '\u2699', {
      fontFamily: UI_FONT_FAMILY,
      fontSize: '34px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const sBtnHit = this.add.circle(0, 0, btnRadius, 0xffffff, 0.001).setInteractive({ useHandCursor: true });

    this.settingsButton.add([sBtnShadow, sBtnBg, sBtnIcon, sBtnHit]);

    sBtnHit.on('pointerdown', (_p: any,  _x: any,  _y: any, event: any) => {
      event.stopPropagation();
      this.triggerHaptic('light');

      this.tweens.add({
        targets: this.settingsButton,
        scaleX: 0.85,
        scaleY: 0.85,
        duration: 80,
        yoyo: true,
        onComplete: () => {
          if (this.isSettingsOpen) {
            this.closeSettingsModal();
          } else {
            this.openSettingsModal();
          }
        }
      });
    });

    this.layoutSettingsUI();
    this.refreshSettingsUI();
  }

  private createSettingRow(label: string, key: keyof SettingsState, y: number): void {
    const labelText = this.add.text(-120, y, label, {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '26px',
      color: UI_TEXT_SECONDARY_COLOR,
      stroke: UI_TEXT_STROKE_COLOR,
      strokeThickness: 3,
    }).setOrigin(0, 0.5);

    const toggleWidth = 84;
    const toggleHeight = 44;
    const toggleX = 40;

    const toggleBg = this.add.graphics();
    // Wrap handle in a local space so we can tween its x coordinate easily
    const toggleHandle = this.add.graphics();
    toggleHandle.y = y;
    
    // Draw handle visuals at 0,0 locally
    toggleHandle.fillStyle(0xffffff, 1);
    toggleHandle.fillCircle(0, 0, 16);
    toggleHandle.lineStyle(2, 0x000000, 0.1);
    toggleHandle.strokeCircle(0, 0, 16);

    const toggleHit = this.add.rectangle(toggleX, y - toggleHeight / 2, toggleWidth, toggleHeight, 0xffffff, 0.001)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true });

    const toggle = (event: Phaser.Types.Input.EventData): void => {
      event.stopPropagation();
      this.settings[key] = !this.settings[key];
      this.saveSettings();
      this.triggerHaptic('light');
      this.refreshSettingsUI(true);
      if (key === 'music') {
        this.applyMusicSetting();
      }
    };

    toggleHit.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => toggle(event));

    this.settingsPanel.add([labelText, toggleBg, toggleHandle, toggleHit]);
    this.settingRows.push({ key, toggleBg, toggleHandle, baseY: y });
  }

  private openSettingsModal(): void {
    if (this.isSettingsOpen) return;
    this.isSettingsOpen = true;
    this.settingsBackdrop.setVisible(true);
    this.settingsPanel.setVisible(true);
    this.settingsPanel.setAlpha(0);
    this.settingsPanel.setScale(0.85);
    this.inputManager.setEnabled(false);

    this.tweens.add({
      targets: this.settingsPanel,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 350,
      ease: 'Back.Out'
    });
  }

  private closeSettingsModal(): void {
    if (!this.isSettingsOpen) return;
    this.isSettingsOpen = false;
    if ((this.gameState === 'game' || this.gameState === 'tutorial') && !this.isTutorialPopupOpen) {
      this.inputManager.setEnabled(true);
    }

    this.tweens.add({
      targets: this.settingsPanel,
      alpha: 0,
      scaleX: 0.85,
      scaleY: 0.85,
      duration: 200,
      ease: 'Power2.In',
      onComplete: () => {
        this.settingsBackdrop.setVisible(false);
        this.settingsPanel.setVisible(false);
      }
    });
  }

  private refreshSettingsUI(animate: boolean = false): void {
    const toggleWidth = 84;
    const toggleHeight = 44;
    const toggleX = 40;
    const pillRadius = 22;

    for (const row of this.settingRows) {
      const enabled = this.settings[row.key];
      const targetHandleX = enabled ? toggleX + toggleWidth - 22 : toggleX + 22;
      
      row.toggleBg.clear();
      row.toggleBg.fillStyle(enabled ? 0x4caf50 : 0xe0e0e0, 1);
      row.toggleBg.fillRoundedRect(toggleX, row.baseY - toggleHeight / 2, toggleWidth, toggleHeight, pillRadius);
      row.toggleBg.lineStyle(4, enabled ? 0x388e3c : 0x9e9e9e, 1);
      row.toggleBg.strokeRoundedRect(toggleX, row.baseY - toggleHeight / 2, toggleWidth, toggleHeight, pillRadius);

      if (animate) {
        this.tweens.add({
          targets: row.toggleHandle,
          x: targetHandleX,
          duration: 200,
          ease: 'Sine.easeInOut'
        });
      } else {
        row.toggleHandle.x = targetHandleX;
      }
    }
  }

  private handleResize(): void {
    this.layoutSettingsUI();
    this.layoutTutorialUI();
    this.layoutBackMenuButton();
  }

  private layoutSettingsUI(): void {
    const view = this.scale.getViewPort();
    const safeTopPx = this.isMobile ? SETTINGS_SAFE_TOP_MOBILE : SETTINGS_SAFE_TOP_DESKTOP;
    const safeTopWorld = this.getSafeTopWorld(safeTopPx);
    const viewX = view.x;
    const viewY = view.y;
    const viewWidth = view.width;
    const viewHeight = view.height;
    const settingsY = viewY + safeTopWorld + SETTINGS_BUTTON_RADIUS;

    this.settingsButton.setPosition(
      viewX + viewWidth - SETTINGS_BUTTON_MARGIN_RIGHT - SETTINGS_BUTTON_RADIUS,
      settingsY
    );
    this.settingsBackdrop.setPosition(viewX, viewY);
    this.settingsBackdrop.setSize(viewWidth, viewHeight);
    this.settingsBackdrop.setDisplaySize(viewWidth, viewHeight);
    this.settingsPanel.setPosition(viewX + viewWidth / 2, viewY + viewHeight / 2);
  }

  private layoutTutorialUI(): void {
    const view = this.scale.getViewPort();
    this.tutorialBackdrop.setPosition(view.x, view.y);
    this.tutorialBackdrop.setSize(view.width, view.height);
    this.tutorialBackdrop.setDisplaySize(view.width, view.height);
    this.tutorialPopup.setPosition(view.x + view.width / 2, view.y + view.height / 2);
  }

  private getSafeTopWorld(safeTopPx: number): number {
    const scaleY = this.scale.displayScale?.y ?? 1;
    if (!Number.isFinite(scaleY) || scaleY <= 0) {
      return safeTopPx;
    }
    return safeTopPx / scaleY;
  }

  private loadSettings(): SettingsState {
    const fallback: SettingsState = { music: true, fx: true, haptics: true };
    try {
      const raw = window.localStorage.getItem(GameScene.SETTINGS_STORAGE_KEY);
      if (!raw) {
        return fallback;
      }
      const parsed = JSON.parse(raw) as Partial<SettingsState>;
      return {
        music: typeof parsed.music === 'boolean' ? parsed.music : fallback.music,
        fx: typeof parsed.fx === 'boolean' ? parsed.fx : fallback.fx,
        haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : fallback.haptics,
      };
    } catch {
      return fallback;
    }
  }

  private saveSettings(): void {
    window.localStorage.setItem(GameScene.SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
  }

  private submitFinalScore(score: number): void {
    const appWindow = window as Window & {
      submitScore?: (value: number) => void;
    };

    if (typeof appWindow.submitScore === 'function') {
      appWindow.submitScore(score);
      return;
    }

    const parentWindow = window.parent as Window & {
      submitScore?: (value: number) => void;
    };
    if (parentWindow && parentWindow !== window && typeof parentWindow.submitScore === 'function') {
      parentWindow.submitScore(score);
    }
  }

  private triggerHaptic(type: HapticType): void {
    if (!this.settings.haptics) {
      return;
    }

    const appWindow = window as Window & {
      triggerHaptic?: (hapticType: HapticType) => void;
    };
    if (typeof appWindow.triggerHaptic === 'function') {
      appWindow.triggerHaptic(type);
      return;
    }

    // Bazı embed senaryolarında bridge parent window üzerinde olabilir.
    const parentWindow = window.parent as Window & {
      triggerHaptic?: (hapticType: HapticType) => void;
    };
    if (parentWindow && parentWindow !== window && typeof parentWindow.triggerHaptic === 'function') {
      parentWindow.triggerHaptic(type);
      return;
    }

    // Local/web fallback (platform bridge yoksa).
    if (typeof navigator.vibrate === 'function') {
      const pattern =
        type === 'heavy' || type === 'success'
          ? [28, 24, 36]
          : type === 'medium'
            ? [22]
            : [14];
      navigator.vibrate(pattern);
    }
  }
}
