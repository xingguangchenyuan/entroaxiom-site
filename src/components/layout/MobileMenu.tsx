import { useEffect, useRef } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Link, useLocation } from 'react-router-dom';
import { isNavActive, navItems } from '../../config/site';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useAuth } from '../../auth/useAuth';
import { IconDrift, IconKey, IconSearch } from '../ui/Icons';
import { ThemeToggle } from './ThemeToggle';

interface Props {
  open: boolean;
  onClose: () => void;
  onSearch: () => void;
  onDrift: () => void;
}

/** 顶栏和底部快捷导航共用一个非模态菜单。 */
export function MobileMenu({ open, onClose, onSearch, onDrift }: Props) {
  const dockTrigger = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const { member } = useAuth();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia('(max-width: 960px)');
    mobile.addEventListener('change', onClose);
    return () => mobile.removeEventListener('change', onClose);
  }, [open, onClose]);

  return (
    <Popover.Portal>
      <Popover.Content
        id="mobile-menu"
        className="mobile-menu glass"
        aria-label="全部栏目"
        aria-modal="false"
        sideOffset={4}
        loopFocus={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          dockTrigger.current = document.activeElement?.closest<HTMLElement>('.dock .menu-toggle') ?? null;
          const menu = event.currentTarget as HTMLElement;
          menu.querySelector<HTMLElement>('.mobile-menu__link')?.focus({ preventScroll: true });
        }}
        onInteractOutside={(event) => {
          // 底部开关自己切换状态，避免先被外部点击关闭又重新打开。
          if (event.target instanceof Element && event.target.closest('.dock .menu-toggle')) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (document.activeElement !== document.body) event.preventDefault();
          else if (dockTrigger.current) {
            event.preventDefault();
            dockTrigger.current.focus({ preventScroll: true });
          }
        }}
      >
        <nav aria-label="全部栏目">
          <ul className="mobile-menu__list" role="list">
            {navItems.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <li key={item.to} data-hue={item.hue}>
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
            <ThemeToggle inMenu />
          </div>
        </nav>
      </Popover.Content>
    </Popover.Portal>
  );
}
