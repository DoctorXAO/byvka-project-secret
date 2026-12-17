import type Phaser from 'phaser';

/** Кроки сюжету по порядку. Нові етапи додаються сюди. */
export type QuestId = 'goKitchen' | 'makeCoffee';

export const QUEST_TEXT: Record<QuestId, string> = {
  goKitchen: 'Потрібно піти на кухню і зробити каву',
  makeCoffee: 'Чашка знайдена! Зробити каву',
};

const KEY = 'quest';
/** Подія реєстру Phaser, яку слухає UI. */
export const QUEST_CHANGED = `changedata-${KEY}`;

export const getQuest = (scene: Phaser.Scene): QuestId => scene.registry.get(KEY);
export const setQuest = (scene: Phaser.Scene, id: QuestId) => scene.registry.set(KEY, id);
