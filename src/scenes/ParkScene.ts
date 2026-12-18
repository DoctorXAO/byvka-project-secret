import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { HERO_LAYERS, makeCharacter } from '../systems/characters';
import { armSkip, type SkipHandle } from '../systems/skip';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const FONT = '"Courier New", Courier, monospace';
const W = 640;
const H = 480;

const NEED = 5;
const HERO_Y = 390;
/** Межі доріжки, якою може ходити героїня. */
const LEFT = 190;
const RIGHT = 450;
const HERO_SPEED = 280;
const SCROLL = 150;
const BALL_SPEED = 330;
const BALL_EVERY_MS = 1300;
const INVINCIBLE_MS = 2000;
const HERO_RADIUS = 11;
const SPRITE_SCALE = 3;

type Kind = 'tree' | 'bench' | 'ball' | 'decor';
interface Thing {
  obj: Phaser.GameObjects.Image;
  kind: Kind;
  /** Радіус зіткнення; 0 — декорація поза доріжкою. */
  r: number;
  vx: number;
  vy: number;
  counted?: boolean;
}

/** Частина 2: прогулянка парком крізь заметіль. Треба ухилитися від 5 снігових куль. */
export class ParkScene extends Phaser.Scene {
  private ui!: UIScene;
  private ground!: Phaser.GameObjects.TileSprite;
  private hero!: Phaser.GameObjects.Container;
  private hud!: Phaser.GameObjects.Text;
  private things: Thing[] = [];
  private targetX = W / 2;
  private dodged = 0;
  private invincibleUntil = 0;
  private obstacleIn = 0;
  private ballIn = 0;
  private playing = false;
  private skip?: SkipHandle;

  constructor() {
    super('Park');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, null, 'blizzard');
    this.things = [];
    this.targetX = W / 2;
    this.dodged = 0;
    this.invincibleUntil = 0;
    this.obstacleIn = 400;
    this.ballIn = BALL_EVERY_MS;
    this.playing = false;
    this.cameras.main.fadeIn(400);

    this.ground = this.add.tileSprite(0, 0, W, H, TEX.park).setOrigin(0);
    this.hero = makeCharacter(this, W / 2, HERO_Y, HERO_LAYERS).setScale(SPRITE_SCALE).setDepth(HERO_Y);

    // Метелиця поверх усього
    this.add.particles(0, 0, TEX.pixel, {
      x: { min: 0, max: W + 120 },
      y: -4,
      speedY: { min: 120, max: 220 },
      speedX: { min: -90, max: -30 },
      scale: { min: 2, max: 4 },
      alpha: 0.8,
      lifespan: 4000,
      frequency: 18,
      advance: 4000,
    }).setDepth(2000);

    this.hud = this.add
      .text(12, 12, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#35506b' })
      .setDepth(3000);
    this.updateHud();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.steer, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => p.isDown && this.steer(p));

    this.ui.showDialog(TEXTS.parkIntro(), () => {
      this.playing = true;
      this.skip = armSkip(this, this.ui, () => {
        sfx(this, 'win');
        this.win();
      });
    });
  }

  update(time: number, delta: number) {
    const dt = delta / 1000;
    this.ground.tilePositionY -= SCROLL * dt;

    const dx = this.targetX - this.hero.x;
    const step = HERO_SPEED * dt;
    this.hero.x += Math.abs(dx) <= step ? dx : Math.sign(dx) * step;
    if (Math.abs(dx) > 1) this.hero.setScale(dx < 0 ? -SPRITE_SCALE : SPRITE_SCALE, SPRITE_SCALE);

    const invincible = time < this.invincibleUntil;
    if (this.playing) {
      this.obstacleIn -= delta;
      if (this.obstacleIn <= 0) {
        this.obstacleIn = Phaser.Math.Between(650, 1000);
        this.spawnObstacle();
      }
      // Поки героїня невразлива, снігові кулі не летять.
      if (!invincible) this.ballIn -= delta;
      if (this.ballIn <= 0) {
        this.ballIn = BALL_EVERY_MS;
        this.spawnBall();
      }
    }

    for (const t of this.things) {
      t.obj.x += t.vx * dt;
      t.obj.y += t.vy * dt;
      t.obj.setDepth(t.kind === 'ball' ? 1500 : t.obj.y);
      if (!this.playing) continue;

      const hit = t.r > 0 && !invincible
        && Phaser.Math.Distance.Between(t.obj.x, t.obj.y, this.hero.x, HERO_Y) < t.r + HERO_RADIUS;
      if (hit) {
        this.hit();
        break;
      }
      if (t.kind === 'ball' && !t.counted && t.obj.y > HERO_Y + 40) {
        t.counted = true;
        this.dodge();
      }
    }

    this.things = this.things.filter((t) => {
      const gone = t.obj.y > H + 60 || !t.obj.active;
      if (gone) t.obj.destroy();
      return !gone;
    });
  }

  private steer(pointer: Phaser.Input.Pointer) {
    if (!this.playing || this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;
    this.targetX = Phaser.Math.Clamp(pointer.x, LEFT, RIGHT);
  }

  private spawnObstacle() {
    // Здебільшого перешкоди стоять по краях доріжки, інколи — посередині.
    const side = Math.random() < 0.7;
    const x = side
      ? (Math.random() < 0.5 ? Phaser.Math.Between(LEFT, LEFT + 60) : Phaser.Math.Between(RIGHT - 60, RIGHT))
      : Phaser.Math.Between(LEFT + 60, RIGHT - 60);
    const kind: Kind = Math.random() < 0.5 ? 'tree' : 'bench';
    this.addThing(kind, x, kind === 'tree' ? 20 : 26, 0, SCROLL);

    // Декоративне дерево за межами доріжки
    const decorX = Math.random() < 0.5 ? Phaser.Math.Between(20, 140) : Phaser.Math.Between(500, 620);
    this.addThing('decor', decorX, 0, 0, SCROLL);
  }

  private spawnBall() {
    const x = Phaser.Math.Clamp(this.hero.x + Phaser.Math.Between(-140, 140), 40, W - 40);
    const dir = new Phaser.Math.Vector2(this.hero.x - x, HERO_Y + 40).normalize().scale(BALL_SPEED);
    this.addThing('ball', x, 16, dir.x, dir.y);
  }

  private addThing(kind: Kind, x: number, r: number, vx: number, vy: number) {
    const texture = kind === 'ball' ? TEX.snowball : kind === 'bench' ? TEX.bench : TEX.tree;
    const obj = this.add.image(x, -40, texture).setScale(SPRITE_SCALE);
    this.things.push({ obj, kind, r, vx, vy });
  }

  private dodge() {
    this.dodged++;
    sfx(this, this.dodged >= NEED ? 'win' : 'dodge');
    this.updateHud();
    this.floatText(TEXTS.parkDodge, '#2e7d32');
    if (this.dodged >= NEED) this.win();
  }

  private win() {
    this.skip?.cancel();
    this.playing = false;
    this.dodged = NEED;
    this.updateHud();
    this.time.delayedCall(500, () => this.ui.showDialog(TEXTS.parkWin(), () => {
      this.cameras.main
        .once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('PostDoor'))
        .fadeOut(400);
    }));
  }

  private hit() {
    this.dodged = Math.max(0, this.dodged - 1);
    this.invincibleUntil = this.time.now + INVINCIBLE_MS;
    this.ballIn = BALL_EVERY_MS;
    for (const t of this.things) if (t.kind === 'ball') t.obj.setActive(false);
    this.updateHud();
    this.floatText(TEXTS.parkHit, '#b3261e');
    this.cameras.main.shake(180, 0.008);
    sfx(this, 'hit');
    this.tweens.add({
      targets: this.hero,
      alpha: 0.25,
      duration: 125,
      yoyo: true,
      repeat: INVINCIBLE_MS / 250 - 1,
      onComplete: () => this.hero.setAlpha(1),
    });
  }

  private floatText(text: string, color: string) {
    const msg = this.add
      .text(this.hero.x, HERO_Y - 50, text, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: color, strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(3000);
    this.tweens.add({ targets: msg, y: msg.y - 40, alpha: 0, duration: 700, onComplete: () => msg.destroy() });
  }

  private updateHud() {
    this.hud.setText(`Ухилилась: ${this.dodged}/${NEED}`);
  }
}
