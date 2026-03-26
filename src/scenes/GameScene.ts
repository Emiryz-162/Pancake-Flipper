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
  SETTINGS_BUTTON_SIZE,
  SETTINGS_MODAL_WIDTH,
  SETTINGS_MODAL_HEIGHT,
  SETTINGS_UI_DEPTH,
} from '../utils/constants';

type SettingsState = {
  music: boolean;
  fx: boolean;
  haptics: boolean;
};

type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'error';

type SettingRowUI = {
  key: keyof SettingsState;
  toggleBackground: Phaser.GameObjects.Rectangle;
  toggleText: Phaser.GameObjects.Text;
};

export class GameScene extends Phaser.Scene {
  private static readonly SETTINGS_STORAGE_KEY = 'pancake.settings.v1';

  private readonly isMobile = window.matchMedia('(pointer: coarse)').matches;

  private inputManager!: InputManager;
  private pan!: Pan;
  private pancake?: Pancake;

  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private score = 0;
  private bestScore = 0;
  private previousPancakeAngle?: number;
  private flipProgress = 0;

  private settings: SettingsState = { music: true, fx: true, haptics: true };
  private settingsButton!: Phaser.GameObjects.Text;
  private settingsBackdrop!: Phaser.GameObjects.Rectangle;
  private settingsPanel!: Phaser.GameObjects.Container;
  private settingRows: SettingRowUI[] = [];
  private isSettingsOpen = false;

  private backgroundMusic?: Phaser.Sound.BaseSound;

  // -- Menu state --
  private gameState: 'menu' | 'game' = 'menu';
  private menuOverlay?: Phaser.GameObjects.Rectangle;
  private menuContainer?: Phaser.GameObjects.Container;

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
    this.pan = new Pan(this);
    this.createScoreUI();
    this.createMenuUI();
    this.createSettingsUI();
    this.createMusic();

    this.input.on('pointerdown', this.handlePointerDown, this);
    this.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', this.handlePointerDown, this);
      this.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.handlePreUpdate, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);

      if (this.pancake) {
        this.pancake.destroy();
        this.pancake = undefined;
      }

      this.menuOverlay?.destroy();
      this.menuContainer?.destroy();

      this.scoreText.destroy();
      this.bestText.destroy();
      this.settingsButton.destroy();
      this.settingsBackdrop.destroy();
      this.settingsPanel.destroy();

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

    if (this.gameState !== 'game') {
      return;
    }

    if (this.isSettingsOpen) {
      return;
    }

    if (this.pancake) {
      return;
    }

    const panCenter = this.pan.getCenter();
    const spawnY = this.pan.getTopY() - PANCAKE_RESPAWN_OFFSET_Y;
    this.pancake = new Pancake(this, panCenter.x, spawnY);

    this.score = 0;
    this.refreshScoreUI();
    this.previousPancakeAngle = this.pancake.getOrientationAngle();
    this.flipProgress = 0;
  }

  private handlePreUpdate(): void {
    if (this.gameState !== 'game') {
      return;
    }

    this.inputManager.update();
    this.pan.update(this.inputManager.isHolding);

    if (!this.pancake) {
      return;
    }

    const guidePoint = this.pan.getGuidePoint();
    this.pancake.applySubtleGuide(guidePoint.x, guidePoint.y, this.pan.getTopY());
  }

  update(): void {
    if (!this.pancake) {
      return;
    }

    for (let i = 0; i < PANCAKE_PENETRATION_PASSES; i++) {
      this.pancake.resolvePenetrationAgainst(this.pan.body);
    }

    this.updateFlipScore();
    this.pancake.update();

    if (this.pancake.isOutOfBounds(GAME_WIDTH, GAME_HEIGHT, PANCAKE_DESPAWN_MARGIN)) {
      this.pancake.destroy();
      this.pancake = undefined;
      this.previousPancakeAngle = undefined;
      this.flipProgress = 0;
    }
  }

  private createScoreUI(): void {
    this.scoreText = this.add.text(SCORE_TEXT_X, SCORE_TEXT_Y, 'Score: 0', {
      fontFamily: 'Arial',
      fontSize: '38px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 5,
    });
    this.scoreText.setOrigin(0.5, 0.5).setDepth(1000).setAlpha(0).setY(-80);

    this.bestText = this.add.text(SCORE_TEXT_X, SCORE_TEXT_Y + 42, 'Best: 0', {
      fontFamily: 'Arial',
      fontSize: '28px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
    });
    this.bestText.setOrigin(0.5, 0.5).setDepth(1000).setAlpha(0).setY(-38);

    this.refreshScoreUI();
  }

  private refreshScoreUI(): void {
    this.scoreText.setText(`Score: ${this.score}`);
    this.bestText.setText(`Best: ${this.bestScore}`);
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
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    this.refreshScoreUI();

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
      fontFamily: 'Arial',
      fontSize: `${POINT_POPUP_FONT_SIZE}px`,
      color: '#ffe066',
      stroke: '#7a4d00',
      strokeThickness: 5,
    });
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

    // Title text with juice
    const titleText = this.add.text(0, -120, 'PANCAKE', {
      fontFamily: 'Arial Black, Impact, sans-serif',
      fontSize: '84px',
      color: '#ffcd00',
      stroke: '#cf5e00',
      strokeThickness: 12,
    }).setOrigin(0.5);
    
    // Title shadow
    titleText.setShadow(0, 8, '#703300', 0, false, true);

    // Floating title animation
    this.tweens.add({
      targets: titleText,
      y: -135,
      duration: 1500,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });

    // Play Button Group inside container
    const playBtnContainer = this.add.container(0, 50);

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
      fontFamily: 'Arial Black, sans-serif',
      fontSize: '36px',
      color: '#ffffff',
      stroke: '#c25100',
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

    this.menuContainer.add([titleText, playBtnContainer]);
  }

  private startGame(): void {
    if (this.gameState !== 'menu') return;
    this.gameState = 'game';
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

    // Score UI enters
    this.tweens.add({
      targets: this.scoreText,
      y: SCORE_TEXT_Y,
      alpha: 1,
      duration: 500,
      ease: 'Back.Out',
      delay: 180,
    });
    this.tweens.add({
      targets: this.bestText,
      y: SCORE_TEXT_Y + 42,
      alpha: 1,
      duration: 500,
      ease: 'Back.Out',
      delay: 260,
    });
  }

  private createSettingsUI(): void {
    this.settingsBackdrop = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x000000, 0.45)
      .setOrigin(0, 0)
      .setDepth(SETTINGS_UI_DEPTH)
      .setVisible(false)
      .setInteractive();
    this.settingsBackdrop.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        this.closeSettingsModal();
      }
    );

    const panelBg = this.add
      .rectangle(0, 0, SETTINGS_MODAL_WIDTH, SETTINGS_MODAL_HEIGHT, 0x1b2330, 0.97)
      .setStrokeStyle(2, 0xffffff, 0.25)
      .setInteractive();
    panelBg.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
      }
    );

    const title = this.add.text(0, -86, 'SETTINGS', {
      fontFamily: 'Arial',
      fontSize: '28px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
    });
    title.setOrigin(0.5, 0.5);

    this.settingsPanel = this.add.container(this.scale.width / 2, this.scale.height / 2, [panelBg, title]);
    this.settingsPanel.setDepth(SETTINGS_UI_DEPTH + 1);
    this.settingsPanel.setVisible(false);

    this.createSettingRow('Music', 'music', -30);
    this.createSettingRow('FX', 'fx', 20);
    this.createSettingRow('Haptics', 'haptics', 70);

    this.settingsButton = this.add.text(0, 0, '\u2699', {
      fontFamily: 'Arial',
      fontSize: '34px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 4,
      backgroundColor: '#2a3140',
      padding: { left: 8, right: 8, top: 4, bottom: 4 },
    });
    this.settingsButton.setOrigin(0.5, 0.5);
    this.settingsButton.setDepth(SETTINGS_UI_DEPTH + 2);
    this.settingsButton.setInteractive({ useHandCursor: true });
    this.settingsButton.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        if (this.isSettingsOpen) {
          this.closeSettingsModal();
        } else {
          this.openSettingsModal();
        }
      }
    );

    this.layoutSettingsUI();
    this.refreshSettingsUI();
  }

  private createSettingRow(label: string, key: keyof SettingsState, y: number): void {
    const labelText = this.add.text(-120, y, label, {
      fontFamily: 'Arial',
      fontSize: '26px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    });
    labelText.setOrigin(0, 0.5);

    const toggleBackground = this.add
      .rectangle(110, y, 118, 38, 0x2f7a33, 1)
      .setStrokeStyle(2, 0xffffff, 0.35)
      .setInteractive({ useHandCursor: true });
    const toggleText = this.add.text(110, y, 'ON', {
      fontFamily: 'Arial',
      fontSize: '22px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    });
    toggleText.setOrigin(0.5, 0.5);
    toggleText.setInteractive({ useHandCursor: true });

    const toggle = (event: Phaser.Types.Input.EventData): void => {
      event.stopPropagation();
      this.settings[key] = !this.settings[key];
      this.saveSettings();
      this.refreshSettingsUI();
      if (key === 'music') {
        this.applyMusicSetting();
      }
    };

    toggleBackground.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => toggle(event)
    );
    toggleText.on(
      'pointerdown',
      (
        _p: Phaser.Input.Pointer,
        _x: number,
        _y: number,
        event: Phaser.Types.Input.EventData
      ) => toggle(event)
    );

    this.settingsPanel.add([labelText, toggleBackground, toggleText]);
    this.settingRows.push({ key, toggleBackground, toggleText });
  }

  private openSettingsModal(): void {
    this.isSettingsOpen = true;
    this.settingsBackdrop.setVisible(true);
    this.settingsPanel.setVisible(true);
    this.inputManager.setEnabled(false);
  }

  private closeSettingsModal(): void {
    this.isSettingsOpen = false;
    this.settingsBackdrop.setVisible(false);
    this.settingsPanel.setVisible(false);
    this.inputManager.setEnabled(true);
  }

  private refreshSettingsUI(): void {
    for (const row of this.settingRows) {
      const enabled = this.settings[row.key];
      row.toggleText.setText(enabled ? 'ON' : 'OFF');
      row.toggleBackground.setFillStyle(enabled ? 0x2f7a33 : 0x7a2f2f, 1);
    }
  }

  private handleResize(): void {
    this.layoutSettingsUI();
  }

  private layoutSettingsUI(): void {
    const view = this.scale.getViewPort();
    const safeTop = this.isMobile ? SETTINGS_SAFE_TOP_MOBILE : SETTINGS_SAFE_TOP_DESKTOP;
    const viewX = view.x;
    const viewY = view.y;
    const viewWidth = view.width;
    const viewHeight = view.height;

    this.settingsButton.setPosition(
      viewX + viewWidth - SETTINGS_BUTTON_SIZE * 0.6,
      viewY + safeTop
    );
    this.settingsBackdrop.setPosition(viewX, viewY);
    this.settingsBackdrop.setSize(viewWidth, viewHeight);
    this.settingsBackdrop.setDisplaySize(viewWidth, viewHeight);
    this.settingsPanel.setPosition(viewX + viewWidth / 2, viewY + viewHeight / 2);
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
