import type { CSSProperties } from 'react';
import { SIGIL_META } from '../../config/sigils';
import type { SigilKey } from '../../content/types';

export function Sigil({ sigil, size = 28 }: { sigil: SigilKey; size?: number }) {
  const m = SIGIL_META[sigil] ?? SIGIL_META.sun;
  return (
    <span
      className="sigil"
      style={{ ['--c' as string]: m.color, width: size, height: size, fontSize: size * 0.56 } as CSSProperties}
      title={m.name}
      aria-hidden="true"
    >
      {/* U+FE0E 强制文本样式，避免被渲染成 emoji */}
      {m.glyph}
      {'\uFE0E'}
    </span>
  );
}
