import { Injectable, signal } from '@angular/core';
import type { IconName } from '../shared/icon';

export interface IslandNote {
  id: number;
  text: string;
  /** shown when the island is tapped open */
  sub?: string;
  icon: IconName;
  tone: 'ok' | 'over' | 'info';
}

/** The two pieces of chrome every screen shares: the island at the top and the menu from the bottom. */
@Injectable({ providedIn: 'root' })
export class UiService {
  readonly island = signal<IslandNote | null>(null);
  readonly islandOpen = signal(false);
  readonly menuOpen = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;

  /** Shows a note in the island; it folds away by itself unless it was tapped open. */
  notify(note: Omit<IslandNote, 'id'>, ms = 3800): void {
    this.island.set({ ...note, id: ++this.seq });
    this.islandOpen.set(false);
    this.schedule(ms);
  }

  toggleIsland(): void {
    const open = !this.islandOpen();
    this.islandOpen.set(open);
    this.schedule(open ? 7000 : 2500);
  }

  hideIsland(): void {
    if (this.timer) clearTimeout(this.timer);
    this.islandOpen.set(false);
    this.island.set(null);
  }

  private schedule(ms: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.hideIsland(), ms);
  }
}
