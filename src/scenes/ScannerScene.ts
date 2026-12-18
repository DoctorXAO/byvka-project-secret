import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { WORKER_LAYERS, makeCharacter } from '../systems/characters';
import { armSkip, type SkipHandle } from '../systems/skip';
import type { UIScene } from './UIScene';
import { setQuest } from '../systems/quests';

const FONT = '"Courier New", Courier, monospace';
const W = 640;

/** Посилки по черзі: скільки сканів треба і наскільки швидко працівниця зсуває сканер. */
const PARCELS = [
  { scans: 3, speed: 1 },
  { scans: 2, speed: 1.5 },
];
/** Скільки мс тримати телефон на сканері. */
const HOLD_MS = 600;
/** Наскільки близько центр телефона має бути до центру сканера. */
const HIT_RADIUS = 42;
const DRIFT_SPEED = 55;
const JUMP_MS = { min: 900, max: 1500 };
/** Зона, в якій рухається сканер. */
const AREA = { left: 130, right: 510, top: 170, bottom: 340 };

/** Міні-гра на влучання: навести телефон зі штрихкодом на сканер, який постійно зсувають. */
export class ScannerScene extends Phaser.Scene {
  private ui!: UIScene;
  private scanner!: Phaser.GameObjects.Container;
  private phone!: Phaser.GameObjects.Container;
  private holdBar!: Phaser.GameObjects.Rectangle;
  private hud!: Phaser.GameObjects.Text;
  private velocity = new Phaser.Math.Vector2();
  private parcel = 0;
  private scans = 0;
  private held = 0;
  private jumpIn = 0;
  private jumping = false;
  private playing = false;
  private skip?: SkipHandle;

  constructor() {
    super('Scanner');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'calm');
    this.parcel = 0;
    this.scans = 0;
    this.held = 0;
    this.jumping = false;
    this.playing = false;
    this.cameras.main.fadeIn(220);

    this.drawCounter();
    makeCharacter(this, W / 2, 96, WORKER_LAYERS).setScale(8);

    // Сканер: корпус, червоне віконце та смужка прогресу під ним
    this.holdBar = this.add.rectangle(-40, 36, 80, 8, 0x5fd06a).setOrigin(0, 0.5).setScale(0, 1);
    this.scanner = this.add.container(W / 2, 250, [
      this.add.rectangle(0, 0, 96, 56, 0x3a3f47).setStrokeStyle(4, 0x1f2329),
      this.add.rectangle(0, 0, 76, 30, 0x5a1010),
      this.add.rectangle(0, 0, 76, 4, 0xff3b3b),
      this.add.rectangle(-40, 36, 80, 8, 0x1f2329, 0.5).setOrigin(0, 0.5),
      this.holdBar,
    ]);
    const beam = this.scanner.list[2] as Phaser.GameObjects.Rectangle;
    this.tweens.add({ targets: beam, y: { from: -11, to: 11 }, duration: 500, yoyo: true, repeat: -1 });

    // Телефон зі штрихкодом
    const screen: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(0, 0, 60, 104, 0x1f2329).setStrokeStyle(3, 0x000000),
      this.add.rectangle(0, 0, 50, 88, 0xffffff),
    ];
    [3, 1, 2, 1, 3, 2, 1, 2, 3, 1].reduce((x, w, i) => {
      if (i % 2 === 0) screen.push(this.add.rectangle(x, 0, w * 2, 44, 0x000000).setOrigin(0, 0.5));
      return x + w * 2;
    }, -19);
    this.phone = this.add.container(W / 2, 400, screen).setDepth(10).setAlpha(0.92);

    this.hud = this.add.text(12, 12, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#4a3b47' });
    this.updateHud();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.movePhone, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.movePhone, this);

    this.ui.showDialog(TEXTS.scannerIntro(), () => {
      this.skip = armSkip(this, this.ui, () => this.skipToWin());
      this.startParcel();
    });
  }

  update(_time: number, delta: number) {
    if (!this.playing) return;
    const { speed } = PARCELS[this.parcel];

    if (!this.jumping) {
      // Повільний дрейф із відбиванням від меж
      this.scanner.x += this.velocity.x * speed * (delta / 1000);
      this.scanner.y += this.velocity.y * speed * (delta / 1000);
      if (this.scanner.x < AREA.left || this.scanner.x > AREA.right) this.velocity.x *= -1;
      if (this.scanner.y < AREA.top || this.scanner.y > AREA.bottom) this.velocity.y *= -1;
      this.scanner.x = Phaser.Math.Clamp(this.scanner.x, AREA.left, AREA.right);
      this.scanner.y = Phaser.Math.Clamp(this.scanner.y, AREA.top, AREA.bottom);

      this.jumpIn -= delta * speed;
      if (this.jumpIn <= 0) this.jump();
    }

    const onTarget = Phaser.Math.Distance.Between(this.phone.x, this.phone.y, this.scanner.x, this.scanner.y) < HIT_RADIUS;
    this.held = Phaser.Math.Clamp(this.held + (onTarget ? delta : -delta * 1.5), 0, HOLD_MS);
    this.holdBar.setScale(this.held / HOLD_MS, 1);
    if (this.held >= HOLD_MS) this.scanned();
  }

  private movePhone(pointer: Phaser.Input.Pointer) {
    // Телефон слідує і за мишею без натискання, тому тап, що закрив діалог, тут не заважає.
    if (this.ui.dialogOpen) return;
    this.phone.setPosition(pointer.x, pointer.y);
  }

  private startParcel() {
    this.scans = 0;
    this.held = 0;
    this.updateHud();
    this.velocity.setToPolar(Phaser.Math.FloatBetween(0, Math.PI * 2), DRIFT_SPEED);
    this.jumpIn = Phaser.Math.Between(JUMP_MS.min, JUMP_MS.max);
    this.playing = true;
  }

  /** Працівниця різко зсуває сканер в інше місце. */
  private jump() {
    this.jumping = true;
    let x: number;
    let y: number;
    do {
      x = Phaser.Math.Between(AREA.left, AREA.right);
      y = Phaser.Math.Between(AREA.top, AREA.bottom);
    } while (Phaser.Math.Distance.Between(x, y, this.scanner.x, this.scanner.y) < 130);

    this.tweens.add({
      targets: this.scanner,
      x,
      y,
      duration: 220 / PARCELS[this.parcel].speed,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.jumping = false;
        this.jumpIn = Phaser.Math.Between(JUMP_MS.min, JUMP_MS.max);
        this.velocity.setToPolar(Phaser.Math.FloatBetween(0, Math.PI * 2), DRIFT_SPEED);
      },
    });
  }

  private scanned() {
    this.scans++;
    this.held = 0;
    this.holdBar.setScale(0, 1);
    this.updateHud();
    this.cameras.main.flash(120, 255, 80, 80);

    const last = this.scans >= PARCELS[this.parcel].scans;
    sfx(this, last ? 'ok' : 'fail');
    this.floatText(last ? TEXTS.scanOk : TEXTS.scanFail, last ? '#2e7d32' : '#b3261e');
    if (!last) {
      this.jump();
      return;
    }

    this.playing = false;
    if (this.parcel === PARCELS.length - 1) this.skip?.cancel();
    if (this.parcel < PARCELS.length - 1) {
      this.time.delayedCall(600, () => this.ui.showDialog(TEXTS.scannerSecond(), () => {
        this.parcel++;
        this.startParcel();
      }));
    } else {
      this.time.delayedCall(600, () => this.ui.showDialog(TEXTS.scannerDone(), () => this.finish()));
    }
  }

  /** Кнопка «Пропустити»: обидві посилки скануються одразу. */
  private skipToWin() {
    this.time.removeAllEvents();
    this.tweens.killTweensOf(this.scanner);
    this.playing = false;
    this.parcel = PARCELS.length - 1;
    this.scans = PARCELS[this.parcel].scans;
    this.held = 0;
    this.holdBar.setScale(0, 1);
    this.updateHud();
    sfx(this, 'ok');
    this.ui.showDialog(TEXTS.scannerDone(), () => this.finish());
  }

  private finish() {
    setQuest(this, 'openParcel');
    this.scene.stop();
    if (this.scene.isSleeping('PostOffice')) this.scene.wake('PostOffice');
    else this.scene.start('PostOffice');
  }

  private floatText(text: string, color: string) {
    const msg = this.add
      .text(this.scanner.x, this.scanner.y - 50, text, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: color, strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({ targets: msg, y: msg.y - 40, alpha: 0, duration: 1000, onComplete: () => msg.destroy() });
  }

  private updateHud() {
    this.hud.setText(TEXTS.scanHud(this.parcel + 1, this.scans, PARCELS[this.parcel].scans));
  }

  private drawCounter() {
    const g = this.add.graphics();
    g.fillStyle(0xfff3c4).fillRect(0, 0, W, 480);
    g.fillStyle(0xffcc00).fillRect(0, 0, W, 26);
    // Стільниця, над якою рухається сканер
    g.fillStyle(0xffcc00).fillRect(0, 130, W, 12);
    g.fillStyle(0xd9b88c).fillRect(0, 142, W, 338);
    g.fillStyle(0xcaa878);
    for (let y = 170; y < 480; y += 44) g.fillRect(0, y, W, 2);
  }
}
