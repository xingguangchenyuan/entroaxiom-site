import { useEffect, useRef, useState } from 'react';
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
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);
  const reduced = usePrefersReducedMotion();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const narrow = window.matchMedia('(max-width: 1080px)');
    const close = () => setOpen(false);
    if (!narrow.matches) return close();
    const closeOutside = (event: Event) => {
      if (event.target instanceof Element && !event.target.closest('#nav-toc')) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      toggleRef.current?.focus({ preventScroll: true });
    };
    narrow.addEventListener('change', close);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      narrow.removeEventListener('change', close);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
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
    if (open) toggleRef.current?.focus({ preventScroll: true });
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
        <>
          <button
            type="button"
            className="nav__tool toc__toggle"
            ref={toggleRef}
            aria-expanded={open}
            aria-controls={open ? 'toc-sheet' : undefined}
            onClick={() => setOpen((v) => !v)}
          >
            {copy.toc.label}
          </button>
          {open && (
            <nav id="toc-sheet" className="toc__sheet" aria-label={copy.toc.label}>
              {list}
            </nav>
          )}
        </>,
        navSlot,
      )}
    </>
  );
}
