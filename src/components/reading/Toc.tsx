import { useEffect, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { createPortal } from 'react-dom';
import { copy } from '../../config/site';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { Heading } from './Markdown';

interface Props {
  headings: Heading[];
}

/**
 * 阅读目录
 *  - 标题数 ≥ 3 才显示，不足则不渲染；
 *  - 桌面：正文右侧 sticky，随滚动高亮当前章节（IntersectionObserver）；
 *  - 窄屏：目录入口跟随顶栏收起，给正文留出完整的阅读宽度；
 *  - 点击使用平滑滚动并更新地址栏 hash（减少动态效果时直接跳转）。
 */
export function Toc({ headings }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);
  const reduced = usePrefersReducedMotion();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const narrow = window.matchMedia('(max-width: 1080px)');
    const close = () => setOpen(false);
    if (!narrow.matches) return close();
    narrow.addEventListener('change', close);
    return () => narrow.removeEventListener('change', close);
  }, [open]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const els = headings.map((h) => document.getElementById(h.id)).filter((e): e is HTMLElement => !!e);
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        const first = headings.find((h) => visible.has(h.id));
        if (first) setActive(first.id);
      },
      { rootMargin: '-90px 0px -65% 0px', threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [headings]);

  const navSlot = document.getElementById('nav-toc');

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(history.state, '', `#${id}`);
    setActive(id);
    setOpen(false);
  };

  const list = (
    <ul className="toc__list">
      {headings.map((h) => (
        <li key={h.id} className={h.level === 3 ? 'toc__sub' : undefined}>
          <a href={`#${h.id}`} onClick={(e) => go(e, h.id)} aria-current={active === h.id ? 'true' : undefined}>
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <nav className="toc toc--desktop" aria-label={copy.toc.label}>
        <p className="toc__title">{copy.toc.label}</p>
        {list}
      </nav>
      {navSlot && createPortal(
        <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
          <Popover.Trigger className="nav__tool toc__toggle">{copy.toc.label}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="toc__sheet"
              data-hue="glacier"
              aria-label={copy.toc.label}
              aria-modal="false"
              align="end"
              sideOffset={12}
              collisionPadding={10}
              loopFocus={false}
              onCloseAutoFocus={(event) => {
                // 选中章节后，下一次 Tab 应从正文继续。
                if (document.activeElement !== document.body) event.preventDefault();
              }}
              onOpenAutoFocus={(event) => {
                const sheet = event.currentTarget as HTMLElement;
                const current = sheet.querySelector<HTMLElement>('a[aria-current]') ?? sheet.querySelector('a');
                event.preventDefault();
                current?.focus();
              }}
            >
              <nav aria-label={copy.toc.label}>{list}</nav>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>,
        navSlot,
      )}
    </>
  );
}
