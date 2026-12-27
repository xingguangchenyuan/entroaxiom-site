/** 重试、跨标签页通知和公开版本变化都走同一条缓存失效路径。 */
const CHANGE_KEY = 'entroaxiom:public-content-change';
let version = 0;
const listeners = new Set<() => void>();

export const getContentVersion = (): number => version;
export function subscribeContentChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify(): void {
  version++;
  listeners.forEach((listener) => listener());
}

function broadcast(value: string): void {
  try {
    window.localStorage.setItem(CHANGE_KEY, value);
  } catch {
    // 禁用本地存储时，每个标签页仍可独立检查公开版本。
  }
}

export function invalidateContent(): void {
  notify();
  broadcast('retry-' + Date.now());
}

/** 挂在应用根节点一次。后台标签页重新可见时立即检查，演示模式只接收本地通知。 */
export function watchContentChanges(readVersion?: () => Promise<{ version: string }>): () => void {
  let serverVersion: string | undefined;
  let checking = false;
  let alive = true;
  let lastVerified = Date.now();

  const onStorage = (event: StorageEvent) => {
    if (event.key !== CHANGE_KEY || !event.newValue) return;
    if (event.newValue.startsWith('version-')) {
      const next = event.newValue.slice('version-'.length);
      if (next === serverVersion) return;
      serverVersion = next;
    }
    notify();
  };
  const check = async (onMount: boolean) => {
    if (!readVersion || checking || document.hidden) return;
    checking = true;
    const before = serverVersion;
    try {
      const result = await readVersion();
      if (!alive || serverVersion !== before) return;
      lastVerified = Date.now();
      serverVersion = result.version;
      // 首次检查若因页面隐藏或网络错误错过，已展示的数据没有可比较的版本。
      // 恢复后只刷新本页，确认版本发生变化时才通知其他标签页。
      if (!onMount && before !== serverVersion) {
        notify();
        if (before !== undefined) broadcast('version-' + serverVersion);
      }
    } catch {
      // 版本接口故障时仍给已打开的页面一次重新读取机会。
      if (alive && Date.now() - lastVerified >= 60_000) {
        lastVerified = Date.now();
        notify();
      }
    } finally {
      checking = false;
    }
  };
  const poll = () => void check(false);
  window.addEventListener('storage', onStorage);
  const timer = readVersion ? window.setInterval(poll, 30_000) : undefined;
  if (readVersion) {
    document.addEventListener('visibilitychange', poll);
    void check(true);
  }
  return () => {
    alive = false;
    window.clearInterval(timer);
    window.removeEventListener('storage', onStorage);
    document.removeEventListener('visibilitychange', poll);
  };
}
