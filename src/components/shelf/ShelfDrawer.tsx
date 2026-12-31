import { useState, type CSSProperties } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import type { ShelfItem, ShelfKind } from '../../content/types';
import { copy } from '../../config/site';
import { SHELF_KIND, SHELF_STATUS } from '../../config/shelf';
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

export function Cover({ item, reduced }: { item: ShelfItem; reduced: boolean }) {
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
    <motion.span
      className={`cover cover--${item.kind}${showImage ? '' : ' cover--fallback'}`}
      style={style}
      aria-hidden="true"
      layoutId={reduced ? undefined : `shelf-cover-${item.id}`}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      {showImage ? (
        <img src={item.cover} alt="" loading="lazy" decoding="async" onError={() => setBrokenCover(item.cover)} />
      ) : (
        <>
          <span className="cover__planet" />
          {item.kind !== 'music' && <span className="cover__title display">{item.title}</span>}
        </>
      )}
    </motion.span>
  );
}

interface DrawerProps {
  item?: ShelfItem;
  reduced: boolean;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export function ShelfDrawer({ item, reduced, onClose, onRestoreFocus }: DrawerProps) {
  return (
    <Dialog.Root
      open={!!item}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AnimatePresence initial={false}>
        {item && (
          <Dialog.Portal forceMount key="drawer">
            <Dialog.Overlay asChild>
              <motion.div
                className="drawer__scrim"
                layoutRoot
                layoutScroll
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.2 }}
              >
                <Dialog.Content
                  className="drawer__panel"
                  data-hue="nebula"
                  aria-modal="true"
                  style={{ ['--c' as string]: SHELF_KIND[item.kind].color } as CSSProperties}
                  onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (!document.activeElement?.closest('[role="dialog"]')) onRestoreFocus();
                  }}
                >
                  <DrawerDetails item={item} reduced={reduced} />
                </Dialog.Content>
              </motion.div>
            </Dialog.Overlay>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function DrawerDetails({ item, reduced }: { item: ShelfItem; reduced: boolean }) {
  const k = SHELF_KIND[item.kind];
  return (
    <>
      <Dialog.Close className="drawer__close" aria-label={copy.close}>
        <IconClose size={18} />
      </Dialog.Close>
      <Cover item={item} reduced={reduced} />
      <p className="latin drawer__latin">{k.latin} · {SHELF_STATUS[item.status]}</p>
      <Dialog.Title className="drawer__title display">{item.title}</Dialog.Title>
      <Dialog.Description className="drawer__creator">
        {item.creator}
        {item.year && <span className="readout"> · {item.year}</span>}
      </Dialog.Description>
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
    </>
  );
}
