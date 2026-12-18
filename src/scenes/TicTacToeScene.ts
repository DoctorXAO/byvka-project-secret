import Phaser from 'phaser';
import { TEXTS } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import { aiMove, emptyBoard, winner, type Board, type Mark } from '../systems/tictactoe';
import { armSkip, type SkipHandle } from '../systems/skip';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const FONT = '"Courier New", Courier, monospace';
const W = 640;
const CELL = 104;
const BOARD_X = (W - CELL * 3) / 2;
const BOARD_Y = 76;
const WINS_NEEDED = 2;
const COLOR: Record<Mark, string> = { X: '#ff6fb5', O: '#b48cff' };

/** Ключ реєстру з результатом дуелі ('win' | 'lose') — його читає PostDoorScene. */
export const DUEL_RESULT = 'duelResult';

/** Дуель зі Злим Духом Перешкод: хрестики-нулики до двох перемог. Героїня грає хрестиками. */
export class TicTacToeScene extends Phaser.Scene {
  private ui!: UIScene;
  private board: Board = emptyBoard();
  private marks: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private score!: Phaser.GameObjects.Text;
  private wins: Record<Mark, number> = { X: 0, O: 0 };
  private turn: Mark = 'X';
  private round = 0;
  private playing = false;
  private skip?: SkipHandle;

  constructor() {
    super('TicTacToe');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'battle');
    this.wins = { X: 0, O: 0 };
    this.round = 0;
    this.playing = false;
    this.marks = [];
    this.cameras.main.setBackgroundColor(0x241a36).fadeIn(220);

    this.add.image(92, 150, TEX.spirit).setScale(8);
    this.score = this.add.text(12, 12, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' });
    this.status = this.add
      .text(W / 2, BOARD_Y + CELL * 3 + 30, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe066' })
      .setOrigin(0.5);

    const g = this.add.graphics();
    g.fillStyle(0x3a2a57).fillRect(BOARD_X - 8, BOARD_Y - 8, CELL * 3 + 16, CELL * 3 + 16);
    g.fillStyle(0xe8dcff);
    for (const i of [1, 2]) {
      g.fillRect(BOARD_X + CELL * i - 3, BOARD_Y, 6, CELL * 3);
      g.fillRect(BOARD_X, BOARD_Y + CELL * i - 3, CELL * 3, 6);
    }

    for (let i = 0; i < 9; i++) {
      const x = BOARD_X + (i % 3) * CELL;
      const y = BOARD_Y + Math.floor(i / 3) * CELL;
      this.marks.push(this.add
        .text(x + CELL / 2, y + CELL / 2, '', { fontFamily: FONT, fontSize: '84px', fontStyle: 'bold' })
        .setOrigin(0.5));
      this.add.zone(x, y, CELL, CELL).setOrigin(0).setInteractive()
        .on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => this.onCell(i, p));
    }

    this.updateScore();
    this.ui.showDialog(TEXTS.spiritChallenge(), () => {
      this.skip = armSkip(this, this.ui, () => this.skipToWin());
      this.startRound();
    });
  }

  private startRound() {
    this.board = emptyBoard();
    for (const m of this.marks) m.setText('');
    // Перший хід по черзі: непарні раунди починає героїня.
    this.turn = this.round % 2 === 0 ? 'X' : 'O';
    this.round++;
    this.playing = true;
    this.showTurn();
    if (this.turn === 'O') this.time.delayedCall(700, () => this.spiritMove());
  }

  private onCell(i: number, pointer: Phaser.Input.Pointer) {
    if (this.ui.dialogOpen || pointer.downTime === this.ui.consumedDownTime) return;
    if (!this.playing || this.turn !== 'X' || this.board[i]) return;
    this.place(i, 'X');
    if (this.playing) this.time.delayedCall(600, () => this.spiritMove());
  }

  private spiritMove() {
    if (!this.playing || this.turn !== 'O') return;
    this.place(aiMove(this.board, 'O'), 'O');
  }

  private place(i: number, mark: Mark) {
    this.board[i] = mark;
    sfx(this, 'mark');
    this.marks[i].setText(mark).setColor(COLOR[mark]).setScale(0.3);
    this.tweens.add({ targets: this.marks[i], scale: 1, duration: 150, ease: 'Back.easeOut' });

    const result = winner(this.board);
    if (!result) {
      this.turn = mark === 'X' ? 'O' : 'X';
      this.showTurn();
      return;
    }

    this.playing = false;
    if (result === 'draw') {
      this.status.setText(TEXTS.tttDraw);
    } else {
      this.wins[result]++;
      this.updateScore();
      this.status.setText(result === 'X' ? TEXTS.tttRoundWon : TEXTS.tttRoundLost);
    }

    const champion = (['X', 'O'] as Mark[]).find((m) => this.wins[m] >= WINS_NEEDED);
    if (champion) this.time.delayedCall(1000, () => this.finish(champion === 'X'));
    else this.time.delayedCall(1300, () => this.startRound());
  }

  /** Кнопка «Пропустити»: Дух здається одразу. */
  private skipToWin() {
    // Скасовує відкладені хід Духа, новий раунд чи оголошення поразки.
    this.time.removeAllEvents();
    this.playing = false;
    this.wins.X = WINS_NEEDED;
    this.updateScore();
    this.finish(true);
  }

  private finish(won: boolean) {
    this.skip?.cancel();
    this.status.setText(won ? TEXTS.tttVictory : TEXTS.tttDefeat).setFontSize(34);
    sfx(this, won ? 'win' : 'fail');
    this.time.delayedCall(1100, () => {
      this.registry.set(DUEL_RESULT, won ? 'win' : 'lose');
      this.scene.stop();
      if (this.scene.isSleeping('PostDoor')) this.scene.wake('PostDoor');
      else this.scene.start('PostDoor');
    });
  }

  private showTurn() {
    this.status.setText(this.turn === 'X' ? TEXTS.tttYourTurn : TEXTS.tttSpiritTurn);
  }

  private updateScore() {
    this.score.setText(TEXTS.tttScore(this.wins.X, this.wins.O));
  }
}
