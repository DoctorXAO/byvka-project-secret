import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { returnToRoom } from '../systems/quests';
import { armSkip, type SkipHandle } from '../systems/skip';
import type { UIScene } from './UIScene';

const W = 640;
const FONT = '"Courier New", Courier, monospace';

const ROUNDS = 3;
/** Вентиль крутиться в межах ±MAX_ANGLE градусів від вертикалі. */
const MAX_ANGLE = 150;
/** Наскільки близько до цілі (у градусах) вода вважається ідеальною. */
const IDEAL = 7;
/** Скільки мс треба втримати ідеальне положення. */
const HOLD_MS = 1400;
/** Амплітуда «плавання» ідеальної точки в кожному раунді, градуси. */
const DRIFT = [0, 8, 14];
/** На такій відстані від цілі вода вже максимально холодна/гаряча. */
const FULL_SCALE = 55;

const VALVE = { x: 470, y: 250, r: 62 };
const STREAM = { x: 250, top: 196, bottom: 330, w: 16 };

const COLD = Phaser.Display.Color.ValueToColor(0x3d7bff);
const NICE = Phaser.Display.Color.ValueToColor(0x8fe3cf);
const HOT = Phaser.Display.Color.ValueToColor(0xff4a3d);

/** Міні-гра на точність: вид прямо на раковину, треба тричі знайти ідеальне положення вентиля. */
export class FaucetScene extends Phaser.Scene {
  private ui!: UIScene;
  private valve!: Phaser.GameObjects.Container;
  private stream!: Phaser.GameObjects.Rectangle;
  private status!: Phaser.GameObjects.Text;
  private hud!: Phaser.GameObjects.Text;
  private holdBar!: Phaser.GameObjects.Rectangle;
  private angle = 0;
  private target = 0;
  private held = 0;
  private found = 0;
  private playing = false;
  private skip?: SkipHandle;

  constructor() {
    super('Faucet');
  }

  /** Поточна ідеальна точка з урахуванням «плавання» (для налагодження й тестів). */
  get idealAngle(): number {
    return this.target + DRIFT[Math.min(this.found, ROUNDS - 1)] * Math.sin(this.time.now / 700);
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'tense', 'water');
    this.angle = 0;
    this.held = 0;
    this.found = 0;
    this.playing = false;
    this.cameras.main.fadeIn(220);

    this.drawBathroom();
    this.stream = this.add.rectangle(STREAM.x, STREAM.top, STREAM.w, STREAM.bottom - STREAM.top, 0xffffff).setOrigin(0.5, 0);
    this.tweens.add({ targets: this.stream, scaleX: 0.8, duration: 120, yoyo: true, repeat: -1 });

    this.valve = this.add.container(VALVE.x, VALVE.y, [
      this.add.circle(0, 0, VALVE.r, 0xc9d1d9).setStrokeStyle(5, 0x7b8794),
      this.add.rectangle(0, 0, 18, VALVE.r * 2 - 14, 0x9aa5b1),
      this.add.rectangle(0, 0, VALVE.r * 2 - 14, 18, 0x9aa5b1),
      this.add.circle(0, 0, 13, 0x7b8794),
      this.add.circle(0, -VALVE.r + 16, 7, 0xff6fb5),
    ]);

    this.hud = this.add.text(12, 12, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#35506b' });
    this.status = this.add
      .text(W / 2, 80, '', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff', stroke: '#35506b', strokeThickness: 6 })
      .setOrigin(0.5);
    this.add.rectangle(W / 2 - 120, 108, 240, 12, 0x35506b, 0.35).setOrigin(0, 0.5);
    this.holdBar = this.add.rectangle(W / 2 - 120, 108, 240, 12, 0x5fd06a).setOrigin(0, 0.5).setScale(0, 1);

    this.pickTarget();
    this.updateHud();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.turn, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => p.isDown && this.turn(p));

    this.ui.showDialog(TEXTS.faucetIntro(), () => {
      this.playing = true;
      this.skip = armSkip(this, this.ui, () => {
        sfx(this, 'win');
        this.win();
      });
    });
  }

  update(_time: number, delta: number) {
    const off = this.angle - this.idealAngle;
    const temp = Phaser.Math.Clamp(off / FULL_SCALE, -1, 1);
    const ideal = Math.abs(off) <= IDEAL;

    const c = Phaser.Display.Color.Interpolate.ColorWithColor(NICE, temp < 0 ? COLD : HOT, 100, Math.abs(temp) * 100);
    this.stream.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    this.valve.setAngle(this.angle);
    if (!this.playing) return;

    this.status.setText(ideal ? TEXTS.faucetIdeal : temp < 0 ? TEXTS.faucetCold : TEXTS.faucetHot);
    // Поза ідеальною зоною прогрес швидко спадає.
    this.held = Phaser.Math.Clamp(this.held + (ideal ? delta : -delta * 2), 0, HOLD_MS);
    this.holdBar.setScale(this.held / HOLD_MS, 1);
    if (this.held >= HOLD_MS) this.roundDone();
  }

  /** Вентиль показує туди, де палець. */
  private turn(pointer: Phaser.Input.Pointer) {
    if (!this.playing || this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;
    const deg = Phaser.Math.RadToDeg(Math.atan2(pointer.y - VALVE.y, pointer.x - VALVE.x)) + 90;
    this.angle = Phaser.Math.Clamp(Phaser.Math.Angle.WrapDegrees(deg), -MAX_ANGLE, MAX_ANGLE);
  }

  private roundDone() {
    this.found++;
    this.held = 0;
    this.holdBar.setScale(0, 1);
    this.updateHud();
    this.cameras.main.flash(200, 200, 255, 230);
    sfx(this, this.found >= ROUNDS ? 'win' : 'ok');

    if (this.found >= ROUNDS) {
      this.win();
      return;
    }

    this.pickTarget();
    const msg = this.add
      .text(W / 2, 150, TEXTS.faucetAgain, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#b3261e', strokeThickness: 5 })
      .setOrigin(0.5);
    this.tweens.add({ targets: msg, y: msg.y - 30, alpha: 0, duration: 1400, onComplete: () => msg.destroy() });
  }

  private win() {
    this.skip?.cancel();
    this.playing = false;
    this.status.setText('');
    this.held = 0;
    this.holdBar.setScale(0, 1);
    this.found = ROUNDS;
    this.updateHud();
    // Вода здалася: ідеальна точка тепер там, де вентиль.
    this.found = 0;
    this.target = this.angle;
    this.time.delayedCall(500, () => this.ui.showDialog(TEXTS.faucetWin(), () => returnToRoom(this, 'goOutside')));
  }

  /** Нова ідеальна точка — помітно далі від поточного положення вентиля. */
  private pickTarget() {
    do this.target = Phaser.Math.Between(-120, 120); while (Math.abs(this.target - this.angle) < 60);
  }

  private updateHud() {
    this.hud.setText(`Знайдено: ${this.found}/${ROUNDS}`);
  }

  private drawBathroom() {
    const g = this.add.graphics();
    // Плитка на стіні
    for (let y = 0; y < 480; y += 40) {
      for (let x = 0; x < W; x += 40) {
        g.fillStyle(((x + y) / 40) % 2 ? 0xdcebf2 : 0xcfe1ea).fillRect(x, y, 40, 40);
      }
    }
    // Дзеркало
    g.fillStyle(0x8b6b4a).fillRect(170, 20, 160, 110);
    g.fillStyle(0xbfd9e6).fillRect(178, 28, 144, 94);
    g.fillStyle(0xe6f3f9).fillRect(190, 36, 12, 60).fillRect(208, 36, 5, 40);
    // Кран
    g.fillStyle(0x7b8794).fillRect(238, 150, 24, 30).fillRect(226, 176, 48, 20);
    g.fillStyle(0xc9d1d9).fillRect(242, 152, 6, 26).fillRect(230, 178, 40, 6);
    // Труба до вентиля
    g.fillStyle(0x7b8794).fillRect(262, 158, VALVE.x - 262, 10).fillRect(VALVE.x - 5, 158, 10, VALVE.y - 158);
    // Раковина
    g.fillStyle(0xb7c2cc).fillRect(100, 330, 300, 150);
    g.fillStyle(0xf7fafc).fillRect(108, 322, 284, 150);
    g.fillStyle(0xdfe7ee).fillRect(130, 340, 240, 130);
    g.fillStyle(0x7b8794).fillRect(242, 440, 16, 8);
  }
}
