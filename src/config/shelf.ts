import type { ShelfKind, ShelfStatus } from '../content/types';

export const SHELF_KIND: Record<ShelfKind, { label: string; latin: string; color: string }> = {
  book: { label: '书', latin: 'Liber', color: '#e9bd5e' },
  film: { label: '影', latin: 'Lumen', color: '#ef8456' },
  music: { label: '音', latin: 'Sonus', color: '#72e0b9' },
};

export const SHELF_STATUS: Record<ShelfStatus, string> = { done: '已抵达', doing: '航行中', want: '待观测' };
