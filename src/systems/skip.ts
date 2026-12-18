import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import type { UIScene } from '../scenes/UIScene';
import { sfx } from './audio';

const FONT = '"Courier New", Courier, monospace';
/** Через скільки мс гри в міні-грі з'являється кнопка «Пропустити». */
export const SKIP_AFTER_MS = 10_000;

export interface SkipHandle {
  /** Прибирає відлік і кнопку — коли міні-гра закінчилась сама. */
  cancel(): void;
}

/**
 * Зводить кнопку «Пропустити»: вона з'являється через SKIP_AFTER_MS у правому нижньому куті
 * й викликає onSkip. Викликати після вступного діалогу, коли починається власне гра.
 */
export function armSkip(scene: Phaser.Scene, ui: UIScene, onSkip: () => void): SkipHandle {
  let button: Phaser.GameObjects.Text | undefined;

  const timer = scene.time.delayedCall(SKIP_AFTER_MS, () => {
    const btn = scene.add
      .text(628, 468, TEXTS.skip, {
        fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#000000bb',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(1, 1)
      .setDepth(5000)
      .setVisible(!ui.dialogOpen)
      .setInteractive({ useHandCursor: true });
    button = btn;

    // Поки відкритий діалог, кнопка схована: він займає низ екрана.
    const sync = () => btn.setVisible(!ui.dialogOpen);
    scene.events.on(Phaser.Scenes.Events.UPDATE, sync);
    btn.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, sync));

    btn.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // Цей тап не має рухати героїню чи крутити вентиль.
      ui.consumedDownTime = pointer.downTime;
      sfx(scene, 'click');
      button = undefined;
      btn.destroy();
      onSkip();
    });
  });

  return {
    cancel() {
      timer.remove();
      button?.destroy();
      button = undefined;
    },
  };
}
