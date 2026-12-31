import type { CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isNavActive } from '../../config/site';
import { IconAtlas, IconAxiom, IconBook, IconClose, IconFeather, IconMenu, IconNote } from '../ui/Icons';

const DOCK = [
  { to: '/', label: '首页', color: 'var(--sol)', icon: IconAxiom, end: true },
  { to: '/essays', label: '随笔', color: 'var(--ember)', icon: IconFeather },
  { to: '/notes', label: '笔记', color: 'var(--glacier)', icon: IconNote },
  { to: '/shelf', label: '书影音', color: 'var(--nebula)', icon: IconBook },
  { to: '/atlas', label: '星图', color: 'var(--rose)', icon: IconAtlas },
];

interface Props {
  open: boolean;
  onToggle: () => void;
}

export function OrbitDock({ open, onToggle }: Props) {
  const { pathname } = useLocation();

  return (
    <nav className="dock" aria-label="快捷导航">
      <ul className="dock__list" role="list">
        {DOCK.map((item) => {
          const active = isNavActive(pathname, item);
          return (
            <li key={item.to} className="dock__cell">
              <Link
                to={item.to}
                className="dock__item"
                aria-current={active ? 'page' : undefined}
                style={{ ['--c' as string]: item.color } as CSSProperties}
              >
                <item.icon size={19} />
                <span className="dock__label">{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="dock__cell">
          <button
            type="button"
            className="dock__item menu-toggle"
            onClick={onToggle}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? 'mobile-menu' : undefined}
          >
            {open ? <IconClose size={19} /> : <IconMenu size={19} />}
            <span className="dock__label">更多</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
