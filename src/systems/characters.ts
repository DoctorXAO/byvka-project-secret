import type Phaser from 'phaser';
import { TEX } from '../scenes/BootScene';

/** Шари спрайта героїні з chars.png: тіло, штани, кофта, волосся. */
export const HERO_LAYERS = [1, 381, 15, 20];

/** Збирає персонажа з шарів chars.png; точка прив'язки — трохи нижче центру (біля ніг). */
export function makeCharacter(scene: Phaser.Scene, x: number, y: number, layers: number[]) {
  return scene.add.container(x, y, layers.map((f) => scene.add.image(0, -4, TEX.chars, f)));
}
