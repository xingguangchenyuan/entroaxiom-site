import type { Location } from 'react-router-dom';

export interface ListOrigin {
  listUrl: string;
  listKey: string;
}

/** 同一列表的多次访问各自记住位置。首次加载时路由键总是 default，需再区分查询串。 */
export function scrollEntry({ pathname, search, key }: Pick<Location, 'pathname' | 'search' | 'key'>): string {
  if (!/^\/(essays|notes|files)\/*$/i.test(pathname)) return pathname;
  return pathname + ':' + (key === 'default' ? key + search : key);
}

/** 只把列表地址和历史记录键传给详情，避免把之前的路由 state 一层层嵌套。 */
export function listOrigin({ pathname, search, hash, key }: Pick<Location, 'pathname' | 'search' | 'hash' | 'key'>): ListOrigin {
  return { listUrl: pathname + search + hash, listKey: key };
}

/** 直接打开详情时回到本栏目顶部。只有同栏目的来源才可以恢复筛选和位置。 */
export function listNavigation(path: string, state: unknown) {
  const { listUrl, listKey } = (state ?? {}) as Partial<ListOrigin>;
  if (
    typeof listUrl !== 'string' ||
    listUrl.split(/[?#]/, 1)[0].replace(/\/+$/, '').toLowerCase() !== path ||
    typeof listKey !== 'string' || !listKey
  ) {
    return { back: { to: path }, origin: undefined };
  }
  return {
    back: { to: listUrl, state: { restoreScroll: true, listKey } },
    origin: { listUrl, listKey },
  };
}
