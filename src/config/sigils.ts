import type { SigilKey } from '../content/types';

/** 留言与会员头像共用的七个行星符号。 */
export const SIGIL_META: Record<SigilKey, { glyph: string; name: string; color: string }> = {
  sun: { glyph: '☉', name: '太阳', color: '#e9bd5e' },
  moon: { glyph: '☽', name: '月亮', color: '#d4f3f7' },
  mercury: { glyph: '☿', name: '水星', color: '#9fd6e0' },
  venus: { glyph: '♀', name: '金星', color: '#f2a7c3' },
  mars: { glyph: '♂', name: '火星', color: '#ef8456' },
  jupiter: { glyph: '♃', name: '木星', color: '#ab93ff' },
  saturn: { glyph: '♄', name: '土星', color: '#72e0b9' },
};

export const SIGIL_KEYS = Object.keys(SIGIL_META) as SigilKey[];
