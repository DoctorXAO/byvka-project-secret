import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { ApartmentScene } from './scenes/ApartmentScene';
import { CupsScene } from './scenes/CupsScene';
import { UIScene } from './scenes/UIScene';

export const GAME_W = 640;
export const GAME_H = 480;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#14101a',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, ApartmentScene, CupsScene, UIScene],
});

// Для налагодження з консолі браузера.
if (import.meta.env.DEV) Object.assign(window, { game });
