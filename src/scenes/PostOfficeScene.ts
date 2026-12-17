import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { soundscape } from '../systems/audio';
import { HERO_LAYERS, WORKER_LAYERS, makeCharacter } from '../systems/characters';
import { getQuest, setQuest } from '../systems/quests';
import { Walker } from '../systems/walker';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const W = 640;
const H = 480;
const SPRITE_SCALE = 3;
const HERO_SPEED = 170;

const COUNTER_Y = 210;
const FLOOR = { left: 30, right: W - 30, top: COUNTER_Y + 58, bottom: 450 };
const WORKER = { x: 320, y: COUNTER_Y - 4 };
const COUNTER_STAND = { x: 320, y: FLOOR.top };

/** Частина 3: усередині Deutsche Post Filiale 566. */
export class PostOfficeScene extends Phaser.Scene {
  private ui!: UIScene;
  private walker!: Walker;
  private glow!: Phaser.GameObjects.Rectangle;
  private busy = false;

  constructor() {
    super('PostOffice');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'calm');
    this.busy = false;
    this.cameras.main.fadeIn(400);

    this.drawInterior();
    makeCharacter(this, WORKER.x, WORKER.y, WORKER_LAYERS).setScale(SPRITE_SCALE).setDepth(1);
    const hero = makeCharacter(this, W / 2, 430, HERO_LAYERS).setScale(SPRITE_SCALE).setDepth(430);
    this.walker = new Walker(hero, HERO_SPEED, SPRITE_SCALE, FLOOR);

    this.glow = this.add
      .rectangle(WORKER.x - 34, WORKER.y - 46, 68, 64, 0xff9ccb, 0.2)
      .setOrigin(0)
      .setStrokeStyle(3, 0xff9ccb)
      .setDepth(1900);
    this.tweens.add({ targets: this.glow, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.onWake, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, this.onWake, this));

    if (getQuest(this) === 'openParcel') {
      this.thirdParcel();
    } else if (getQuest(this) !== 'getParcels') {
      this.ui.showDialog(TEXTS.workerIntro(), () => setQuest(this, 'getParcels'));
    }
  }

  update(_time: number, delta: number) {
    this.walker.update(delta);
  }

  private onTap(pointer: Phaser.Input.Pointer) {
    if (this.busy || this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;

    const onWorker = Phaser.Math.Distance.Between(pointer.x, pointer.y, WORKER.x, WORKER.y) < 70;
    if (onWorker) this.walker.walkTo(COUNTER_STAND.x, COUNTER_STAND.y, () => this.startScanner());
    else this.walker.walkTo(pointer.x, pointer.y);
  }

  private startScanner() {
    this.scene.sleep();
    this.scene.run('Scanner');
    this.scene.bringToTop('UI');
  }

  /** Повернення зі сканера: він уже виставив завдання openParcel. */
  private onWake() {
    this.cameras.main.fadeIn(220);
    if (getQuest(this) === 'openParcel') this.thirdParcel();
  }

  private thirdParcel() {
    this.busy = true;
    this.glow.setVisible(false);
    const parcel = this.add.image(WORKER.x + 70, COUNTER_Y + 6, TEX.parcel).setScale(4).setDepth(300).setAlpha(0);
    this.time.delayedCall(400, () => this.ui.showDialog(TEXTS.thirdParcel(), () => {
      this.tweens.add({ targets: parcel, alpha: 1, duration: 300 });
      this.time.delayedCall(900, () => {
        this.cameras.main
          .once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Finale'))
          .fadeOut(500);
      });
    }));
  }

  private drawInterior() {
    const g = this.add.graphics();
    // Стіна й підлога
    g.fillStyle(0xfff3c4).fillRect(0, 0, W, COUNTER_Y);
    for (let y = COUNTER_Y; y < H; y += 48) {
      for (let x = 0; x < W; x += 48) {
        g.fillStyle(((x + y) / 48) % 2 ? 0xe9e4da : 0xd9d4ca).fillRect(x, y, 48, 48);
      }
    }
    // Жовта смуга з логотипом
    g.fillStyle(0xffcc00).fillRect(0, 0, W, 26);
    // Стелажі з посилками за стійкою
    for (const sx of [40, 430]) {
      g.fillStyle(0x8a5f3c).fillRect(sx, 50, 170, 130);
      g.fillStyle(0x6b4a30).fillRect(sx + 6, 56, 158, 54).fillRect(sx + 6, 118, 158, 56);
      g.fillStyle(0xb5835a);
      for (let i = 0; i < 4; i++) {
        g.fillRect(sx + 12 + i * 38, 74 + (i % 2) * 8, 30, 36 - (i % 2) * 8);
        g.fillRect(sx + 12 + i * 38, 144 - (i % 2) * 6, 30, 30 + (i % 2) * 6);
      }
      g.fillStyle(0xe6d2a8);
      for (let i = 0; i < 4; i++) g.fillRect(sx + 25 + i * 38, 82, 4, 28).fillRect(sx + 25 + i * 38, 144, 4, 30);
    }
    // Стійка поверх ніг працівниці
    const counter = this.add.graphics().setDepth(200);
    counter.fillStyle(0xffcc00).fillRect(60, COUNTER_Y, W - 120, 14);
    counter.fillStyle(0xb5835a).fillRect(60, COUNTER_Y + 14, W - 120, 36);
    counter.fillStyle(0x8a5f3c).fillRect(60, COUNTER_Y + 46, W - 120, 4);
    // Комп'ютер на стійці
    counter.fillStyle(0x3a3f47).fillRect(210, COUNTER_Y - 34, 46, 34).fillRect(226, COUNTER_Y, 14, 4);
    counter.fillStyle(0x9fc4e0).fillRect(214, COUNTER_Y - 30, 38, 24);
  }
}
