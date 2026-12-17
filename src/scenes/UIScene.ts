import Phaser from 'phaser';
import type { Line } from '../data/texts';
import { isMuted, sfx, toggleMute } from '../systems/audio';
import { QUEST_CHANGED, QUEST_TEXT, getQuest, type QuestId } from '../systems/quests';

const FONT = '"Courier New", Courier, monospace';
const W = 640;
const H = 480;

/** Інтерфейс поверх усіх сцен: список завдань і вікно діалогу. */
export class UIScene extends Phaser.Scene {
  private questPanel!: Phaser.GameObjects.Rectangle;
  private questTitle!: Phaser.GameObjects.Text;
  private questText!: Phaser.GameObjects.Text;
  private dialog!: Phaser.GameObjects.Container;
  private speakerText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private queue: Line[] = [];
  private onDone?: () => void;

  /** downTime тапу, який з'їв діалог, — ігрові сцени мають його ігнорувати. */
  consumedDownTime = -1;
  private muteDownTime = -1;

  constructor() {
    super('UI');
  }

  get dialogOpen(): boolean {
    return this.dialog.visible;
  }

  create() {
    // Праворуч угорі — щоб не закривати кухню ліворуч.
    const qx = W - 244;
    this.questPanel = this.add.rectangle(qx, 8, 236, 50, 0x000000, 0.6).setOrigin(0);
    this.questTitle = this.add.text(qx + 8, 13, 'ЗАВДАННЯ', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffd23f' });
    this.questText = this.add.text(qx + 8, 30, '', {
      fontFamily: FONT, fontSize: '14px', color: '#ffffff', wordWrap: { width: 220 },
    });
    this.registry.events.on(QUEST_CHANGED, (_parent: unknown, id: QuestId) => this.showQuest(id));
    this.showQuest(getQuest(this));

    const boxH = 116;
    const box = this.add.rectangle(0, 0, W - 24, boxH, 0x1b1424, 0.94).setOrigin(0).setStrokeStyle(2, 0xff9ccb);
    this.speakerText = this.add.text(14, 10, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ff9ccb' });
    this.bodyText = this.add.text(14, 34, '', {
      fontFamily: FONT, fontSize: '17px', color: '#ffffff', wordWrap: { width: W - 56 }, lineSpacing: 4,
    });
    const more = this.add.text(W - 44, boxH - 22, '▼', { fontFamily: FONT, fontSize: '14px', color: '#ff9ccb' });
    this.tweens.add({ targets: more, y: more.y + 4, duration: 400, yoyo: true, repeat: -1 });
    this.dialog = this.add.container(12, H - boxH - 12, [box, this.speakerText, this.bodyText, more]).setVisible(false);

    // Кнопка звуку — ліворуч від панелі завдань
    const mute = this.add
      .text(qx - 34, 8, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#00000099', fixedWidth: 28, fixedHeight: 28, align: 'center', padding: { top: 4 } })
      .setInteractive({ useHandCursor: true });
    const showMute = (muted: boolean) => mute.setText(muted ? '×' : '♪').setAlpha(muted ? 0.6 : 1);
    showMute(isMuted());
    mute.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // Цей тап не має рухати героїню чи гортати діалог.
      this.consumedDownTime = pointer.downTime;
      this.muteDownTime = pointer.downTime;
      showMute(toggleMute(this));
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (!this.dialogOpen || pointer.downTime === this.muteDownTime) return;
      this.consumedDownTime = pointer.downTime;
      this.advance();
    });
  }

  /** Ховає панель завдань (наприклад, у фінальній кат-сцені). */
  setQuestVisible(visible: boolean) {
    for (const o of [this.questPanel, this.questTitle, this.questText]) o.setVisible(visible);
  }

  /** Показує репліки по черзі; тап — наступна. onDone викликається після останньої. */
  showDialog(lines: Line[], onDone?: () => void) {
    this.queue = [...lines];
    this.onDone = onDone;
    this.advance();
  }

  private advance() {
    const line = this.queue.shift();
    if (line) {
      this.speakerText.setText(line.speaker ?? '');
      this.bodyText.setText(line.text).setY(line.speaker ? 34 : 16);
      if (this.dialog.visible) sfx(this, 'click');
      this.dialog.setVisible(true);
      return;
    }
    this.dialog.setVisible(false);
    const done = this.onDone;
    this.onDone = undefined;
    done?.();
  }

  private showQuest(id: QuestId) {
    this.questText.setText(QUEST_TEXT[id]);
    this.questPanel.height = this.questText.height + 30;
  }
}
