import { useEffect, useRef, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isNavActive, navItems } from '../../config/site';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useAuth } from '../../auth/useAuth';
import { paletteShortcut } from '../../lib/paletteShortcut';
import { IconDrift, IconKey, IconSearch } from '../ui/Icons';

interface Props {
  open: boolean;
  onClose: () => void;
  onSearch: () => void;
  onDrift: () => void;
}

/** 展开时保留两个菜单开关，键盘焦点在栏目与工具间循环。 */
export function MobileMenu({ open, onClose, onSearch, onDrift }: Props) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const { member } = useAuth();
  useBodyScrollLock(open);
  useFocusTrap(open, ref, { modal: false, onEscape: onClose });

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Element;
      if (ref.current && !ref.current.contains(t) && !t.closest?.('.menu-toggle')) onClose();
    };
    // 快捷键由全站检索处理，先解除当前菜单的焦点循环。
    const onKey = (e: KeyboardEvent) => {
      if (paletteShortcut(e, { isOpen: false, typing: false, otherModalOpen: false }).action === 'open') onClose();
    };
    const mobile = window.matchMedia('(max-width: 960px)');
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    mobile.addEventListener('change', onClose);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      mobile.removeEventListener('change', onClose);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <nav id="mobile-menu" className="mobile-menu glass" aria-label="全部栏目" ref={ref}>
      <ul className="mobile-menu__list" role="list">
        {navItems.map((item) => {
          const active = isNavActive(pathname, item);
          return (
            <li key={item.to} style={{ ['--c' as string]: item.color ?? 'var(--sol)' } as CSSProperties}>
              <Link to={item.to} onClick={onClose} className="mobile-menu__link" aria-current={active ? 'page' : undefined}>
                <span className="nav__star" aria-hidden="true" />
                <span className="mobile-menu__label">{item.label}</span>
                <span className="mobile-menu__latin latin" aria-hidden="true">
                  {item.latin}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mobile-menu__tools">
        <Link to={member ? '/account' : '/login'} onClick={onClose}>
          <IconKey size={16} /> <span>{member ? member.nickname : '登录'}</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            onClose();
            onSearch();
          }}
        >
          <IconSearch size={16} /> 检索
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onDrift();
          }}
        >
          <IconDrift size={16} /> 漂流
        </button>
      </div>
    </nav>
  );
}
