import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { returnToRoom } from '../systems/quests';
import { armSkip, type SkipHandle } from '../systems/skip';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const W = 640;
const FONT = '"Courier New", Courier, monospace';

const CUP_COLORS = [0x4aa3ff, 0x5fd06a, 0xffd23f, 0xff8a3d];
const PINK = 0xff6fb5;
/** Скільки мс полиця лишається відчиненою в кожному раунді. */
const OPEN_MS = [1500, 1300, 1100, 950];

const CAB_W = 150;
const CAB_H = 130;
const GAP = 20;
const GRID_X = (W - (CAB_W * 3 + GAP * 2)) / 2;
const GRID_Y = 70;
const FINAL_CABINET = 1;
const DOOR_OPEN_SCALE = 0.1;

interface Cabinet {
  x: number;
  y: number;
  door: Phaser.GameObjects.Container;
  cup: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Rectangle;
}

/** Міні-гра на реакцію: вид прямо на кухонні полиці. */
export class CupsScene extends Phaser.Scene {
  private ui!: UIScene;
  private cabinets: Cabinet[] = [];
  private hud!: Phaser.GameObjects.Text;
  private caught = 0;
  /** Індекс відчиненої полиці, з якої зараз можна схопити чашку; -1 — жодної. */
  private active = -1;
  private last = -1;
  private final = false;
  private closeTimer?: Phaser.Time.TimerEvent;
  private barTween?: Phaser.Tweens.Tween;
  private skip?: SkipHandle;

  constructor() {
    super('Cups');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'tense');
    this.cabinets = [];
    this.caught = 0;
    this.active = -1;
    this.last = -1;
    this.final = false;

    this.drawKitchen();
    for (let i = 0; i < 6; i++) this.cabinets.push(this.makeCabinet(i));

    this.hud = this.add
      .text(12, 12, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#4a3b47' });
    this.updateHud();

    this.ui.showDialog(TEXTS.cupsIntro(), () => {
      this.skip = armSkip(this, this.ui, () => this.skipToWin());
      this.time.delayedCall(500, () => this.openRound());
    });
  }

  private drawKitchen() {
    const g = this.add.graphics();
    g.fillStyle(0xf3e6d3).fillRect(0, 0, W, 480);
    // Фартух із плитки
    for (let y = 360; y < 400; y += 20) {
      for (let x = 0; x < W; x += 20) {
        g.fillStyle(((x + y) / 20) % 2 ? 0xe9e4da : 0xcfd8dc).fillRect(x, y, 20, 20);
      }
    }
    // Стільниця
    g.fillStyle(0xbfc3c7).fillRect(0, 400, W, 14);
    g.fillStyle(0xb5835a).fillRect(0, 414, W, 66);
    g.fillStyle(0x8a5f3c).fillRect(0, 414, W, 3);
  }

  private makeCabinet(i: number): Cabinet {
    const x = GRID_X + (i % 3) * (CAB_W + GAP);
    const y = GRID_Y + Math.floor(i / 3) * (CAB_H + GAP);

    this.add.rectangle(x, y, CAB_W, CAB_H, 0x3b2a1e).setOrigin(0).setStrokeStyle(4, 0x8a5f3c);
    this.add.rectangle(x + 4, y + CAB_H - 26, CAB_W - 8, 6, 0x6b4a30).setOrigin(0);
    const cup = this.add.image(x + CAB_W / 2, y + CAB_H - 26, TEX.cup).setOrigin(0.5, 1).setVisible(false);

    // Дверцята «відчиняються» стисканням до лівого краю.
    const door = this.add.container(x, y, [
      this.add.rectangle(0, 0, CAB_W, CAB_H, 0xb5835a).setOrigin(0).setStrokeStyle(4, 0x8a5f3c),
      this.add.rectangle(14, 14, CAB_W - 28, CAB_H - 28, 0xc4946a).setOrigin(0).setStrokeStyle(2, 0x8a5f3c),
      this.add.circle(CAB_W - 20, CAB_H / 2, 6, 0xf0e0c0),
    ]);

    const bar = this.add.rectangle(x, y + CAB_H + 5, CAB_W, 6, 0xff5d5d).setOrigin(0).setVisible(false);

    this.add.zone(x, y, CAB_W, CAB_H).setOrigin(0).setInteractive()
      .on(Phaser.Input.Events.POINTER_DOWN, () => this.onTap(i));

    return { x, y, door, cup, bar };
  }

  private openRound() {
    let i: number;
    do i = Phaser.Math.Between(0, this.cabinets.length - 1); while (i === this.last);
    this.last = i;
    sfx(this, 'doorOpen');

    const cab = this.cabinets[i];
    const ms = OPEN_MS[this.caught];
    cab.cup.setTint(CUP_COLORS[this.caught]).setScale(4).setVisible(true);
    this.tweens.add({
      targets: cab.door,
      scaleX: DOOR_OPEN_SCALE,
      duration: 160,
      onComplete: () => {
        this.active = i;
        cab.bar.setVisible(true).setScale(1, 1);
        this.barTween = this.tweens.add({ targets: cab.bar, scaleX: 0, duration: ms });
        this.closeTimer = this.time.delayedCall(ms, () => this.miss());
      },
    });
  }

  private onTap(i: number) {
    if (this.ui.dialogOpen || this.active !== i) return;
    const cab = this.cabinets[i];
    this.active = -1;
    this.closeTimer?.remove();
    this.barTween?.stop();
    cab.bar.setVisible(false);
    cab.cup.setVisible(false);
    sfx(this, this.final ? 'win' : 'catch');

    if (this.final) {
      this.win(cab);
      return;
    }

    // Чашка летить на стільницю.
    const flying = this.add.image(cab.cup.x, cab.cup.y, TEX.cup).setOrigin(0.5, 1).setScale(4).setTint(CUP_COLORS[this.caught]);
    this.tweens.add({ targets: flying, x: 200 + this.caught * 80, y: 404, scale: 3, duration: 300, ease: 'Quad.easeIn' });
    this.closeDoor(cab);

    this.caught++;
    this.updateHud();
    if (this.caught < CUP_COLORS.length) this.time.delayedCall(600, () => this.openRound());
    else this.time.delayedCall(700, () => this.ui.showDialog(TEXTS.cupsFinal(), () => this.openFinal()));
  }

  private miss() {
    const cab = this.cabinets[this.active];
    this.active = -1;
    cab.bar.setVisible(false);
    this.closeDoor(cab, () => cab.cup.setVisible(false));
    this.cameras.main.shake(150, 0.006);
    sfx(this, 'fail');

    const msg = this.add
      .text(cab.x + CAB_W / 2, cab.y + CAB_H / 2, TEXTS.cupsMiss, {
        fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#b3261e', strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: msg, y: msg.y - 30, alpha: 0, duration: 800, onComplete: () => msg.destroy() });

    this.time.delayedCall(800, () => this.openRound());
  }

  private openFinal() {
    this.final = true;
    sfx(this, 'doorOpen');
    const cab = this.cabinets[FINAL_CABINET];
    cab.cup.setTint(PINK).setScale(6).setVisible(true);
    this.tweens.add({
      targets: cab.door,
      scaleX: DOOR_OPEN_SCALE,
      duration: 1200,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.active = FINAL_CABINET;
        this.tweens.add({ targets: cab.cup, scale: 6.6, duration: 350, yoyo: true, repeat: -1 });
      },
    });
  }

  /** Кнопка «Пропустити»: рожева чашка знаходиться одразу. */
  private skipToWin() {
    this.time.removeAllEvents();
    this.barTween?.stop();
    this.tweens.killTweensOf(this.cabinets.map((c) => c.door));
    this.active = -1;
    for (const c of this.cabinets) {
      c.bar.setVisible(false);
      c.cup.setVisible(false);
    }
    sfx(this, 'win');
    this.win(this.cabinets[FINAL_CABINET]);
  }

  private win(cab: Cabinet) {
    this.skip?.cancel();
    this.tweens.killTweensOf(cab.cup);
    const cup = this.add.image(cab.cup.x, cab.cup.y, TEX.cup).setOrigin(0.5, 1).setScale(6).setTint(PINK).setDepth(10);
    this.cameras.main.flash(250, 255, 200, 230);
    this.tweens.add({
      targets: cup,
      x: W / 2,
      y: 300,
      scale: 12,
      duration: 500,
      ease: 'Back.easeOut',
      onComplete: () => this.ui.showDialog(TEXTS.cupsWin(), () => this.finish()),
    });
  }

  private finish() {
    returnToRoom(this, 'makeCoffee');
  }

  private closeDoor(cab: Cabinet, onComplete?: () => void) {
    sfx(this, 'doorClose');
    this.tweens.add({ targets: cab.door, scaleX: 1, duration: 140, onComplete });
  }

  private updateHud() {
    this.hud.setText(`Чашки: ${this.caught}/${CUP_COLORS.length}`);
  }
}
