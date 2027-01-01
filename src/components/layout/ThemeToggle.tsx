import { toggleTheme, useTheme } from '../../hooks/useTheme';
import { IconMoon, IconSun } from '../ui/Icons';

export function ThemeToggle({ inMenu = false }: { inMenu?: boolean }) {
  const light = useTheme() === 'light';
  const target = light ? '深色' : '浅色';
  const action = `切换到${target}主题`;
  const Icon = light ? IconMoon : IconSun;

  return (
    <button
      type="button"
      className={inMenu ? undefined : 'nav__tool nav__theme'}
      aria-label={`${action}（当前为${light ? '浅色' : '深色'}）`}
      title={action}
      onClick={toggleTheme}
    >
      <Icon size={inMenu ? 16 : 18} />
      {inMenu && <span>{target}</span>}
    </button>
  );
}
