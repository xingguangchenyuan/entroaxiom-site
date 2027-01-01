import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';

const storageKey = 'entroaxiom:theme';
const listeners = new Set<() => void>();

// index.html 在首帧前已经读取偏好，之后以根节点为准，包括存储被禁用的会话。
export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyTheme(theme: Theme) {
  if (getTheme() === theme) return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--page-bg').trim();
  listeners.forEach((notify) => notify());
}

function onStorage(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) {
    applyTheme(event.newValue === 'light' ? 'light' : 'dark');
  }
}

function subscribe(notify: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme);
}

export function toggleTheme() {
  const theme = getTheme() === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // 存储空间不足或被禁用，当前页面仍可切换。
  }
}
