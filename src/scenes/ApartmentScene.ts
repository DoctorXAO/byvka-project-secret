import Phaser from 'phaser';
import {
  COLS, CUPBOARD, HERO_START, KITCHEN_FLOOR, PROPS, ROWS, TILE, WALL_ROWS, WINDOW, buildBlocked,
} from '../data/apartment';
import { TEXTS } from '../data/texts';
import { findPath, type Cell } from '../systems/pathfinding';
import { getQuest, setQuest } from '../systems/quests';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const HERO_SPEED = 70; // пікселів світу за секунду
/** Шари спрайта героїні з chars.png: тіло, штани, кофта, волосся. */
const HERO_LAYERS = [1, 381, 15, 20];

const center = (c: Cell) => ({ x: c.x * TILE + TILE / 2, y: c.y * TILE + TILE / 2 });

/** Рівень 1: квартира, вид зверху. */
export class ApartmentScene extends Phaser.Scene {
  private ui!: UIScene;
  private blocked!: boolean[][];
  private hero!: Phaser.GameObjects.Container;
  private heroCell!: Cell;
  private path: Cell[] = [];
  private onArrive?: () => void;
  private cupboardGlow?: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Apartment');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    this.blocked = buildBlocked();
    this.path = [];
    this.onArrive = undefined;

    // Світ 320×240 показуємо з подвійним збільшенням на canvas 640×480.
    this.cameras.main.setZoom(2).centerOn((COLS * TILE) / 2, (ROWS * TILE) / 2);

    this.drawRoom();
    this.drawWindow();
    for (const p of PROPS) {
      const onWall = p.y < WALL_ROWS;
      this.add.image(p.x * TILE, p.y * TILE + (p.dy ?? 0), TEX.indoor, p.frame)
        .setOrigin(0)
        .setDepth(onWall ? 2 : (p.y + 1) * TILE);
    }
    this.drawDeskItems();

    this.heroCell = { ...HERO_START };
    const start = center(this.heroCell);
    this.hero = this.add.container(start.x, start.y, HERO_LAYERS.map((f) => this.add.image(0, -4, TEX.chars, f)));

    if (getQuest(this) === 'goKitchen') this.cupboardGlow = this.addGlow(CUPBOARD.area);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.onWake, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, this.onWake, this));

    if (getQuest(this) === 'goKitchen') this.ui.showDialog(TEXTS.intro());
  }

  update(_time: number, delta: number) {
    const next = this.path[0];
    if (!next) return;

    const target = center(next);
    const step = (HERO_SPEED * delta) / 1000;
    const dx = target.x - this.hero.x;
    const dy = target.y - this.hero.y;
    const dist = Math.hypot(dx, dy);
    if (dx !== 0) this.hero.setScale(dx < 0 ? -1 : 1, 1);

    if (dist <= step) {
      this.hero.setPosition(target.x, target.y);
      this.heroCell = next;
      this.path.shift();
      if (this.path.length === 0) {
        const arrive = this.onArrive;
        this.onArrive = undefined;
        arrive?.();
      }
    } else {
      this.hero.x += (dx / dist) * step;
      this.hero.y += (dy / dist) * step;
    }
    this.hero.setDepth(this.hero.y + TILE / 2);
  }

  private onTap(pointer: Phaser.Input.Pointer) {
    if (this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;

    const tapped: Cell = { x: Math.floor(pointer.worldX / TILE), y: Math.floor(pointer.worldY / TILE) };
    const a = CUPBOARD.area;
    const onCupboard = !!this.cupboardGlow
      && tapped.x >= a.x && tapped.x < a.x + a.w && tapped.y >= a.y && tapped.y < a.y + a.h;

    if (onCupboard) this.walkTo(CUPBOARD.stand, () => this.startCups());
    else this.walkTo(tapped);
  }

  private walkTo(to: Cell, onArrive?: () => void) {
    // Якщо героїня вже йде — спершу доходить до найближчої клітинки, щоб не зрізати кути.
    const from = this.path[0] ?? this.heroCell;
    const rest = findPath(this.blocked, from, to);
    this.path = this.path[0] ? [from, ...rest] : rest;

    const end = this.path.at(-1) ?? this.heroCell;
    const reached = end.x === to.x && end.y === to.y;
    this.onArrive = reached ? onArrive : undefined;
    if (this.path.length === 0) {
      if (reached) {
        this.onArrive = undefined;
        onArrive?.();
      }
      return;
    }

    const p = center(end);
    const marker = this.add.circle(p.x, p.y, 3, 0xffffff, 0.8).setDepth(1);
    this.tweens.add({ targets: marker, scale: 2.2, alpha: 0, duration: 350, onComplete: () => marker.destroy() });
  }

  private startCups() {
    this.scene.sleep();
    this.scene.run('Cups');
    this.scene.bringToTop('UI');
  }

  private onWake() {
    if (getQuest(this) !== 'goKitchen') return;
    setQuest(this, 'makeCoffee');
    this.cupboardGlow?.destroy();
    this.cupboardGlow = undefined;
    this.ui.showDialog(TEXTS.prototypeEnd());
  }

  /** Пульсуюча рамка навколо ключового місця. */
  private addGlow(area: { x: number; y: number; w: number; h: number }) {
    const glow = this.add
      .rectangle(area.x * TILE, area.y * TILE, area.w * TILE, area.h * TILE, 0xfff27a, 0.25)
      .setOrigin(0)
      .setStrokeStyle(1, 0xfff27a)
      .setDepth(1000);
    this.tweens.add({ targets: glow, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });
    return glow;
  }

  private drawRoom() {
    const g = this.add.graphics();
    const w = COLS * TILE;
    const h = ROWS * TILE;

    // Дерев'яна підлога
    g.fillStyle(0xc79a63).fillRect(0, 0, w, h);
    g.fillStyle(0xb5874f);
    for (let y = WALL_ROWS; y < ROWS; y++) {
      g.fillRect(0, y * TILE + TILE - 1, w, 1);
      for (let x = (y % 2) * TILE; x < w; x += TILE * 2) g.fillRect(x, y * TILE, 1, TILE);
    }

    // Плитка на кухні
    const k = KITCHEN_FLOOR;
    for (let y = k.y; y < k.y + k.h; y++) {
      for (let x = k.x; x < k.x + k.w; x++) {
        g.fillStyle((x + y) % 2 ? 0xe9e4da : 0xcfd8dc).fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }

    // Задня стіна з плінтусом
    const wallH = WALL_ROWS * TILE;
    g.fillStyle(0xf3e6d3).fillRect(0, 0, w, wallH);
    g.fillStyle(0xdcc7ab).fillRect(0, wallH - 3, w, 3);

    // Бічні та нижня стіни (вид зверху)
    g.fillStyle(0x4a3b47);
    g.fillRect(0, 0, TILE, h).fillRect(w - TILE, 0, TILE, h).fillRect(0, h - TILE, w, TILE).fillRect(0, 0, w, 2);
  }

  private drawWindow() {
    const { x, y, w, h } = WINDOW;
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(0x8b6b4a).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(0x6f8fb3).fillRect(x, y, w, h);

    this.add.particles(0, 0, TEX.pixel, {
      x: { min: x + 1, max: x + w - 1 },
      y: y + 1,
      speedY: { min: 8, max: 14 },
      speedX: { min: -2, max: 2 },
      lifespan: 1100,
      frequency: 45,
      advance: 1100,
    }).setDepth(1);

    // Рама поверх снігу та підвіконня
    const frame = this.add.graphics().setDepth(1);
    frame.fillStyle(0x8b6b4a).fillRect(x + w / 2 - 1, y, 2, h);
    frame.fillStyle(0xe8dccb).fillRect(x - 4, y + h + 2, w + 8, 3);
  }

  /** Планери, зошити й лампа на робочому столі. */
  private drawDeskItems() {
    const g = this.add.graphics().setDepth(3 * TILE + 1);
    const x = 13 * TILE;
    const y = 2 * TILE;
    g.fillStyle(0xff9ccb).fillRect(x + 20, y + 3, 6, 7);
    g.fillStyle(0x7fc8f8).fillRect(x + 28, y + 2, 6, 7);
    g.fillStyle(0xffffff).fillRect(x + 21, y + 4, 4, 1).fillRect(x + 29, y + 3, 4, 1);
    g.fillStyle(0x333333).fillRect(x + 36, y + 5, 5, 1);
    g.fillStyle(0x555555).fillRect(x + 6, y + 4, 1, 6).fillRect(x + 4, y + 9, 5, 1);
    g.fillStyle(0xffe066).fillRect(x + 3, y + 1, 7, 3);
  }
}
