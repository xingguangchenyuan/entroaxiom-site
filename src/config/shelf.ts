import type { ShelfKind, ShelfStatus } from '../content/types';

export const SHELF_KIND: Record<ShelfKind, { label: string; latin: string; color: string }> = {
  book: { label: '书', latin: 'Liber', color: 'var(--sol-ink)' },
  film: { label: '影', latin: 'Lumen', color: 'var(--ember-ink)' },
  music: { label: '音', latin: 'Sonus', color: 'var(--aurora-ink)' },
};

export const SHELF_STATUS: Record<ShelfStatus, string> = { done: '已抵达', doing: '航行中', want: '待观测' };
