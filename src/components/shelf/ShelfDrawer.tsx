import { useRef, useState, type CSSProperties } from 'react';
import type { ShelfItem, ShelfKind } from '../../content/types';
import { copy } from '../../config/site';
import { SHELF_KIND, SHELF_STATUS } from '../../config/shelf';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { Stars } from './Stars';
import { FavoriteButton } from '../reading/FavoriteButton';
import { IconBook, IconClose, IconDisc, IconExternal, IconFilm } from '../ui/Icons';

export function KindIcon({ kind, size = 16 }: { kind: ShelfKind; size?: number }) {
  return kind === 'book' ? <IconBook size={size} /> : kind === 'film' ? <IconFilm size={size} /> : <IconDisc size={size} />;
}

/** 由标题生成稳定的“星云封面”参数（无封面图时使用） */
function coverSeed(title: string): { a: number; b: number; x: number; y: number } {
  let h = 2166136261;
  for (const ch of title) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return { a: h % 360, b: (h >>> 9) % 360, x: 20 + ((h >>> 3) % 60), y: 20 + ((h >>> 13) % 60) };
}

export function Cover({ item }: { item: ShelfItem }) {
  const s = coverSeed(item.title);
  const style = {
    ['--ca' as string]: `hsl(${s.a} 49% 68%)`,
    ['--cb' as string]: `hsl(${s.b} 42% 28%)`,
    ['--cx' as string]: `${s.x}%`,
    ['--cy' as string]: `${s.y}%`,
  } as CSSProperties;
  // 封面图加载失败（文件被删、地址不对、或后台漏转换）时退回“星云封面”，
  // 不要留一个破图占位 —— 卡片视图和抽屉里都会用到这个组件
  const [brokenCover, setBrokenCover] = useState<string>();
  const showImage = !!item.cover && item.cover !== brokenCover;
  return (
    <span className={`cover cover--${item.kind}${showImage ? '' : ' cover--fallback'}`} style={style} aria-hidden="true">
      {showImage ? (
        <img src={item.cover} alt="" loading="lazy" decoding="async" onError={() => setBrokenCover(item.cover)} />
      ) : (
        <>
          <span className="cover__planet" />
          {item.kind !== 'music' && <span className="cover__title display">{item.title}</span>}
        </>
      )}
    </span>
  );
}

export function ShelfDrawer({ item, onClose }: { item: ShelfItem; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useBodyScrollLock(true);
  useFocusTrap(true, ref, { onEscape: onClose });
  const k = SHELF_KIND[item.kind];
  return (
    <div className="drawer" role="presentation">
      <button type="button" className="drawer__scrim" data-overlay-scrim aria-label={copy.close} onClick={onClose} />
      <div className="drawer__panel" ref={ref} role="dialog" aria-modal="true" aria-labelledby="drawer-title" style={{ ['--c' as string]: k.color } as CSSProperties}>
        <button type="button" className="drawer__close" onClick={onClose} aria-label={copy.close}>
          <IconClose size={18} />
        </button>
        <Cover item={item} />
        <p className="latin drawer__latin">{k.latin} · {SHELF_STATUS[item.status]}</p>
        <h2 id="drawer-title" className="drawer__title display">{item.title}</h2>
        <p className="drawer__creator">
          {item.creator}
          {item.year && <span className="readout"> · {item.year}</span>}
        </p>
        {item.rating != null && <Stars value={item.rating} size={18} />}
        {item.quote && <blockquote className="drawer__quote">{item.quote}</blockquote>}
        {item.review && <p className="drawer__review">{item.review}</p>}
        {(item.tags?.length ?? 0) > 0 && (
          <p className="drawer__tags">{item.tags!.map((t) => <span key={t} className="tag">{t}</span>)}</p>
        )}
        {item.date && <p className="readout drawer__date">记于 {item.date}</p>}
        <div className="drawer__actions">
          <FavoriteButton type="shelf" id={item.id} />
          {item.link && (
            <a className="text-action" href={item.link} target="_blank" rel="noreferrer noopener">
              外部链接 <IconExternal size={14} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
