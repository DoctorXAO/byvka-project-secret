import Phaser from 'phaser';
import { ROOMS, type RoomId } from '../data/rooms';
import { AUDIO_KEYS, applyMute } from '../systems/audio';
import { QUEST_TEXT, setQuest, type QuestId } from '../systems/quests';

/** Ключі текстур — в одному місці, щоб легко замінити графіку. */
export const TEX = {
  indoor: 'indoor',
  chars: 'chars',
  pixel: 'pixel',
  cup: 'cup',
  fridge: 'fridge',
  park: 'park',
  tree: 'tree',
  bench: 'bench',
  snowball: 'snowball',
  spirit: 'spirit',
  parcel: 'parcel',
  parcelOpen: 'parcelOpen',
  candy: 'candy',
  flowers: 'flowers',
} as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const sheet = { frameWidth: 16, frameHeight: 16, spacing: 1 };
    this.load.spritesheet(TEX.indoor, 'assets/indoor.png', sheet);
    this.load.spritesheet(TEX.chars, 'assets/chars.png', sheet);
    for (const key of AUDIO_KEYS) this.load.audio(key, `assets/audio/${key}.mp3`);

    // Смужка завантаження
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, 304, 20, 0x000000, 0).setStrokeStyle(2, 0xff9ccb);
    const bar = this.add.rectangle(width / 2 - 148, height / 2, 296, 12, 0xff9ccb).setOrigin(0, 0.5).setScale(0, 1);
    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => bar.setScale(value, 1));
  }

  create() {
    this.makeTextures();
    applyMute(this);
    // Параметри для розробки: ?scene=cups|faucet|park|postdoor|ttt|postoffice|scanner|finale, ?quest=washUp, ?room=bathroom
    const params = new URLSearchParams(location.search);
    const quest = params.get('quest');
    setQuest(this, quest && quest in QUEST_TEXT ? (quest as QuestId) : 'goKitchen');

    const scene = {
      cups: 'Cups', faucet: 'Faucet', park: 'Park', postdoor: 'PostDoor', ttt: 'TicTacToe',
      postoffice: 'PostOffice', scanner: 'Scanner', finale: 'Finale',
    }[params.get('scene') ?? ''] ?? 'Room';
    const room = params.get('room');
    this.scene.launch('UI');
    // Без параметрів розробки гра починається з титульного екрана.
    const debug = ['scene', 'quest', 'room'].some((key) => params.has(key));
    this.scene.start(debug ? scene : 'Title', room && room in ROOMS ? { room, spawn: ROOMS[room as RoomId].debugSpawn } : undefined);
  }

  private makeTextures() {
    const g = this.make.graphics({}, false);

    g.fillStyle(0xffffff).fillRect(0, 0, 1, 1);
    g.generateTexture(TEX.pixel, 1, 1);

    // Біла чашка 16×16 — фарбується через tint.
    g.clear();
    g.fillStyle(0xffffff).fillRect(2, 3, 9, 11);
    g.fillRect(11, 5, 3, 1).fillRect(13, 5, 1, 6).fillRect(11, 10, 3, 1);
    g.fillStyle(0xd0d0d0).fillRect(9, 5, 2, 9).fillRect(2, 13, 9, 1);
    g.fillStyle(0x8a8a8a).fillRect(3, 3, 7, 1);
    g.generateTexture(TEX.cup, 16, 16);

    // Холодильник 16×32 (у паку його половина обрізана).
    g.clear();
    g.fillStyle(0x8a9096).fillRect(1, 1, 14, 31);
    g.fillStyle(0xdfe3e6).fillRect(2, 2, 12, 29);
    g.fillStyle(0xf4f6f7).fillRect(2, 2, 12, 2);
    g.fillStyle(0x8a9096).fillRect(2, 12, 12, 1);
    g.fillStyle(0x5d646b).fillRect(11, 6, 1, 4).fillRect(11, 15, 1, 6);
    g.generateTexture(TEX.fridge, 16, 32);

    // Парк: смуга засніженої землі з доріжкою посередині (тайлиться по вертикалі).
    g.clear();
    g.fillStyle(0xeef3f8).fillRect(0, 0, 640, 96);
    g.fillStyle(0xdfe5ec).fillRect(170, 0, 300, 96);
    g.fillStyle(0xb9c4cf).fillRect(168, 0, 2, 96).fillRect(470, 0, 2, 96);
    g.fillStyle(0xd3dde7);
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 640, (i * 53) % 96, 3, 2);
    g.generateTexture(TEX.park, 640, 96);

    g.clear();
    g.fillStyle(0x6b4a30).fillRect(7, 18, 2, 6);
    g.fillStyle(0x2f6b4f).fillRect(6, 2, 4, 4).fillRect(4, 6, 8, 5).fillRect(2, 11, 12, 7);
    g.fillStyle(0xffffff).fillRect(6, 2, 4, 2).fillRect(4, 6, 8, 2).fillRect(2, 11, 12, 2);
    g.generateTexture(TEX.tree, 16, 24);

    g.clear();
    g.fillStyle(0x6b4a30).fillRect(2, 7, 2, 3).fillRect(20, 7, 2, 3);
    g.fillStyle(0x9a6f47).fillRect(0, 2, 24, 5);
    g.fillStyle(0x7a5536).fillRect(0, 4, 24, 1);
    g.fillStyle(0xffffff).fillRect(0, 1, 24, 2);
    g.generateTexture(TEX.bench, 24, 10);

    g.clear();
    g.fillStyle(0xb9d3e6).fillCircle(6, 6, 6);
    g.fillStyle(0xffffff).fillCircle(5, 5, 4.5);
    g.generateTexture(TEX.snowball, 12, 12);

    // Злий дух перешкод
    g.clear();
    g.fillStyle(0x7b4bd6).fillRect(4, 1, 8, 2).fillRect(2, 3, 12, 10);
    g.fillRect(2, 13, 3, 2).fillRect(6, 13, 4, 3).fillRect(11, 13, 3, 2);
    g.fillStyle(0x5a34a8).fillRect(12, 4, 2, 9);
    g.fillStyle(0xffe066).fillRect(5, 6, 2, 3).fillRect(9, 6, 2, 3);
    g.fillStyle(0x2a1657).fillRect(4, 4, 3, 1).fillRect(9, 4, 3, 1).fillRect(6, 10, 4, 1);
    g.generateTexture(TEX.spirit, 16, 16);

    // Посилка: закрита й відкрита
    g.clear();
    g.fillStyle(0xb5835a).fillRect(1, 4, 14, 11);
    g.fillStyle(0x8a5f3c).fillRect(1, 14, 14, 1).fillRect(14, 4, 1, 11);
    g.fillStyle(0xe6d2a8).fillRect(7, 4, 2, 11);
    g.fillStyle(0xffffff).fillRect(2, 8, 4, 3);
    g.generateTexture(TEX.parcel, 16, 16);

    g.clear();
    g.fillStyle(0xb5835a).fillRect(1, 6, 14, 9);
    g.fillStyle(0x3b2a1e).fillRect(2, 6, 12, 3);
    g.fillStyle(0xc4946a).fillRect(0, 3, 4, 3).fillRect(12, 3, 4, 3);
    g.fillStyle(0x8a5f3c).fillRect(1, 14, 14, 1);
    g.generateTexture(TEX.parcelOpen, 16, 16);

    // Пакет цукерок
    g.clear();
    g.fillStyle(0xff6fb5).fillRect(1, 3, 8, 9);
    g.fillStyle(0xffffff).fillRect(3, 0, 4, 3).fillRect(2, 6, 2, 2).fillRect(6, 8, 2, 2);
    g.fillStyle(0xd9488f).fillRect(3, 2, 4, 1);
    g.generateTexture(TEX.candy, 10, 12);

    // Пурпурні в'язані квіти у вазі
    g.clear();
    g.fillStyle(0x3f9a63).fillRect(3, 6, 1, 6).fillRect(7, 5, 1, 7).fillRect(11, 6, 1, 6);
    g.fillStyle(0xa64ac9).fillRect(1, 2, 5, 5).fillRect(5, 0, 5, 5).fillRect(9, 2, 5, 5);
    g.fillStyle(0xd9a6f2).fillRect(3, 4, 1, 1).fillRect(7, 2, 1, 1).fillRect(11, 4, 1, 1);
    g.fillStyle(0xe8dccb).fillRect(4, 11, 7, 5);
    g.generateTexture(TEX.flowers, 15, 16);

    g.destroy();
  }
}
