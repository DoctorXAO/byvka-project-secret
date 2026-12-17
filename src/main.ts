import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { RoomScene } from './scenes/RoomScene';
import { CupsScene } from './scenes/CupsScene';
import { FaucetScene } from './scenes/FaucetScene';
import { ParkScene } from './scenes/ParkScene';
import { PostDoorScene } from './scenes/PostDoorScene';
import { TicTacToeScene } from './scenes/TicTacToeScene';
import { PostOfficeScene } from './scenes/PostOfficeScene';
import { ScannerScene } from './scenes/ScannerScene';
import { FinaleScene } from './scenes/FinaleScene';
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
  scene: [BootScene, TitleScene, RoomScene, CupsScene, FaucetScene, ParkScene, PostDoorScene, TicTacToeScene, PostOfficeScene, ScannerScene, FinaleScene, UIScene],
});

// Для налагодження з консолі браузера.
if (import.meta.env.DEV) Object.assign(window, { game });
