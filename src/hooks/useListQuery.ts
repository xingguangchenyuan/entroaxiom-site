import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { listOrigin, type ListOrigin } from '../lib/listNavigation';

export const ALL = '全部';
export type SortKey = 'recent' | 'title' | 'size' | 'rating';
const SORTS: SortKey[] = ['recent', 'title', 'size', 'rating'];

interface ListQuery {
  /** 关键词（已去首尾空格），空串表示未搜索 */
  query: string;
  /** 分类，「全部」表示未筛选 */
  category: string;
  sort: SortKey;
  detailState: ListOrigin;
  setQuery: (q: string) => void;
  setCategory: (category: string) => void;
  setSort: (s: SortKey) => void;
  clear: () => void;
}

/**
 * 列表页 URL query 读写
 *  - 搜索词 q、分类 cat、排序 sort 写进 URL，便于分享和前进后退；
 *  - 取默认值（空、全部、recent）时不写入 URL，保持地址干净；
 *  - 提交用 navigate(replace:true)，不填进历史记录。
 */
export function useListQuery(): ListQuery {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const query = useMemo(() => (searchParams.get('q') ?? '').trim(), [searchParams]);
  const category = useMemo(() => searchParams.get('cat') ?? ALL, [searchParams]);
  const sort = useMemo<SortKey>(() => (SORTS.find((s) => s === searchParams.get('sort')) ?? 'recent'), [searchParams]);

  const commit = useCallback(
    (next: { q?: string; cat?: string; sort?: SortKey }) => {
      const params = new URLSearchParams(searchParams);
      const q = (next.q ?? query).trim();
      const cat = next.cat ?? category;
      const s = next.sort ?? sort;
      if (q) params.set('q', q);
      else params.delete('q');
      if (cat && cat !== ALL) params.set('cat', cat);
      else params.delete('cat');
      if (s !== 'recent') params.set('sort', s);
      else params.delete('sort');
      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, { replace: true });
    },
    [searchParams, query, category, sort, location.pathname, location.hash, navigate],
  );

  const setQuery = useCallback((q: string) => commit({ q }), [commit]);
  const setCategory = useCallback((cat: string) => commit({ cat }), [commit]);
  const setSort = useCallback((s: SortKey) => commit({ sort: s }), [commit]);
  const clear = useCallback(() => commit({ q: '', cat: ALL, sort: 'recent' }), [commit]);

  return { query, category, sort, detailState: listOrigin(location), setQuery, setCategory, setSort, clear };
}
