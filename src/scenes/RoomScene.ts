import Phaser from 'phaser';
import {
  ROOMS, START, TILE, WALL_ROWS, buildBlocked,
  type Door, type Hotspot, type HotspotId, type Npc, type RoomDef, type RoomId,
} from '../data/rooms';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { HERO_LAYERS, makeCharacter } from '../systems/characters';
import { findPath, type Cell } from '../systems/pathfinding';
import { getQuest, setQuest } from '../systems/quests';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const HERO_SPEED = 70; // пікселів світу за секунду
const FADE_MS = 220;
const INTRO_SHOWN = 'introShown';

const FLOOR = {
  wood: { base: 0xc79a63, line: 0xb5874f },
  tile: { a: 0xe9e4da, b: 0xcfd8dc },
};
const GLOW = { door: 0x9be7ff, place: 0xfff27a, npc: 0xff9ccb };
const NPC_IDS: HotspotId[] = ['mother', 'stepfather'];

interface RoomData {
  room?: RoomId;
  spawn?: Cell;
}
type Area = Hotspot['area'];

const center = (c: Cell) => ({ x: c.x * TILE + TILE / 2, y: c.y * TILE + TILE / 2 });
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const inside = (c: Cell, a: Area) => c.x >= a.x && c.x < a.x + a.w && c.y >= a.y && c.y < a.y + a.h;

/** Кімната квартири, вид зверху. Одна сцена для всіх кімнат — перезапускається з іншими даними. */
export class RoomScene extends Phaser.Scene {
  private ui!: UIScene;
  private roomId!: RoomId;
  private room!: RoomDef;
  private blocked!: boolean[][];
  private hero!: Phaser.GameObjects.Container;
  private heroCell!: Cell;
  private path: Cell[] = [];
  private onArrive?: () => void;
  private hotspotGlows: Phaser.GameObjects.Rectangle[] = [];
  private leaving = false;

  constructor() {
    super('Room');
  }

  init(data: RoomData) {
    this.roomId = data.room ?? START.room;
    this.room = ROOMS[this.roomId];
    this.heroCell = { ...(data.spawn ?? START.spawn) };
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'calm');
    this.blocked = buildBlocked(this.room);
    this.path = [];
    this.onArrive = undefined;
    this.hotspotGlows = [];
    this.leaving = false;

    // Найбільше ціле збільшення, за якого кімната вміщується на екрані.
    const w = this.room.cols * TILE;
    const h = this.room.rows * TILE;
    const cam = this.cameras.main;
    cam.setZoom(Math.max(1, Math.floor(Math.min(cam.width / w, cam.height / h)))).centerOn(w / 2, h / 2);
    cam.fadeIn(FADE_MS);

    this.drawRoom();
    if (this.room.window) this.drawWindow(this.room.window);
    for (const p of this.room.props) {
      const onWall = p.y < WALL_ROWS;
      const image = this.add.image(p.x * TILE, p.y * TILE + (p.dy ?? 0), p.texture ?? TEX.indoor, p.frame)
        .setOrigin(0)
        .setDepth(onWall ? 2 : (p.y + 1) * TILE);
      if (p.cropTop) image.setCrop(0, p.cropTop, TILE, TILE - p.cropTop);
    }
    if (this.room.desk) this.drawDeskItems(this.room.desk);
    for (const n of this.room.npcs ?? []) this.addNpc(n);
    for (const d of this.room.doors) {
      // Двері в задній стіні вищі за клітинку.
      const onWall = d.cell.y < WALL_ROWS;
      this.addGlow({ x: d.cell.x, y: onWall ? 0.5 : d.cell.y, w: 1, h: onWall ? 1.5 : 1 }, GLOW.door);
    }

    const start = center(this.heroCell);
    this.hero = makeCharacter(this, start.x, start.y, HERO_LAYERS).setDepth(start.y + TILE / 2);

    this.refreshHotspots();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.onWake, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, this.onWake, this));

    if (!this.registry.get(INTRO_SHOWN)) {
      this.registry.set(INTRO_SHOWN, true);
      if (getQuest(this) === 'goKitchen') this.ui.showDialog(TEXTS.intro());
    }
  }

  update(_time: number, delta: number) {
    const next = this.path[0];
    if (!next || this.leaving) return;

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
      if (this.path.length === 0) this.arrived();
    } else {
      this.hero.x += (dx / dist) * step;
      this.hero.y += (dy / dist) * step;
    }
    this.hero.setDepth(this.hero.y + TILE / 2);
  }

  private arrived() {
    const door = this.room.doors.find((d) => same(d.cell, this.heroCell));
    if (door) {
      this.onArrive = undefined;
      this.enterDoor(door);
      return;
    }
    const arrive = this.onArrive;
    this.onArrive = undefined;
    arrive?.();
  }

  private enterDoor(door: Door) {
    if (door.to !== 'outside') {
      const next: RoomData = { room: door.to, spawn: door.spawn };
      sfx(this, 'doorOpen');
      this.fadeOutThen(() => this.scene.restart(next));
    } else if (getQuest(this) === 'goOutside') {
      this.ui.showDialog(TEXTS.leave(), () => this.fadeOutThen(() => {
        setQuest(this, 'toPost');
        this.scene.start('Park');
      }));
    } else {
      this.ui.showDialog(TEXTS.notReady(), () => this.walkTo(door.spawn));
    }
  }

  private fadeOutThen(next: () => void) {
    this.leaving = true;
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, next).fadeOut(FADE_MS);
  }

  private onTap(pointer: Phaser.Input.Pointer) {
    if (this.leaving || this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;

    const tapped: Cell = { x: Math.floor(pointer.worldX / TILE), y: Math.floor(pointer.worldY / TILE) };
    const spot = this.activeHotspots().find((s) => inside(tapped, s.area));
    if (spot) this.walkTo(spot.stand, () => this.interact(spot.id));
    else this.walkTo(tapped);
  }

  private walkTo(to: Cell, onArrive?: () => void) {
    // Якщо героїня вже йде — спершу доходить до найближчої клітинки, щоб не зрізати кути.
    const from = this.path[0] ?? this.heroCell;
    const rest = findPath(this.blocked, from, to);
    this.path = this.path[0] ? [from, ...rest] : rest;

    const end = this.path.at(-1) ?? this.heroCell;
    const reached = same(end, to);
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

  /** Які ключові місця доступні на поточному кроці сюжету. */
  private activeHotspots(): Hotspot[] {
    const quest = getQuest(this);
    const active: Record<HotspotId, boolean> = {
      cupboard: quest === 'goKitchen',
      coffee: quest === 'makeCoffee',
      sink: quest === 'washUp',
      mother: true,
      stepfather: true,
    };
    return (this.room.hotspots ?? []).filter((s) => active[s.id]);
  }

  private interact(id: HotspotId) {
    switch (id) {
      case 'cupboard':
        return this.startMinigame('Cups');
      case 'sink':
        return this.startMinigame('Faucet');
      case 'coffee':
        return this.ui.showDialog(TEXTS.coffee(), () => {
          setQuest(this, 'washUp');
          this.refreshHotspots();
        });
      case 'mother':
        return this.ui.showDialog(TEXTS.mother());
      case 'stepfather':
        return this.ui.showDialog(TEXTS.stepfather());
    }
  }

  private startMinigame(key: 'Cups' | 'Faucet') {
    this.scene.sleep();
    this.scene.run(key);
    this.scene.bringToTop('UI');
  }

  /** Повернення з міні-гри: вона вже виставила наступне завдання. */
  private onWake() {
    this.cameras.main.fadeIn(FADE_MS);
    soundscape(this, 'calm');
    this.refreshHotspots();
  }

  private refreshHotspots() {
    for (const g of this.hotspotGlows) g.destroy();
    this.hotspotGlows = this.activeHotspots().map((s) =>
      this.addGlow(s.area, NPC_IDS.includes(s.id) ? GLOW.npc : GLOW.place));
  }

  /** Пульсуюча рамка навколо ключового місця. */
  private addGlow(area: Area, color: number) {
    const glow = this.add
      .rectangle(area.x * TILE, area.y * TILE, area.w * TILE, area.h * TILE, color, 0.25)
      .setOrigin(0)
      .setStrokeStyle(1, color)
      .setDepth(1000);
    this.tweens.add({ targets: glow, alpha: 0.25, duration: 600, yoyo: true, repeat: -1 });
    return glow;
  }

  private addNpc(npc: Npc) {
    const p = center(npc.cell);
    const depth = (npc.cell.y + 1) * TILE + 1;
    if (!npc.lying) {
      makeCharacter(this, p.x, p.y, npc.layers).setDepth(depth);
      return;
    }
    // Лежить головою ліворуч посередині двох клітинок дивана, ноутбук на животі.
    const x = p.x + TILE / 2;
    const y = p.y + 2;
    makeCharacter(this, x - 4, y, npc.layers).setAngle(-90).setDepth(depth);
    const g = this.add.graphics().setDepth(depth + 1);
    g.fillStyle(0x3a3f47).fillRect(x - 1, y - 6, 9, 6);
    g.fillStyle(0x9aa3ad).fillRect(x, y - 5, 7, 4);
  }

  private drawRoom() {
    const g = this.add.graphics();
    const { cols, rows, floor, doors } = this.room;
    const w = cols * TILE;
    const h = rows * TILE;

    if (floor === 'wood') {
      g.fillStyle(FLOOR.wood.base).fillRect(0, 0, w, h);
      g.fillStyle(FLOOR.wood.line);
      for (let y = WALL_ROWS; y < rows; y++) {
        g.fillRect(0, y * TILE + TILE - 1, w, 1);
        for (let x = (y % 2) * TILE; x < w; x += TILE * 2) g.fillRect(x, y * TILE, 1, TILE);
      }
    } else {
      for (let y = WALL_ROWS; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          g.fillStyle((x + y) % 2 ? FLOOR.tile.a : FLOOR.tile.b).fillRect(x * TILE, y * TILE, TILE, TILE);
        }
      }
    }

    // Задня стіна з плінтусом
    const wallH = WALL_ROWS * TILE;
    g.fillStyle(0xf3e6d3).fillRect(0, 0, w, wallH);
    g.fillStyle(0xdcc7ab).fillRect(0, wallH - 3, w, 3);

    // Бічні та нижня стіни (вид зверху)
    g.fillStyle(0x4a3b47);
    g.fillRect(0, 0, TILE, h).fillRect(w - TILE, 0, TILE, h).fillRect(0, h - TILE, w, TILE).fillRect(0, 0, w, 2);

    for (const d of doors) {
      const x = d.cell.x * TILE;
      if (d.cell.y < WALL_ROWS) {
        // Двері в задній стіні — видно полотно дверей.
        g.fillStyle(0x6b4a30).fillRect(x, 8, TILE, wallH - 8);
        g.fillStyle(0x9a6f47).fillRect(x + 2, 10, TILE - 4, wallH - 10);
        g.fillStyle(0xf0e0c0).fillRect(x + 11, 21, 2, 2);
      } else {
        // Прохід у бічній чи нижній стіні.
        g.fillStyle(0x8f6f4a).fillRect(x, d.cell.y * TILE, TILE, TILE);
      }
    }
  }

  private drawWindow(win: { x: number; w: number }) {
    const x = win.x * TILE;
    const y = 4;
    const w = win.w * TILE;
    const h = 18;
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(0x8b6b4a).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(0x6f8fb3).fillRect(x, y, w, h);

    this.add.particles(0, 0, TEX.pixel, {
      x: { min: x + 1, max: x + w - 1 },
      y: y + 1,
      speedY: { min: 8, max: 14 },
      speedX: { min: -2, max: 2 },
      lifespan: 1100,
      frequency: 60,
      advance: 1100,
    }).setDepth(1);

    // Рама поверх снігу та підвіконня
    const frame = this.add.graphics().setDepth(1);
    frame.fillStyle(0x8b6b4a).fillRect(x + w / 2 - 1, y, 2, h);
    frame.fillStyle(0xe8dccb).fillRect(x - 4, y + h + 2, w + 8, 3);
  }

  /** Планери, зошити й лампа на робочому столі. */
  private drawDeskItems(desk: Cell) {
    const g = this.add.graphics().setDepth((desk.y + 1) * TILE + 1);
    const x = desk.x * TILE;
    const y = desk.y * TILE;
    g.fillStyle(0xff9ccb).fillRect(x + 20, y + 3, 6, 7);
    g.fillStyle(0x7fc8f8).fillRect(x + 28, y + 2, 6, 7);
    g.fillStyle(0xffffff).fillRect(x + 21, y + 4, 4, 1).fillRect(x + 29, y + 3, 4, 1);
    g.fillStyle(0x333333).fillRect(x + 36, y + 5, 5, 1);
    g.fillStyle(0x555555).fillRect(x + 6, y + 4, 1, 6).fillRect(x + 4, y + 9, 5, 1);
    g.fillStyle(0xffe066).fillRect(x + 3, y + 1, 7, 3);
  }
}
