import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { soundscape } from '../systems/audio';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const FONT = '"Courier New", Courier, monospace';

/** Титульний екран. Перший тап тут заодно розблоковує звук у мобільних браузерах. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const ui = this.scene.get('UI') as UIScene;
    ui.setQuestVisible(false);
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(0x27345a).fadeIn(500);
    soundscape(this, 'calm');

    this.add.rectangle(0, height - 80, width, 80, 0xeef3f8).setOrigin(0);
    this.add.particles(0, 0, TEX.pixel, {
      x: { min: 0, max: width },
      y: -4,
      speedY: { min: 40, max: 90 },
      speedX: { min: -20, max: 5 },
      scale: { min: 2, max: 4 },
      lifespan: 7000,
      frequency: 35,
      advance: 7000,
    });

    this.add.text(width / 2, 150, TEXTS.title, {
      fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color: '#ff9ccb', align: 'center', stroke: '#1b1424', strokeThickness: 8,
    }).setOrigin(0.5);
    const start = this.add.text(width / 2, 290, TEXTS.titleStart, {
      fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    this.input.once(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // Щоб цей самий тап не зарахувався першій репліці діалогу.
      ui.consumedDownTime = pointer.downTime;
      this.cameras.main
        .once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          ui.setQuestVisible(true);
          this.scene.start('Room');
        })
        .fadeOut(400);
    });
  }
}
