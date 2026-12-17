import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { HERO_LAYERS, makeCharacter } from '../systems/characters';
import { getQuest, setQuest } from '../systems/quests';
import { TEX } from './BootScene';
import { DUEL_RESULT } from './TicTacToeScene';
import type { UIScene } from './UIScene';

const FONT = '"Courier New", Courier, monospace';
const W = 640;
const H = 480;
const SPRITE_SCALE = 3;
const HERO_SPEED = 170;

/** Земля перед поштою, якою можна ходити. */
const GROUND = { left: 30, right: W - 30, top: 262, bottom: 450 };
const DOOR = new Phaser.Geom.Rectangle(284, 120, 72, 112);
const SPIRIT = { x: 320, y: 286 };
const SPIRIT_STAND = { x: 320, y: 360 };
const SIGN_X = 190;
const DOOR_STAND = { x: 320, y: GROUND.top };

const SPIRIT_MET = 'spiritMet';

/** Перед дверима Deutsche Post Filiale 566: тут чекає Злий Дух Перешкод. */
export class PostDoorScene extends Phaser.Scene {
  private ui!: UIScene;
  private hero!: Phaser.GameObjects.Container;
  private spirit?: Phaser.GameObjects.Image;
  private glow?: Phaser.GameObjects.Rectangle;
  private target?: { x: number; y: number };
  private onArrive?: () => void;
  private busy = false;

  constructor() {
    super('PostDoor');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    this.target = undefined;
    this.onArrive = undefined;
    this.busy = false;
    this.spirit = undefined;
    this.glow = undefined;
    this.cameras.main.fadeIn(400);

    this.drawFacade();
    this.hero = makeCharacter(this, W / 2, 430, HERO_LAYERS).setScale(SPRITE_SCALE).setDepth(430);

    this.add.particles(0, 0, TEX.pixel, {
      x: { min: 0, max: W + 80 },
      y: -4,
      speedY: { min: 60, max: 120 },
      speedX: { min: -40, max: -5 },
      scale: { min: 2, max: 3 },
      lifespan: 6000,
      frequency: 40,
      advance: 6000,
    }).setDepth(2000);

    if (getQuest(this) !== 'enterPost') {
      this.spirit = this.add.image(SPIRIT.x, SPIRIT.y, TEX.spirit).setScale(5).setDepth(SPIRIT.y);
      this.tweens.add({ targets: this.spirit, y: SPIRIT.y - 8, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.refreshGlow();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.onWake, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, this.onWake, this));

    if (this.registry.get(DUEL_RESULT)) {
      this.handleDuelResult();
    } else if (this.spirit && !this.registry.get(SPIRIT_MET)) {
      this.registry.set(SPIRIT_MET, true);
      this.ui.showDialog(TEXTS.spiritIntro(), () => setQuest(this, 'beatSpirit'));
    }
  }

  update(_time: number, delta: number) {
    if (!this.target) return;
    const step = (HERO_SPEED * delta) / 1000;
    const dx = this.target.x - this.hero.x;
    const dy = this.target.y - this.hero.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 1) this.hero.setScale(dx < 0 ? -SPRITE_SCALE : SPRITE_SCALE, SPRITE_SCALE);

    if (dist <= step) {
      this.hero.setPosition(this.target.x, this.target.y);
      this.target = undefined;
      const arrive = this.onArrive;
      this.onArrive = undefined;
      arrive?.();
    } else {
      this.hero.x += (dx / dist) * step;
      this.hero.y += (dy / dist) * step;
    }
    this.hero.setDepth(this.hero.y);
  }

  private onTap(pointer: Phaser.Input.Pointer) {
    if (this.busy || this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;

    if (this.spirit && Phaser.Math.Distance.Between(pointer.x, pointer.y, SPIRIT.x, SPIRIT.y) < 55) {
      this.walkTo(SPIRIT_STAND, () => this.startDuel());
    } else if (!this.spirit && DOOR.contains(pointer.x, pointer.y)) {
      this.walkTo(DOOR_STAND, () => this.ui.showDialog(TEXTS.postStub()));
    } else {
      this.walkTo({
        x: Phaser.Math.Clamp(pointer.x, GROUND.left, GROUND.right),
        y: Phaser.Math.Clamp(pointer.y, GROUND.top, GROUND.bottom),
      });
    }
  }

  private walkTo(target: { x: number; y: number }, onArrive?: () => void) {
    this.target = target;
    this.onArrive = onArrive;
  }

  private startDuel() {
    this.scene.sleep();
    this.scene.run('TicTacToe');
    this.scene.bringToTop('UI');
  }

  private onWake() {
    this.cameras.main.fadeIn(220);
    this.handleDuelResult();
  }

  private handleDuelResult() {
    const result = this.registry.get(DUEL_RESULT);
    this.registry.remove(DUEL_RESULT);
    if (result === 'lose') {
      this.ui.showDialog(TEXTS.spiritLose());
    } else if (result === 'win') {
      this.busy = true;
      this.ui.showDialog(TEXTS.spiritWin(), () => this.banishSpirit());
    }
  }

  private banishSpirit() {
    const spirit = this.spirit;
    this.spirit = undefined;
    setQuest(this, 'enterPost');
    this.tweens.killTweensOf(spirit!);
    this.tweens.add({
      targets: spirit,
      alpha: 0,
      angle: 360,
      scale: 0.5,
      duration: 800,
      onComplete: () => {
        spirit?.destroy();
        this.busy = false;
        this.refreshGlow();
      },
    });
  }

  /** Підсвічує духа, а після його зникнення — двері. */
  private refreshGlow() {
    this.glow?.destroy();
    const r = this.spirit
      ? new Phaser.Geom.Rectangle(SPIRIT.x - 48, SPIRIT.y - 54, 96, 100)
      : DOOR;
    const color = this.spirit ? 0xff9ccb : 0x9be7ff;
    this.glow = this.add.rectangle(r.x, r.y, r.width, r.height, color, 0.2).setOrigin(0).setStrokeStyle(3, color).setDepth(1900);
    this.tweens.add({ targets: this.glow, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });
  }

  private drawFacade() {
    const g = this.add.graphics();
    // Засніжена земля
    g.fillStyle(0xeef3f8).fillRect(0, 0, W, H);
    g.fillStyle(0xdfe5ec).fillRect(240, 232, 160, H - 232);
    // Жовтий фасад
    g.fillStyle(0xffcc00).fillRect(0, 0, W, 232);
    g.fillStyle(0xe0b000).fillRect(0, 222, W, 10);
    g.fillStyle(0xffffff).fillRect(0, 0, W, 14);
    // Вивіска — ліворуч, щоб її не закривала панель завдань
    g.fillStyle(0x1a1a1a).fillRect(SIGN_X - 150, 28, 300, 70);
    // Вікна
    for (const x of [50, 470]) {
      g.fillStyle(0x8b6b4a).fillRect(x, 110, 120, 80);
      g.fillStyle(0x9fc4e0).fillRect(x + 6, 116, 108, 68);
      g.fillStyle(0x8b6b4a).fillRect(x + 57, 116, 6, 68);
      g.fillStyle(0xffffff).fillRect(x - 4, 188, 128, 6);
    }
    // Двері
    g.fillStyle(0x5a3d28).fillRect(DOOR.x - 6, DOOR.y - 6, DOOR.width + 12, DOOR.height + 6);
    g.fillStyle(0x8f6f4a).fillRect(DOOR.x, DOOR.y, DOOR.width, DOOR.height);
    g.fillStyle(0x9fc4e0).fillRect(DOOR.x + 10, DOOR.y + 10, DOOR.width - 20, 40);
    g.fillStyle(0xf0e0c0).fillRect(DOOR.x + DOOR.width - 16, DOOR.y + 66, 6, 6);

    this.add.text(SIGN_X, 48, 'Deutsche Post', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffcc00' }).setOrigin(0.5);
    this.add.text(SIGN_X, 78, 'Filiale 566', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
  }
}
