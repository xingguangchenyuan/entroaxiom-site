import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Link, useLocation } from 'react-router-dom';
import { isNavActive, navItems, SITE_NAME, copy } from '../../config/site';
import { useDrift } from '../../hooks/useDrift';
import { usePalette } from '../../hooks/usePalette';
import { AxiomMark } from './AxiomMark';
import { MobileMenu } from './MobileMenu';
import { OrbitDock } from './OrbitDock';
import { AccountButton } from '../auth/AccountButton';
import { IconDrift, IconMenu, IconClose, IconSearch } from '../ui/Icons';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** 阅读时下滑收起两栏，向上轻扫即可唤回。以转向点为起点，过滤触摸滚动的轻微抖动。 */
function useNavScroll(pathname: string, open: boolean) {
  const [condensed, setCondensed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const article = /^\/(essays|notes)\/[^/]+\/?$/i.test(pathname);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 860px)');
    let anchor = 0;
    let tucked = false;
    const reveal = () => {
      anchor = Math.max(0, window.scrollY);
      tucked = false;
      setHidden(false);
    };
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.closest('.nav, .dock')) reveal();
    };
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      setCondensed(y > 24);
      if (!article || open || !mobile.matches) return;
      if (y <= 72 || document.documentElement.classList.contains('scroll-lock') ||
          document.activeElement?.matches('.nav :focus-visible, .dock :focus-visible')) {
        reveal();
      } else if (tucked) {
        anchor = Math.max(anchor, y);
        if (anchor - y >= 12) reveal();
      } else {
        anchor = Math.min(anchor, y);
        if (y - anchor >= 24) {
          anchor = y;
          tucked = true;
          setHidden(true);
        }
      }
    };
    reveal();
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onFocus);
    mobile.addEventListener('change', reveal);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onFocus);
      mobile.removeEventListener('change', reveal);
    };
  }, [pathname, article, open]);

  return { condensed, hidden: article && !open && hidden };
}

export function TopNav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const { condensed, hidden } = useNavScroll(pathname, open);
  const palette = usePalette();
  const drift = useDrift();
  const toggle = () => setOpen((v) => !v);
  const close = useCallback(() => setOpen(false), []);

  useEffect(close, [pathname, close]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <header className={`nav${condensed ? ' is-condensed' : ''}${hidden ? ' is-reading-hidden' : ''}`}>
        <div className="nav__bar">
          <Link to="/" className="nav__brand" aria-label={`${SITE_NAME} 首页`}>
            <AxiomMark className="nav__mark" />
            <span className="nav__name">
              <span className="nav__word">{SITE_NAME}</span>
              <span className="nav__sub">熵 · 公理</span>
            </span>
          </Link>

          <nav className="nav__links" aria-label="主导航">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="nav__link"
                style={{ ['--c' as string]: item.color ?? 'var(--sol)' } as CSSProperties}
                aria-current={isNavActive(pathname, item) ? 'page' : undefined}
              >
                <span className="nav__star" aria-hidden="true" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="nav__tools">
            <div id="nav-toc" data-hue="glacier" />
            <button type="button" className="nav__tool nav__search" onClick={palette.open} aria-label="搜索全站（快捷键 Ctrl K）">
              <IconSearch size={16} />
              <span className="nav__search-label">检索星空</span>
              <kbd className="nav__kbd">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
            <button type="button" className="nav__tool nav__drift" onClick={drift} aria-label="漂流：随机去一篇内容" title="漂流">
              <IconDrift size={18} />
            </button>
            <AccountButton />
            <Popover.Trigger
              className="nav__tool nav__menu-toggle menu-toggle"
              aria-controls={open ? 'mobile-menu' : undefined}
              aria-label={open ? copy.menu.close : copy.menu.open}
            >
              {open ? <IconClose size={18} /> : <IconMenu size={18} />}
            </Popover.Trigger>
          </div>
        </div>
        <Popover.Anchor />
      </header>
      <MobileMenu open={open} onClose={close} onSearch={palette.open} onDrift={drift} />
      <OrbitDock open={open} onToggle={toggle} />
    </Popover.Root>
  );
}
