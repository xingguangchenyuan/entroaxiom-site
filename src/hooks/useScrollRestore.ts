import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { SCROLL_PREFIX } from '../config/site';
import { scrollEntry } from '../lib/listNavigation';
import { restoreScroll, type ScrollEnv } from '../lib/scrollRestore';

function read(key: string): number | null {
  try {
    const v = sessionStorage.getItem(key);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}

function write(key: string, value: number): void {
  try {
    sessionStorage.setItem(key, String(value));
  } catch {
    /* 隐私模式下忽略 */
  }
}

const browserEnv: ScrollEnv = {
  scrollTo: (y) => window.scrollTo(0, y),
  maxScroll: () => document.documentElement.scrollHeight - window.innerHeight,
  now: () => performance.now(),
  raf: (cb) => requestAnimationFrame(cb),
  caf: (id) => cancelAnimationFrame(id),
};

/** 恢复期间，用户自己动手滚动就立刻放弃恢复，不跟用户抢 */
const USER_INPUT = ['wheel', 'touchstart', 'mousedown', 'keydown'] as const;

/**
 * 滚动位置管理（含列表返回时的位置恢复）
 *
 *  - 位置在滚动时（每帧最多一次）写入 sessionStorage，列表按历史记录、其他页面按路径存档。
 *    不再等“路由已经切换”之后才读 scrollY —— 那时旧页面已卸载，页面高度塌缩，读到的是被截断的值。
 *  - 进入新路由：
 *      · 浏览器前进/后退（POP）恢复当前记录，详情页的返回链接恢复来源列表的记录；
 *        内容是异步加载的，等页面够高了再滚（见 lib/scrollRestore.ts）；
 *      · 其他（点导航、点卡片等 PUSH/REPLACE）→ 回到顶部。
 *  - 恢复完成之前不记录位置，避免骨架屏阶段的临时位置覆盖掉存档。
 *  - 接管浏览器的滚动恢复（scrollRestoration = manual），避免两套机制互相打架。
 *  - 同一页内改列表筛选（REPLACE）切换存档，保留当前滚动位置。
 */
export function useScrollRestore(): void {
  const location = useLocation();
  const navType = useNavigationType();
  const { pathname } = location;

  const entry = scrollEntry(location);
  const navRef = useRef({ navType, location });
  navRef.current = { navType, location };
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    try {
      window.history.scrollRestoration = 'manual';
    } catch {
      /* 个别环境不允许设置 */
    }
  }, []);

  useLayoutEffect(() => {
    const key = SCROLL_PREFIX + entry;
    const { navType: type, location: { state, hash, search } } = navRef.current;
    const isFirst = previousPath.current === null;
    const filtering = previousPath.current === pathname && type === 'REPLACE';
    previousPath.current = pathname;

    let armed = false;
    let cancelRestore: (() => void) | null = null;

    const stopWatchingInput = () => {
      for (const ev of USER_INPUT) window.removeEventListener(ev, onUserInput);
    };
    function onUserInput() {
      cancelRestore?.();
    }
    const finish = (reached: boolean) => {
      armed = true;
      stopWatchingInput();
      if (reached) write(key, window.scrollY);
    };

    const origin = state as { restoreScroll?: boolean; listKey?: unknown } | null;
    let saved = type === 'POP' ? read(key) : null;
    // 第一次恢复可能被后退打断。仅在新记录还没有位置时沿用来源，保留主动滚回的 0。
    if (saved === null && origin?.restoreScroll === true && typeof origin.listKey === 'string') {
      saved = read(SCROLL_PREFIX + scrollEntry({ pathname, search, key: origin.listKey }));
    }

    if (saved !== null && Number.isFinite(saved) && saved > 0) {
      for (const ev of USER_INPUT) window.addEventListener(ev, onUserInput, { passive: true });
      cancelRestore = restoreScroll(saved, browserEnv, { onDone: finish });
    } else {
      // 首次加载且地址带 #hash 时不强行回顶，交给浏览器 / 目录去定位
      if (filtering) {
        if (window.scrollY > 0) write(key, window.scrollY);
      } else if (!(isFirst && hash)) {
        window.scrollTo(0, 0);
      }
      armed = true;
    }

    let raf = 0;
    let lastY = 0;
    const save = () => {
      if (armed) write(key, window.scrollY);
    };
    const onScroll = () => {
      if (!armed) return;
      lastY = window.scrollY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        write(key, lastY);
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelRestore?.();
      stopWatchingInput();
      if (raf) {
        cancelAnimationFrame(raf);
        // 滚动后立即点开卡片时，保存离开前的值，避免读到新页面收缩后的高度。
        write(key, lastY);
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pathname, entry]);
}
