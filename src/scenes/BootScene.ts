import Phaser from 'phaser';
import { ROOMS, type RoomId } from '../data/rooms';
import { QUEST_TEXT, setQuest, type QuestId } from '../systems/quests';

/** Ключі текстур — в одному місці, щоб легко замінити графіку. */
export const TEX = {
  indoor: 'indoor',
  chars: 'chars',
  pixel: 'pixel',
  cup: 'cup',
  fridge: 'fridge',
} as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const sheet = { frameWidth: 16, frameHeight: 16, spacing: 1 };
    this.load.spritesheet(TEX.indoor, 'assets/indoor.png', sheet);
    this.load.spritesheet(TEX.chars, 'assets/chars.png', sheet);
  }

  create() {
    this.makeTextures();
    // Параметри для розробки: ?scene=cups|faucet|street, ?quest=washUp, ?room=bathroom
    const params = new URLSearchParams(location.search);
    const quest = params.get('quest');
    setQuest(this, quest && quest in QUEST_TEXT ? (quest as QuestId) : 'goKitchen');

    const scene = { cups: 'Cups', faucet: 'Faucet', street: 'Street' }[params.get('scene') ?? ''] ?? 'Room';
    const room = params.get('room');
    this.scene.launch('UI');
    this.scene.start(scene, room && room in ROOMS ? { room, spawn: ROOMS[room as RoomId].debugSpawn } : undefined);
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

    g.destroy();
  }
}
