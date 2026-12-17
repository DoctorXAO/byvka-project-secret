export interface Cell {
  x: number;
  y: number;
}

/**
 * Найкоротший шлях по сітці (4 напрямки). На однорідній сітці пошук у ширину
 * дає той самий результат, що й A*.
 *
 * Якщо ціль недосяжна або непрохідна — веде до найближчої до неї досяжної клітинки.
 * Повертає клітинки шляху без стартової; порожній масив, якщо йти нікуди.
 *
 * @param blocked blocked[y][x] === true — клітинка непрохідна
 */
export function findPath(blocked: boolean[][], from: Cell, to: Cell): Cell[] {
  const rows = blocked.length;
  const cols = blocked[0]?.length ?? 0;
  const idx = (c: Cell) => c.y * cols + c.x;
  const dist2 = (c: Cell) => (c.x - to.x) ** 2 + (c.y - to.y) ** 2;

  const parent = new Map<number, Cell | null>([[idx(from), null]]);
  const queue: Cell[] = [from];
  let best = from;

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (dist2(cur) < dist2(best)) best = cur;
    if (cur.x === to.x && cur.y === to.y) break;

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cur.x + dx, y: cur.y + dy };
      if (next.x < 0 || next.y < 0 || next.x >= cols || next.y >= rows) continue;
      if (blocked[next.y][next.x] || parent.has(idx(next))) continue;
      parent.set(idx(next), cur);
      queue.push(next);
    }
  }

  const path: Cell[] = [];
  for (let c: Cell | null = best; c && c !== from; c = parent.get(idx(c)) ?? null) {
    path.unshift(c);
  }
  return path;
}
