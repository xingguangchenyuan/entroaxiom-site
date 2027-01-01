import type { SigilKey } from '../content/types';

/** 留言与会员头像共用的七个行星符号。 */
export const SIGIL_META: Record<SigilKey, { glyph: string; name: string; color: string }> = {
  sun: { glyph: '☉', name: '太阳', color: 'var(--sol-ink)' },
  moon: { glyph: '☽', name: '月亮', color: 'var(--moon-ink)' },
  mercury: { glyph: '☿', name: '水星', color: 'var(--glacier-ink)' },
  venus: { glyph: '♀', name: '金星', color: 'var(--rose-ink)' },
  mars: { glyph: '♂', name: '火星', color: 'var(--ember-ink)' },
  jupiter: { glyph: '♃', name: '木星', color: 'var(--nebula-ink)' },
  saturn: { glyph: '♄', name: '土星', color: 'var(--aurora-ink)' },
};

export const SIGIL_KEYS = Object.keys(SIGIL_META) as SigilKey[];
