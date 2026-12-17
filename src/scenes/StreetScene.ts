import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { TEX } from './BootScene';

const FONT = '"Courier New", Courier, monospace';

/** Рівень 2 (поки заглушка): засніжена вулиця. */
export class StreetScene extends Phaser.Scene {
  constructor() {
    super('Street');
  }

  create() {
    this.scene.bringToTop('UI');
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor(0x2b3a55).fadeIn(600);

    this.add.rectangle(0, height - 90, width, 90, 0xeef3f8).setOrigin(0);
    this.add.particles(0, 0, TEX.pixel, {
      x: { min: 0, max: width },
      y: -4,
      speedY: { min: 50, max: 110 },
      speedX: { min: -25, max: 5 },
      scale: { min: 2, max: 4 },
      lifespan: 6000,
      frequency: 25,
      advance: 6000,
    });

    this.add.text(width / 2, 150, TEXTS.streetTitle, {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(width / 2, 230, TEXTS.streetBody, {
      fontFamily: FONT, fontSize: '18px', color: '#dfe8f5', align: 'center',
    }).setOrigin(0.5);
  }
}
