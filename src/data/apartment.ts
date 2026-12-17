import type { Cell } from '../systems/pathfinding';

export const TILE = 16;
export const COLS = 20;
export const ROWS = 15;

/** Кількість рядів зверху, зайнятих стіною. */
export const WALL_ROWS = 2;

/** Кадри спрайтшита indoor.png (Kenney Roguelike Indoor, 26 кадрів у рядку). */
const F = {
  deskL: 0, deskM: 1, deskR: 2,
  plantA: 16, plantB: 17,
  chair: 53,
  bedTop: 170, bedBottom: 196,
  fridgeTop: 233, fridgeBottom: 259,
  counter: 312, counterAlt: 314, sink: 320,
  stove: 378,
  cabinet: 416,
};

export interface Prop {
  frame: number;
  x: number;
  y: number;
  /** Зсув по вертикалі в пікселях (наприклад, щоб поставити квітку на підвіконня). */
  dy?: number;
  /** Чи блокує клітинку. Об'єкти на стіні вже стоять на непрохідних клітинках. */
  solid?: boolean;
}

export const PROPS: Prop[] = [
  // Кухня
  { frame: F.fridgeTop, x: 1, y: 1 },
  { frame: F.fridgeBottom, x: 1, y: 2, solid: true },
  { frame: F.cabinet, x: 2, y: 1 },
  { frame: F.cabinet, x: 3, y: 1 },
  { frame: F.cabinet, x: 4, y: 1 },
  { frame: F.cabinet, x: 5, y: 1 },
  { frame: F.counter, x: 2, y: 2, solid: true },
  { frame: F.sink, x: 3, y: 2, solid: true },
  { frame: F.stove, x: 4, y: 2, solid: true },
  { frame: F.counterAlt, x: 5, y: 2, solid: true },
  // Квіти на підвіконні
  { frame: F.plantA, x: 9, y: 1, dy: -7 },
  { frame: F.plantB, x: 11, y: 1, dy: -7 },
  // Робочий стіл біля ліжка
  { frame: F.deskL, x: 13, y: 2, solid: true },
  { frame: F.deskM, x: 14, y: 2, solid: true },
  { frame: F.deskR, x: 15, y: 2, solid: true },
  { frame: F.chair, x: 14, y: 3, solid: true },
  // Ліжко
  { frame: F.bedTop, x: 17, y: 2, solid: true },
  { frame: F.bedBottom, x: 17, y: 3, solid: true },
];

/** Вікно на стіні (у пікселях світу). */
export const WINDOW = { x: 9 * TILE, y: 4, w: 3 * TILE, h: 18 };

/** Зона кухні з плиткою на підлозі (у клітинках). */
export const KITCHEN_FLOOR = { x: 1, y: 2, w: 7, h: 5 };

export const HERO_START: Cell = { x: 16, y: 3 };

/** Кухонні полиці: область тапу (у клітинках) і клітинка, куди підходить героїня. */
export const CUPBOARD = {
  area: { x: 2, y: 1, w: 4, h: 2 },
  stand: { x: 3, y: 3 } as Cell,
};

export function buildBlocked(): boolean[][] {
  const blocked = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => y < WALL_ROWS || y === ROWS - 1 || x === 0 || x === COLS - 1),
  );
  for (const p of PROPS) if (p.solid) blocked[p.y][p.x] = true;
  return blocked;
}
