import Phaser from 'phaser';
import { TEXTS, type Line } from '../data/texts';
import { sfx, soundscape } from '../systems/audio';
import {
  HERO_LAYERS, OLHA_LAYERS, POTUZHNICH_LAYERS, SERHII_LAYERS, makeCharacter,
} from '../systems/characters';
import { setQuest } from '../systems/quests';
import { TEX } from './BootScene';
import type { UIScene } from './UIScene';

const FONT = '"Courier New", Courier, monospace';
const W = 640;
const H = 480;
const CONFETTI = [0xff6fb5, 0xffd23f, 0x4aa3ff, 0x5fd06a, 0xa64ac9];
/** Швидкість прокручування титрів, пікселів за секунду. */
const CREDITS_SPEED = 38;

/** Відкриті посилки в кутку вечірньої сцени. */
const PARCELS: [number, number][] = [[36, 288], [84, 298]];
/** Подарунки в порядку показу: з якої посилки дістається і де лишається. */
const GIFTS: { tex: string; parcel: 0 | 1; rest: [number, number]; scale: number; bounce?: boolean }[] = [
  { tex: TEX.toblerone, parcel: 0, rest: [130, 306], scale: 3 },
  { tex: TEX.ferrero, parcel: 0, rest: [182, 312], scale: 3 },
  { tex: TEX.merci, parcel: 1, rest: [234, 308], scale: 3 },
  { tex: TEX.flowers, parcel: 1, rest: [528, 152], scale: 4, bounce: true },
];

/** Фінальна кат-сцена: третя посилка, вечір на дивані, титри. Керування — лише тап «далі». */
export class FinaleScene extends Phaser.Scene {
  private ui!: UIScene;
  /** Етап кат-сцени — для налагодження й автотестів. */
  stage: 'parcel' | 'evening' | 'credits' | 'end' = 'parcel';

  constructor() {
    super('Finale');
  }

  create() {
    this.ui = this.scene.get('UI') as UIScene;
    this.scene.bringToTop('UI');
    soundscape(this, 'christmas');
    this.ui.setQuestVisible(false);
    this.stage = 'parcel';
    this.cameras.main.setBackgroundColor(0xfff3c4).fadeIn(500);
    this.parcelAct();
  }

  /** Дія 1: посилка «Відкрий мене зараз». */
  private parcelAct() {
    const act = this.add.container(0, 0);
    const floor = this.add.rectangle(0, 330, W, H - 330, 0xd9d4ca).setOrigin(0);
    const hero = makeCharacter(this, 250, 300, HERO_LAYERS).setScale(7);
    const parcel = this.add.image(400, 300, TEX.parcel).setScale(7);
    act.add([floor, hero, parcel]);

    this.ui.showDialog(TEXTS.finaleOpen(), () => {
      this.tweens.add({
        targets: parcel,
        angle: { from: -8, to: 8 },
        duration: 70,
        yoyo: true,
        repeat: 9,
        onComplete: () => {
          parcel.setAngle(0).setTexture(TEX.parcelOpen);
          this.cameras.main.flash(200, 255, 255, 255);
          sfx(this, 'win');
          this.jumpOut(act, hero, parcel);
        },
      });
    });
  }

  private jumpOut(act: Phaser.GameObjects.Container, hero: Phaser.GameObjects.Container, parcel: Phaser.GameObjects.Image) {
    const guy = makeCharacter(this, parcel.x, parcel.y - 20, POTUZHNICH_LAYERS).setScale(6);
    act.add(guy);
    const headY = hero.y - 92;

    // Вилітає вгору, перекидається і падає героїні на голову.
    this.tweens.chain({
      targets: guy,
      tweens: [
        { x: 330, y: 60, angle: 360, duration: 550, ease: 'Quad.easeOut' },
        { x: hero.x, y: headY, angle: 720, duration: 450, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        guy.setAngle(0);
        this.cameras.main.shake(200, 0.01);
        // Кусає за голову
        this.tweens.add({ targets: guy, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: hero, x: hero.x + 4, duration: 60, yoyo: true, repeat: -1 });
        this.celebrate(act);
      },
    });
  }

  private celebrate(act: Phaser.GameObjects.Container) {
    const confetti = this.add.particles(0, 0, TEX.pixel, {
      x: { min: 0, max: W },
      y: -6,
      speedY: { min: 90, max: 200 },
      speedX: { min: -40, max: 40 },
      scale: { min: 4, max: 7 },
      rotate: { min: 0, max: 360 },
      tint: CONFETTI,
      lifespan: 4500,
      frequency: 30,
    });
    const shout = this.add
      .text(W / 2, 70, TEXTS.finaleShout, { fontFamily: FONT, fontSize: '40px', fontStyle: 'bold', color: '#ff6fb5', stroke: '#ffffff', strokeThickness: 8 })
      .setOrigin(0.5)
      .setScale(0);
    this.tweens.add({ targets: shout, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.tweens.add({ targets: shout, angle: { from: -3, to: 3 }, duration: 500, yoyo: true, repeat: -1 });
    act.add([confetti, shout]);

    this.time.delayedCall(1200, () => this.ui.showDialog(TEXTS.finaleBite(), () => {
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.tweens.killAll();
        act.destroy();
        this.eveningAct();
      }).fadeOut(700);
    }));
  }

  /** Дія 2: вечір у спальні, усі разом на дивані. */
  private eveningAct() {
    this.stage = 'evening';
    this.cameras.main.setBackgroundColor(0x000000).fadeIn(900);
    const g = this.add.graphics();

    // Стіна, підлога, плінтус
    g.fillStyle(0xe9d9c2).fillRect(0, 0, W, 270);
    g.fillStyle(0xb5874f).fillRect(0, 270, W, H - 270);
    g.fillStyle(0xcdb596).fillRect(0, 262, W, 8);
    // Вікно зі снігом
    g.fillStyle(0x8b6b4a).fillRect(44, 44, 148, 108);
    g.fillStyle(0x27345a).fillRect(52, 52, 132, 92);
    this.add.particles(0, 0, TEX.pixel, {
      x: { min: 54, max: 182 },
      y: 54,
      speedY: { min: 25, max: 45 },
      scale: 2,
      lifespan: 2000,
      frequency: 70,
      advance: 2000,
    });
    this.add.rectangle(118, 98, 6, 92, 0x8b6b4a);
    // Гірлянда
    CONFETTI.concat(CONFETTI, CONFETTI).forEach((color, i) => {
      const bulb = this.add.circle(24 + i * 42, 18 + (i % 2) * 8, 5, color);
      this.tweens.add({ targets: bulb, alpha: 0.35, duration: 500 + (i % 3) * 200, yoyo: true, repeat: -1 });
    });
    // Стіл
    g.fillStyle(0x8a5f3c).fillRect(452, 196, 8, 78).fillRect(596, 196, 8, 78);
    g.fillStyle(0xb5835a).fillRect(440, 184, 176, 14);
    // Диван
    g.fillStyle(0x2f7d50).fillRect(112, 176, 316, 96);
    g.fillStyle(0x3f9a63).fillRect(124, 236, 292, 44);
    g.fillStyle(0x276b44).fillRect(100, 204, 28, 86).fillRect(412, 204, 28, 86);

    // Ольга, героїня, Потужніч, Сергій
    [OLHA_LAYERS, HERO_LAYERS, POTUZHNICH_LAYERS, SERHII_LAYERS].forEach((layers, i) => {
      makeCharacter(this, 162 + i * 72, 236, layers).setScale(4);
    });
    // Плед на колінах і мерехтіння екрана
    this.add.graphics().fillStyle(0x3f9a63).fillRect(124, 258, 292, 22);
    const tv = this.add.rectangle(100, 150, 340, 140, 0x9fc4ff, 0.12).setOrigin(0);
    this.tweens.add({ targets: tv, alpha: 0.03, duration: 260, yoyo: true, repeat: -1, ease: 'Stepped' });

    // Куток: дві відкриті посилки; подарунки з них дістаються по черзі
    this.add.image(PARCELS[0][0], PARCELS[0][1], TEX.parcelOpen).setScale(3);
    this.add.image(PARCELS[1][0], PARCELS[1][1], TEX.parcelOpen).setScale(3);

    this.time.delayedCall(1200, () => this.ui.showDialog(TEXTS.finaleEvening(), () => this.showGift(TEXTS.finaleGifts(), 0)));
  }

  /** Подарунок вистрибує з посилки, зависає великим планом на час опису й летить на своє місце. */
  private showGift(texts: Line[][], index: number) {
    const gift = GIFTS[index];
    if (!gift) {
      this.credits();
      return;
    }
    const [fromX, fromY] = PARCELS[gift.parcel];
    const img = this.add.image(fromX, fromY - 10, gift.tex).setScale(1).setAlpha(0).setDepth(10);
    sfx(this, 'ok');
    this.tweens.add({
      targets: img,
      x: W / 2,
      y: 170,
      scale: 10,
      alpha: 1,
      duration: 650,
      ease: 'Back.easeOut',
      onComplete: () => {
        // Без повороту: він рве піксельний спрайт на смуги
        const sway = this.tweens.add({ targets: img, y: img.y - 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.ui.showDialog(texts[index], () => {
          sway.stop();
          this.tweens.add({
            targets: img,
            x: gift.rest[0],
            y: gift.rest[1],
            scale: gift.scale,
            duration: 600,
            ease: gift.bounce ? 'Bounce.easeOut' : 'Quad.easeInOut',
            onComplete: () => {
              img.setDepth(0);
              this.time.delayedCall(250, () => this.showGift(texts, index + 1));
            },
          });
        });
      },
    });
  }

  /** Дія 3: титри поверх затемненої сцени. */
  private credits() {
    this.stage = 'credits';
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0);
    this.tweens.add({ targets: shade, fillAlpha: 0.82, duration: 900 });

    const lines: Phaser.GameObjects.Text[] = [];
    let y = 0;
    const add = (text: string, size: number, color: string, gap: number) => {
      const t = this.add
        .text(W / 2, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', wordWrap: { width: 520 }, lineSpacing: 4 })
        .setOrigin(0.5, 0);
      lines.push(t);
      y += t.height + gap;
    };

    add(TEXTS.creditsTitle, 34, '#ff9ccb', 48);
    for (const [role, name] of TEXTS.credits()) {
      add(role, 16, '#ffd23f', 6);
      add(name, 20, '#ffffff', 34);
    }
    const scroll = this.add.container(0, H + 10, lines);

    this.tweens.add({
      targets: scroll,
      y: -y,
      duration: ((H + 10 + y) / CREDITS_SPEED) * 1000,
      onComplete: () => {
        this.stage = 'end';
        setQuest(this, 'done');
        const end = this.add
          .text(W / 2, H / 2, `${TEXTS.creditsTitle}\n\n${TEXTS.creditsEnd}`, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ff9ccb', align: 'center' })
          .setOrigin(0.5)
          .setAlpha(0);
        this.tweens.add({ targets: end, alpha: 1, duration: 1200 });
        const again = this.add
          .text(W / 2, H - 50, TEXTS.playAgain, { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
          .setOrigin(0.5)
          .setAlpha(0);
        this.tweens.add({ targets: again, alpha: 0.8, duration: 1200, delay: 1500 });
        this.time.delayedCall(1500, () => this.input.once(Phaser.Input.Events.POINTER_DOWN, () => window.location.reload()));
      },
    });
  }
}
