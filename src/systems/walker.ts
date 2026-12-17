import type Phaser from 'phaser';

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Рух персонажа по прямій до точки тапу — для сцен без сітки тайлів. */
export class Walker {
  private target?: { x: number; y: number };
  private onArrive?: () => void;

  constructor(
    private hero: Phaser.GameObjects.Container,
    private speed: number,
    private scale: number,
    private bounds: Bounds,
  ) {}

  /** Іде до точки (у межах bounds); onArrive викликається після прибуття. */
  walkTo(x: number, y: number, onArrive?: () => void) {
    const b = this.bounds;
    this.target = { x: Math.min(Math.max(x, b.left), b.right), y: Math.min(Math.max(y, b.top), b.bottom) };
    this.onArrive = onArrive;
  }

  update(delta: number) {
    if (!this.target) return;
    const step = (this.speed * delta) / 1000;
    const dx = this.target.x - this.hero.x;
    const dy = this.target.y - this.hero.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 1) this.hero.setScale(dx < 0 ? -this.scale : this.scale, this.scale);

    if (dist <= step) {
      this.hero.setPosition(this.target.x, this.target.y);
      this.target = undefined;
      const arrive = this.onArrive;
      this.onArrive = undefined;
      arrive?.();
    } else {
      this.hero.x += (dx / dist) * step;
      this.hero.y += (dy / dist) * step;
    }
    this.hero.setDepth(this.hero.y);
  }
}
