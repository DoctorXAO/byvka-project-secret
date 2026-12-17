import type { Cell } from '../systems/pathfinding';

export const TILE = 16;
/** Кількість рядів зверху, зайнятих задньою стіною. */
export const WALL_ROWS = 2;

export type RoomId = 'bedroom' | 'corridor' | 'kitchen' | 'bathroom' | 'parents';
export type HotspotId = 'cupboard' | 'coffee' | 'sink' | 'mother' | 'stepfather';

/** Кадри спрайтшита indoor.png (Kenney Roguelike Indoor, 26 кадрів у рядку). */
const F = {
  deskL: 0, deskM: 1, deskR: 2,
  plantA: 16, plantB: 17,
  chair: 53,
  hangerL: 68, hangerM: 69, hangerR: 70,
  bedTop: 170, bedTopB: 171, bedBottom: 196, bedBottomB: 197,
  toilet: 209,
  counter: 312, counterAlt: 314, sink: 320,
  stove: 378,
  mirror: 386,
  cabinet: 416,
  wardrobe: 442,
};

export interface Prop {
  /** Текстура, якщо не indoor.png. */
  texture?: 'fridge';
  frame: number;
  x: number;
  y: number;
  /** Зсув по вертикалі в пікселях (наприклад, щоб поставити квітку на підвіконня). */
  dy?: number;
  /** Чи блокує клітинку. Об'єкти на стіні вже стоять на непрохідних клітинках. */
  solid?: boolean;
}

export interface Door {
  /** Клітинка-прохід у стіні; ставши на неї, героїня переходить далі. */
  cell: Cell;
  to: RoomId | 'outside';
  /** Де героїня з'являється в наступній кімнаті. */
  spawn: Cell;
}

export interface Hotspot {
  id: HotspotId;
  /** Область тапу й підсвітки в клітинках. */
  area: { x: number; y: number; w: number; h: number };
  /** Клітинка, куди підходить героїня. */
  stand: Cell;
}

export interface Npc {
  cell: Cell;
  /** Шари з chars.png: тіло, штани, одяг, волосся. */
  layers: number[];
  dy?: number;
  /** Ноутбук на колінах. */
  laptop?: boolean;
}

export interface RoomDef {
  cols: number;
  rows: number;
  floor: 'wood' | 'tile';
  props: Prop[];
  doors: Door[];
  hotspots?: Hotspot[];
  npcs?: Npc[];
  /** Вікно на задній стіні: перша колонка і ширина в клітинках. */
  window?: { x: number; w: number };
  /** Ліва клітинка робочого стола, на якому лежать планери й лампа. */
  desk?: Cell;
  /** Куди ставити героїню при запуску з ?room=. */
  debugSpawn: Cell;
}

export const START: { room: RoomId; spawn: Cell } = { room: 'bedroom', spawn: { x: 7, y: 3 } };

export const ROOMS: Record<RoomId, RoomDef> = {
  bedroom: {
    cols: 10,
    rows: 9,
    floor: 'wood',
    debugSpawn: START.spawn,
    window: { x: 2, w: 2 },
    desk: { x: 5, y: 2 },
    props: [
      { frame: F.plantA, x: 2, y: 1, dy: -7 },
      { frame: F.plantB, x: 3, y: 1, dy: -7 },
      { frame: F.deskL, x: 5, y: 2, solid: true },
      { frame: F.deskM, x: 6, y: 2, solid: true },
      { frame: F.deskR, x: 7, y: 2, solid: true },
      { frame: F.chair, x: 6, y: 3, solid: true },
      { frame: F.bedTop, x: 8, y: 2, solid: true },
      { frame: F.bedBottom, x: 8, y: 3, solid: true },
    ],
    doors: [{ cell: { x: 0, y: 5 }, to: 'corridor', spawn: { x: 10, y: 3 } }],
  },

  corridor: {
    cols: 12,
    rows: 5,
    floor: 'wood',
    debugSpawn: { x: 6, y: 2 },
    props: [
      { frame: F.hangerL, x: 4, y: 1 },
      { frame: F.hangerM, x: 5, y: 1 },
      { frame: F.hangerR, x: 6, y: 1 },
    ],
    doors: [
      { cell: { x: 11, y: 3 }, to: 'bedroom', spawn: { x: 1, y: 5 } },
      { cell: { x: 0, y: 3 }, to: 'kitchen', spawn: { x: 6, y: 4 } },
      { cell: { x: 2, y: 1 }, to: 'bathroom', spawn: { x: 3, y: 5 } },
      { cell: { x: 9, y: 1 }, to: 'parents', spawn: { x: 4, y: 6 } },
      { cell: { x: 6, y: 4 }, to: 'outside', spawn: { x: 6, y: 3 } },
    ],
  },

  kitchen: {
    cols: 8,
    rows: 8,
    floor: 'tile',
    debugSpawn: { x: 6, y: 4 },
    hotspots: [
      { id: 'cupboard', area: { x: 2, y: 1, w: 5, h: 2 }, stand: { x: 4, y: 3 } },
      { id: 'coffee', area: { x: 5, y: 2, w: 1, h: 1 }, stand: { x: 5, y: 3 } },
    ],
    props: [
      // Холодильник намальований кодом (16×32), тому зсунутий на клітинку вгору.
      { texture: 'fridge', frame: 0, x: 1, y: 2, dy: -TILE, solid: true },
      { frame: F.cabinet, x: 2, y: 1 },
      { frame: F.cabinet, x: 3, y: 1 },
      { frame: F.cabinet, x: 4, y: 1 },
      { frame: F.cabinet, x: 5, y: 1 },
      { frame: F.cabinet, x: 6, y: 1 },
      { frame: F.counter, x: 2, y: 2, solid: true },
      { frame: F.counterAlt, x: 3, y: 2, solid: true },
      { frame: F.sink, x: 4, y: 2, solid: true },
      { frame: F.stove, x: 5, y: 2, solid: true },
      { frame: F.counter, x: 6, y: 2, solid: true },
    ],
    doors: [{ cell: { x: 7, y: 4 }, to: 'corridor', spawn: { x: 1, y: 3 } }],
  },

  bathroom: {
    cols: 7,
    rows: 7,
    floor: 'tile',
    debugSpawn: { x: 3, y: 5 },
    hotspots: [{ id: 'sink', area: { x: 3, y: 1, w: 1, h: 2 }, stand: { x: 3, y: 3 } }],
    props: [
      { frame: F.mirror, x: 3, y: 1, dy: -4 },
      { frame: F.sink, x: 3, y: 2, solid: true },
      { frame: F.toilet, x: 5, y: 2, solid: true },
      { frame: F.plantB, x: 1, y: 2, solid: true },
    ],
    doors: [{ cell: { x: 3, y: 6 }, to: 'corridor', spawn: { x: 2, y: 2 } }],
  },

  parents: {
    cols: 9,
    rows: 8,
    floor: 'wood',
    debugSpawn: { x: 4, y: 6 },
    window: { x: 2, w: 2 },
    hotspots: [
      { id: 'mother', area: { x: 3, y: 2, w: 1, h: 1 }, stand: { x: 3, y: 3 } },
      { id: 'stepfather', area: { x: 6, y: 2, w: 2, h: 2 }, stand: { x: 5, y: 3 } },
    ],
    npcs: [
      { cell: { x: 3, y: 2 }, layers: [0, 327, 11, 236] },
      { cell: { x: 6, y: 2 }, layers: [1, 57, 285, 239], dy: 5, laptop: true },
    ],
    props: [
      { frame: F.wardrobe, x: 1, y: 2, solid: true },
      { frame: F.bedTop, x: 6, y: 2, solid: true },
      { frame: F.bedTopB, x: 7, y: 2, solid: true },
      { frame: F.bedBottom, x: 6, y: 3, solid: true },
      { frame: F.bedBottomB, x: 7, y: 3, solid: true },
    ],
    doors: [{ cell: { x: 4, y: 7 }, to: 'corridor', spawn: { x: 9, y: 2 } }],
  },
};

export function buildBlocked(room: RoomDef): boolean[][] {
  const blocked = Array.from({ length: room.rows }, (_, y) =>
    Array.from({ length: room.cols }, (_, x) =>
      y < WALL_ROWS || y === room.rows - 1 || x === 0 || x === room.cols - 1),
  );
  for (const p of room.props) if (p.solid) blocked[p.y][p.x] = true;
  for (const n of room.npcs ?? []) blocked[n.cell.y][n.cell.x] = true;
  for (const d of room.doors) blocked[d.cell.y][d.cell.x] = false;
  return blocked;
}
