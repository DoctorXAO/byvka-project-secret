import { describe, expect, it } from 'vitest';
import { findPath } from './pathfinding';

const grid = (rows: string[]) => rows.map((r) => [...r].map((ch) => ch === '#'));

describe('findPath', () => {
  it('іде прямо, коли немає перешкод', () => {
    const path = findPath(grid(['...', '...']), { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(path).toEqual([{ x: 1, y: 0 }, { x: 2, y: 0 }]);
  });

  it('обходить перешкоду найкоротшим шляхом', () => {
    const g = grid([
      '.#.',
      '.#.',
      '...',
    ]);
    const path = findPath(g, { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(path).toHaveLength(6);
    expect(path.at(-1)).toEqual({ x: 2, y: 0 });
    expect(path.every((c) => !g[c.y][c.x])).toBe(true);
  });

  it('веде до найближчої досяжної клітинки, якщо ціль непрохідна', () => {
    const g = grid(['...#']);
    expect(findPath(g, { x: 0, y: 0 }, { x: 3, y: 0 }).at(-1)).toEqual({ x: 2, y: 0 });
  });

  it('веде до найближчої досяжної клітинки, якщо ціль відрізана', () => {
    const g = grid(['..#.']);
    expect(findPath(g, { x: 0, y: 0 }, { x: 3, y: 0 }).at(-1)).toEqual({ x: 1, y: 0 });
  });

  it('повертає порожній шлях, якщо вже на місці', () => {
    expect(findPath(grid(['..']), { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });
});
