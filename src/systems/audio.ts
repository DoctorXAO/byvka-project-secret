import Phaser from 'phaser';

export type MusicKey = 'calm' | 'tense' | 'battle' | 'christmas';
export type AmbienceKey = 'blizzard' | 'water';
export type SfxKey =
  | 'doorOpen' | 'doorClose' | 'catch' | 'fail' | 'ok' | 'win' | 'dodge' | 'hit' | 'click' | 'mark';

/** Усі звукові файли лежать у public/assets/audio/<ключ>.mp3. */
export const AUDIO_KEYS: (MusicKey | AmbienceKey | SfxKey)[] = [
  'calm', 'tense', 'battle', 'christmas', 'blizzard', 'water',
  'doorOpen', 'doorClose', 'catch', 'fail', 'ok', 'win', 'dodge', 'hit', 'click', 'mark',
];

const FADE_MS = 500;
const VOLUME = { music: 0.4, ambience: 0.5, sfx: 0.7 };
const MUTE_KEY = 'muted';

type Loop = Phaser.Sound.WebAudioSound;
interface Channel {
  key: string | null;
  sound?: Loop;
}

// Стан живе поза сценами: музика не має перериватися при зміні сцени.
const channels: Record<'music' | 'ambience', Channel> = { music: { key: null }, ambience: { key: null } };
const fades = new WeakMap<Loop, () => void>();

function fade(game: Phaser.Game, sound: Loop, to: number, done?: () => void) {
  fades.get(sound)?.();
  const from = sound.volume;
  let elapsed = 0;
  const step = (_time: number, delta: number) => {
    elapsed += delta;
    const k = Math.min(elapsed / FADE_MS, 1);
    sound.setVolume(from + (to - from) * k);
    if (k >= 1) {
      stop();
      done?.();
    }
  };
  const stop = () => game.events.off(Phaser.Core.Events.STEP, step);
  fades.set(sound, stop);
  game.events.on(Phaser.Core.Events.STEP, step);
}

function switchTo(scene: Phaser.Scene, channel: Channel, key: string | null, volume: number) {
  if (channel.key === key) return;
  const old = channel.sound;
  channel.key = key;
  channel.sound = undefined;
  if (old) fade(scene.game, old, 0, () => old.destroy());
  if (!key) return;

  const sound = scene.sound.add(key, { loop: true, volume: 0 }) as Loop;
  sound.play();
  channel.sound = sound;
  fade(scene.game, sound, volume);
}

/** Задає фон сцени: музику і (за потреби) зациклений шум. Те, що вже грає, не перезапускається. */
export function soundscape(scene: Phaser.Scene, music: MusicKey | null, ambience: AmbienceKey | null = null) {
  switchTo(scene, channels.music, music, VOLUME.music);
  switchTo(scene, channels.ambience, ambience, VOLUME.ambience);
}

export function sfx(scene: Phaser.Scene, key: SfxKey) {
  scene.sound.play(key, { volume: VOLUME.sfx });
}

export function isMuted(): boolean {
  return localStorage.getItem(MUTE_KEY) === '1';
}

/** Застосовує збережене налаштування звуку (викликається один раз при старті). */
export function applyMute(scene: Phaser.Scene) {
  scene.sound.mute = isMuted();
}

export function toggleMute(scene: Phaser.Scene): boolean {
  const muted = !isMuted();
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  scene.sound.mute = muted;
  return muted;
}
