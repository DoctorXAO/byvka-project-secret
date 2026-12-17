import type Phaser from 'phaser';

/** Кроки сюжету по порядку. Нові етапи додаються сюди. */
export type QuestId = 'goKitchen' | 'makeCoffee' | 'washUp' | 'goOutside' | 'toPost' | 'beatSpirit' | 'enterPost'
  | 'getParcels' | 'openParcel' | 'done';

export const QUEST_TEXT: Record<QuestId, string> = {
  goKitchen: 'Потрібно піти на кухню і зробити каву',
  makeCoffee: 'Чашка знайдена! Зробити каву',
  washUp: 'Піти у ванну і вмитися',
  goOutside: 'Одягнутися і вийти на вулицю',
  toPost: 'Пройти крізь заметіль до Deutsche Post Filiale 566',
  beatSpirit: 'Перемогти Злого Духа Перешкод у хрестики-нулики',
  enterPost: 'Зайти у Deutsche Post Filiale 566',
  getParcels: 'Показати штрихкод і отримати посилки',
  openParcel: 'Відкрити третю посилку',
  done: 'З Днем Народження!',
};

const KEY = 'quest';
/** Подія реєстру Phaser, яку слухає UI. */
export const QUEST_CHANGED = `changedata-${KEY}`;

export const getQuest = (scene: Phaser.Scene): QuestId => scene.registry.get(KEY);
export const setQuest = (scene: Phaser.Scene, id: QuestId) => scene.registry.set(KEY, id);

/** Завершує міні-гру: ставить наступне завдання і повертає героїню в кімнату. */
export function returnToRoom(scene: Phaser.Scene, next: QuestId) {
  setQuest(scene, next);
  scene.scene.stop();
  if (scene.scene.isSleeping('Room')) scene.scene.wake('Room');
  else scene.scene.start('Room');
}
