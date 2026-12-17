export type Mark = 'X' | 'O';
export type Board = (Mark | null)[];

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export const emptyBoard = (): Board => Array<Mark | null>(9).fill(null);

/** Переможець, 'draw' якщо поле заповнене, або null — гра триває. */
export function winner(board: Board): Mark | 'draw' | null {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every(Boolean) ? 'draw' : null;
}

/** Клітинка, яка завершує лінію для mark, або -1. */
function finishingMove(board: Board, mark: Mark): number {
  for (const line of LINES) {
    const marks = line.map((i) => board[i]);
    if (marks.filter((m) => m === mark).length === 2 && marks.includes(null)) return line[marks.indexOf(null)];
  }
  return -1;
}

/**
 * Хід комп'ютера. Виграє або блокує, якщо бачить, інакше центр → кути → будь-що.
 * З імовірністю `mistake` ходить навмання — щоб його можна було перемогти.
 */
export function aiMove(board: Board, me: Mark, mistake = 0.3, rng: () => number = Math.random): number {
  const empty = board.flatMap((m, i) => (m ? [] : [i]));
  const random = (cells: number[]) => cells[Math.floor(rng() * cells.length)];
  if (rng() < mistake) return random(empty);

  const win = finishingMove(board, me);
  if (win >= 0) return win;
  const block = finishingMove(board, me === 'X' ? 'O' : 'X');
  if (block >= 0) return block;
  if (!board[4]) return 4;
  const corners = [0, 2, 6, 8].filter((i) => !board[i]);
  return random(corners.length ? corners : empty);
}
