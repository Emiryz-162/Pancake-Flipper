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
  POINT_POPUP_RANDOM_X,
  POINT_POPUP_RANDOM_Y,
  POINT_POPUP_RISE_Y,
  POINT_POPUP_DURATION,
  POINT_POPUP_FONT_SIZE,
  POINT_POPUP_DEPTH,
  POINT_SFX_VOLUME,
  SETTINGS_SAFE_TOP_DESKTOP,
  SETTINGS_SAFE_TOP_MOBILE,
  SETTINGS_MODAL_WIDTH,
  SETTINGS_MODAL_HEIGHT,
  SETTINGS_UI_DEPTH,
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
  TUTORIAL_POPUP_WIDTH,
  TUTORIAL_POPUP_HEIGHT,
  TUTORIAL_UI_DEPTH,
  TUTORIAL_POPUP_MOBILE_SCALE,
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
  private score = 0;
  private previousPancakeAngle?: number;
  private flipProgress = 0;
  private hasSubmittedScoreForCurrentPancake = false;

  private settings: SettingsState = { music: true, fx: true, haptics: true };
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

  constructor() {
    super({ key: 'GameScene' });
  }

  preload(): void {
    this.load.image('arm', 'assets/hand.png');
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
    this.layoutTutorialUI();
    this.createMusic();
    this.emitGameStateChangeEvent();
    this.emitSettingsVisibilityEvent();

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
      this.settingsBackdrop.destroy();
      this.settingsPanel.destroy();
      this.tutorialPopup.destroy();
      this.tutorialBackdrop.destroy();

      if (this.backgroundMusic) {
        this.backgroundMusic.stop();
        this.backgroundMusic.destroy();
        this.backgroundMusic = undefined;
      }
    });
  }

  public startGameFromUi(): void {
    this.applyMusicSetting();
    this.startGame();
  }

  public startTutorialFromUi(): void {
    this.applyMusicSetting();
    this.startTutorial();
  }

  public toggleSettingsFromUi(): void {
    this.applyMusicSetting();
    if (this.isSettingsOpen) {
      return;
    }
    this.openSettingsModal();
  }

  public returnToMainMenuFromUi(): void {
    this.triggerHaptic('light');
    this.returnToMainMenu();
  }

  private emitGameStateChangeEvent(): void {
    window.dispatchEvent(
      new CustomEvent('pancake:statechange', {
        detail: { state: this.gameState },
      })
    );
  }

  private emitSettingsVisibilityEvent(): void {
    window.dispatchEvent(
      new CustomEvent('pancake:settingschange', {
        detail: { isOpen: this.isSettingsOpen },
      })
    );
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
    this.scoreContainer = this.add
      .container(this.getHudCenterX(), this.getScoreHiddenY())
      .setDepth(1000)
      .setAlpha(0);
    const textResolution = this.getTextResolution();

    const scoreSurface = this.add.graphics();
    scoreSurface.fillStyle(0xf8f6ef, 0.98);
    scoreSurface.fillRoundedRect(-72, -44, 144, 84, 24);
    scoreSurface.lineStyle(2, 0xe7dcc6, 1);
    scoreSurface.strokeRoundedRect(-72, -44, 144, 84, 24);

    const scoreDivider = this.add.graphics();
    scoreDivider.fillStyle(0xeee6d4, 1);
    scoreDivider.fillRoundedRect(-72, -12, 144, 2, 1);

    const scoreLabelBg = this.add.graphics();
    scoreLabelBg.fillStyle(0xe68d56, 1);
    scoreLabelBg.fillRoundedRect(-40, -38, 80, 24, 12);

    const scoreLabel = this.add.text(0, -26, 'Score', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: '600',
      fontSize: '15px',
      color: '#fff7ee',
    })
      .setResolution(textResolution)
      .setOrigin(0.5, 0.5);

    this.scoreText = this.add.text(0, 15, '0', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: '700',
      fontSize: '46px',
      color: '#4f4033',
    })
      .setResolution(textResolution)
      .setOrigin(0.5, 0.5);

    this.scoreContainer.add([
      scoreSurface,
      scoreDivider,
      scoreLabelBg,
      scoreLabel,
      this.scoreText,
    ]);

    this.refreshScoreUI();
  }

  private refreshScoreUI(): void {
    if (this.scoreText) {
      this.scoreText.setText(this.score.toString());
    }
  }

  private getHudCenterX(): number {
    const view = this.scale.getViewPort();
    return view.x + view.width / 2;
  }

  private getTextResolution(): number {
    const configured = Number((this.game.config as { resolution?: number }).resolution);
    if (Number.isFinite(configured) && configured > 0) {
      return configured;
    }
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  private cssPxToWorld(px: number): number {
    const displayHeight = Math.max(1, this.scale.displaySize.height);
    return px * (this.scale.height / displayHeight);
  }

  private getSafeAreaInsetTopPx(): number {
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.top = '0';
    probe.style.left = '0';
    probe.style.paddingTop = 'env(safe-area-inset-top)';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    document.body.appendChild(probe);
    const inset = Number.parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
    probe.remove();
    return inset;
  }

  private getScoreHudY(): number {
    const view = this.scale.getViewPort();
    const safeTopPx = this.isMobile ? SETTINGS_SAFE_TOP_MOBILE : SETTINGS_SAFE_TOP_DESKTOP;
    const headerRowHalfHeightPx = 26;
    const yOffsetPx = safeTopPx + this.getSafeAreaInsetTopPx() + headerRowHalfHeightPx;
    return view.y + this.cssPxToWorld(yOffsetPx);
  }

  private getScoreHiddenY(): number {
    return this.getScoreHudY() - this.cssPxToWorld(120);
  }

  private layoutScoreHud(): void {
    this.scoreContainer.setX(this.getHudCenterX());
    this.scoreContainer.setY(this.gameState === 'menu' ? this.getScoreHiddenY() : this.getScoreHudY());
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
        scaleX: 1.08,
        scaleY: 1.08,
        duration: 90,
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
      fontStyle: '600',
      fontSize: `${POINT_POPUP_FONT_SIZE - 4}px`,
      color: '#5f4b39',
    });
    popup.setAlpha(0.92);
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

    this.scoreContainer.setAlpha(0).setScale(1);
    this.layoutScoreHud();

    this.menuOverlay?.destroy();
    this.menuContainer?.destroy();
    this.menuOverlay = undefined;
    this.menuContainer = undefined;

    this.createMenuUI();
    this.startMenuPancakeRain();
    this.emitGameStateChangeEvent();
  }

  private createTutorialUI(): void {
    const view = this.scale.getViewPort();
    this.tutorialBackdrop = this.add
      .rectangle(0, 0, view.width, view.height, 0x2d241e, 0.34)
      .setOrigin(0, 0)
      .setDepth(TUTORIAL_UI_DEPTH)
      .setVisible(false)
      .setInteractive();

    const panelShadow = this.add.graphics();
    panelShadow.fillStyle(0x000000, 0.1);
    panelShadow.fillRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2 + 2,
      -TUTORIAL_POPUP_HEIGHT / 2 + 6,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      22
    );

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0xfcfbf8, 1);
    panelBg.fillRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2,
      -TUTORIAL_POPUP_HEIGHT / 2,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      22
    );
    panelBg.lineStyle(2, 0xe8dfd1, 1);
    panelBg.strokeRoundedRect(
      -TUTORIAL_POPUP_WIDTH / 2,
      -TUTORIAL_POPUP_HEIGHT / 2,
      TUTORIAL_POPUP_WIDTH,
      TUTORIAL_POPUP_HEIGHT,
      22
    );

    this.tutorialText = this.add.text(0, -26, '', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: '600',
      fontSize: '26px',
      align: 'center',
      color: '#4f4033',
      wordWrap: { width: TUTORIAL_POPUP_WIDTH - 72 },
    }).setOrigin(0.5, 0.5);

    const okBg = this.add.graphics();
    okBg.fillStyle(0xf2ece0, 1);
    okBg.fillRoundedRect(-70, 58, 140, 44, 14);
    okBg.lineStyle(2, 0xdfd3bf, 1);
    okBg.strokeRoundedRect(-70, 58, 140, 44, 14);

    const okText = this.add.text(0, 80, 'OK', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: '600',
      fontSize: '24px',
      color: '#5f4d3f',
    }).setOrigin(0.5, 0.5);

    this.tutorialOkHit = this.add.rectangle(0, 80, 140, 44, 0xffffff, 0.001)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    this.tutorialOkHit.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => {
      event.stopPropagation();
      this.triggerHaptic('light');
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
    this.emitGameStateChangeEvent();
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

    this.scoreContainer.setX(this.getHudCenterX());
    this.tweens.add({
      targets: this.scoreContainer,
      y: this.getScoreHudY(),
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 180,
    });

    this.showTutorialPopup('Tap anywhere to spawn a pancake.');
  }

  private startGame(): void {
    if (this.gameState !== 'menu') return;
    this.gameState = 'game';
    this.emitGameStateChangeEvent();
    this.tutorialStep = 'none';
    this.pan = new Pan(this);
    this.stopMenuPancakeRain();
    this.inputManager.setEnabled(true);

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

    this.scoreContainer.setX(this.getHudCenterX());
    // Score UI enters
    this.tweens.add({
      targets: this.scoreContainer,
      y: this.getScoreHudY(),
      alpha: 1,
      duration: 600,
      ease: 'Back.Out',
      delay: 180,
    });
  }

  private createSettingsUI(): void {
    const view = this.scale.getViewPort();
    this.settingsBackdrop = this.add
      .rectangle(0, 0, view.width, view.height, 0x2d241e, 0.46)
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

    const panelGlow = this.add.graphics();
    panelGlow.fillStyle(0xe9c46a, 0.12);
    panelGlow.fillRoundedRect(
      -modalWidth / 2 - 16,
      -modalHeight / 2 - 16,
      modalWidth + 32,
      modalHeight + 32,
      40
    );

    const panelShadow = this.add.graphics();
    panelShadow.fillStyle(0xcdb496, 0.55);
    panelShadow.fillRoundedRect(-modalWidth / 2, -modalHeight / 2 + 10, modalWidth, modalHeight, 30);

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0xfaf9f6, 1);
    panelBg.fillRoundedRect(-modalWidth / 2, -modalHeight / 2, modalWidth, modalHeight, 30);
    panelBg.lineStyle(4, 0xd4a46f, 1);
    panelBg.strokeRoundedRect(-modalWidth / 2, -modalHeight / 2, modalWidth, modalHeight, 30);

    const panelInner = this.add.graphics();
    panelInner.fillStyle(0xf5f1e3, 1);
    panelInner.fillRoundedRect(-modalWidth / 2 + 10, -modalHeight / 2 + 10, modalWidth - 20, modalHeight - 20, 24);

    const titlePillShadow = this.add.graphics();
    titlePillShadow.fillStyle(0xc26e3a, 1);
    titlePillShadow.fillRoundedRect(-98, -modalHeight / 2 + 30, 196, 50, 22);

    const titlePill = this.add.graphics();
    titlePill.fillStyle(0xe68d56, 1);
    titlePill.fillRoundedRect(-98, -modalHeight / 2 + 24, 196, 50, 22);

    const panelHitArea = this.add.rectangle(0, 0, modalWidth, modalHeight, 0xffffff, 0.001).setInteractive();
    panelHitArea.on('pointerdown', (_p: any, _x: any, _y: any, event: any) => event.stopPropagation());

    const title = this.add.text(0, -modalHeight / 2 + 49, 'SETTINGS', {
      fontFamily: UI_FONT_FAMILY,
      fontSize: '28px',
      color: '#fffaf1',
      fontStyle: '700',
    }).setOrigin(0.5, 0.5);

    const subtitle = this.add.text(0, -modalHeight / 2 + 98, 'Cozy controls for your kitchen', {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: UI_FONT_STYLE,
      fontSize: '18px',
      color: '#7a6a5d',
    }).setOrigin(0.5, 0.5);

    this.settingsPanel = this.add.container(0, 0, [
      panelGlow,
      panelShadow,
      panelBg,
      panelInner,
      titlePillShadow,
      titlePill,
      panelHitArea,
      title,
      subtitle,
    ]);
    this.settingsPanel.setDepth(SETTINGS_UI_DEPTH + 1);
    this.settingsPanel.setVisible(false);

    this.createSettingRow('Music', 'music', -26);
    this.createSettingRow('FX', 'fx', 34);
    this.createSettingRow('Haptics', 'haptics', 94);

    this.layoutSettingsUI();
    this.refreshSettingsUI();
  }

  private createSettingRow(label: string, key: keyof SettingsState, y: number): void {
    const modalWidth = SETTINGS_MODAL_WIDTH;
    const rowLeft = -modalWidth / 2 + 24;
    const rowWidth = modalWidth - 48;
    const rowHeight = 56;
    const toggleWidth = 92;
    const toggleHeight = 42;
    const toggleX = rowLeft + rowWidth - toggleWidth - 12;

    const rowShadow = this.add.graphics();
    rowShadow.fillStyle(0xdbcfb0, 1);
    rowShadow.fillRoundedRect(rowLeft, y - rowHeight / 2 + 4, rowWidth, rowHeight, 20);

    const rowBg = this.add.graphics();
    rowBg.fillStyle(0xfdfcf0, 1);
    rowBg.fillRoundedRect(rowLeft, y - rowHeight / 2, rowWidth, rowHeight, 20);
    rowBg.lineStyle(2, 0xe7dcc4, 1);
    rowBg.strokeRoundedRect(rowLeft, y - rowHeight / 2, rowWidth, rowHeight, 20);

    const labelText = this.add.text(rowLeft + 16, y, label, {
      fontFamily: UI_FONT_FAMILY,
      fontStyle: '600',
      fontSize: '25px',
      color: '#5c4033',
    }).setOrigin(0, 0.5);

    const toggleBg = this.add.graphics();
    const toggleHandle = this.add.graphics();
    toggleHandle.y = y;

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

    this.settingsPanel.add([rowShadow, rowBg, labelText, toggleBg, toggleHandle, toggleHit]);
    this.settingRows.push({ key, toggleBg, toggleHandle, baseY: y });
  }

  private openSettingsModal(): void {
    if (this.isSettingsOpen) return;
    this.isSettingsOpen = true;
    this.emitSettingsVisibilityEvent();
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
        this.emitSettingsVisibilityEvent();
      }
    });
  }

  private refreshSettingsUI(animate: boolean = false): void {
    const modalWidth = SETTINGS_MODAL_WIDTH;
    const rowLeft = -modalWidth / 2 + 24;
    const rowWidth = modalWidth - 48;
    const toggleWidth = 92;
    const toggleHeight = 42;
    const toggleX = rowLeft + rowWidth - toggleWidth - 12;
    const pillRadius = 21;

    for (const row of this.settingRows) {
      const enabled = this.settings[row.key];
      const targetHandleX = enabled ? toggleX + toggleWidth - 20 : toggleX + 20;
      
      row.toggleBg.clear();
      row.toggleBg.fillStyle(enabled ? 0xc26e3a : 0xd5c8af, 1);
      row.toggleBg.fillRoundedRect(
        toggleX,
        row.baseY - toggleHeight / 2 + 3,
        toggleWidth,
        toggleHeight,
        pillRadius
      );
      row.toggleBg.fillStyle(enabled ? 0xe68d56 : 0xf2ead3, 1);
      row.toggleBg.fillRoundedRect(toggleX, row.baseY - toggleHeight / 2, toggleWidth, toggleHeight, pillRadius);
      row.toggleBg.lineStyle(2, enabled ? 0xbf6b38 : 0xcab698, 1);
      row.toggleBg.strokeRoundedRect(toggleX, row.baseY - toggleHeight / 2, toggleWidth, toggleHeight, pillRadius);

      row.toggleHandle.clear();
      row.toggleHandle.fillStyle(enabled ? 0xfff7ea : 0xfffcf5, 1);
      row.toggleHandle.fillCircle(0, 0, 16);
      row.toggleHandle.lineStyle(2, enabled ? 0xd39061 : 0xd7ccb9, 1);
      row.toggleHandle.strokeCircle(0, 0, 16);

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
    this.layoutScoreHud();
    this.layoutSettingsUI();
    this.layoutTutorialUI();
  }

  private layoutSettingsUI(): void {
    const view = this.scale.getViewPort();
    const viewX = view.x;
    const viewY = view.y;
    const viewWidth = view.width;
    const viewHeight = view.height;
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
