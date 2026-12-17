import type Phaser from 'phaser';
import type { Layer } from '../data/characters';
import { TEX } from '../scenes/BootScene';

export * from '../data/characters';

/** Збирає персонажа з шарів chars.png; точка прив'язки — трохи нижче центру (біля ніг). */
export function makeCharacter(scene: Phaser.Scene, x: number, y: number, layers: Layer[]) {
  return scene.add.container(x, y, layers.map((l) => {
    const image = scene.add.image(0, -4, TEX.chars, typeof l === 'number' ? l : l.frame);
    return typeof l === 'number' ? image : image.setTint(l.tint);
  }));
}
