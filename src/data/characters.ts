/** Шар спрайта: номер кадру chars.png або кадр із перефарбуванням (для білих речей). */
export type Layer = number | { frame: number; tint: number };

const WHITE_SHIRT = 228;

// Шари знизу вгору: тіло, штани, одяг, волосся.
export const HERO_LAYERS: Layer[] = [1, 381, 15, 20];
export const OLHA_LAYERS: Layer[] = [0, 327, 11, 236];
export const SERHII_LAYERS: Layer[] = [1, 57, 285, 239];
/** Працівниця пошти — у жовтій формі. */
export const WORKER_LAYERS: Layer[] = [0, 3, { frame: WHITE_SHIRT, tint: 0xffcc00 }, 24];
/** Найпотужніший Потужніч Потужносвіту: чорні штани, синя куртка, чорне волосся. */
export const POTUZHNICH_LAYERS: Layer[] = [1, 3, { frame: WHITE_SHIRT, tint: 0x3d6bff }, 349];
