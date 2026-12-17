import { describe, expect, it } from 'vitest';
import { aiMove, emptyBoard, winner, type Board } from './tictactoe';

const board = (s: string): Board => [...s].map((ch) => (ch === 'X' || ch === 'O' ? ch : null));

describe('winner', () => {
  it('знаходить рядок, стовпчик і діагональ', () => {
    expect(winner(board('XXX......'))).toBe('X');
    expect(winner(board('O..O..O..'))).toBe('O');
    expect(winner(board('X...X...X'))).toBe('X');
  });

  it('повертає нічию на заповненому полі без лінії', () => {
    expect(winner(board('XOXXOOOXX'))).toBe('draw');
  });

  it('повертає null, поки гра триває', () => {
    expect(winner(emptyBoard())).toBeNull();
    expect(winner(board('XO.......'))).toBeNull();
  });
});

describe('aiMove без помилок', () => {
  it('виграє, якщо може', () => {
    expect(aiMove(board('OO.XX....'), 'O', 0)).toBe(2);
  });

  it('блокує суперника', () => {
    expect(aiMove(board('XX..O....'), 'O', 0)).toBe(2);
  });

  it('обирає перемогу, а не блок', () => {
    expect(aiMove(board('XX.OO....'), 'O', 0)).toBe(5);
  });

  it('бере центр на порожньому полі', () => {
    expect(aiMove(emptyBoard(), 'O', 0)).toBe(4);
  });
});

describe('aiMove з помилками', () => {
  it('завжди ходить у вільну клітинку', () => {
    const b = board('XOXOX.O..');
    for (let i = 0; i < 100; i++) expect(b[aiMove(b, 'O', 1)]).toBeNull();
  });
});
