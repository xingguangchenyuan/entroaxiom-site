import { getContentIndex } from './loader';
import { cached, clearCache, peekCache } from './cache';
import type { IndexEntry } from './contract.generated';
import type { ContentType } from './types';

export interface Entry extends Omit<IndexEntry, 'category' | 'date' | 'rating'> {
  category?: string;
  date?: string;
  rating?: number;
  to: string;
}

export function contentLink(kind: ContentType, id: string): string {
  const encoded = encodeURIComponent(id);
  return kind === 'shelf' ? '/shelf?item=' + encoded : '/' + kind + '/' + encoded;
}

export interface Corpus {
  entries: Entry[];
  failed: ContentType[];
  counts: Record<ContentType, number>;
  categories: string[];
  tags: { name: string; count: number }[];
  totalBytes: number;
  /** 最近一次更新的日期 */
  latest?: string;
}

async function build(): Promise<Corpus> {
  const index = await getContentIndex();
  if (index.failed.length === 4) throw new Error('暂时无法加载星表');
  const counts: Record<ContentType, number> = { essays: 0, notes: 0, files: 0, shelf: 0 };
  const entries: Entry[] = index.entries.map((entry) => ({
    ...entry,
    category: entry.category ?? undefined,
    date: entry.date ?? undefined,
    rating: entry.rating ?? undefined,
    to: contentLink(entry.kind, entry.id),
  }));

  const tagCount = new Map<string, number>();
  const cats = new Set<string>();
  for (const e of entries) {
    counts[e.kind]++;
    if (e.category && e.kind !== 'shelf') cats.add(e.category);
    for (const t of e.tags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  }
  const latest = entries.reduce<string | undefined>((m, e) => (e.date && (!m || e.date > m) ? e.date : m), undefined);
  return {
    entries,
    counts,
    failed: index.failed,
    categories: [...cats].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    tags: [...tagCount].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN')),
    totalBytes: entries.reduce((s, f) => s + (f.size || 0), 0),
    latest,
  };
}

/** 搜索、星图、漂流共用同一份索引和 60 秒缓存。 */
export const loadCorpus = (): Promise<Corpus> => cached('corpus', build);
export const peekCorpus = (): Corpus | undefined => peekCache<Corpus>('corpus');
export const resetCorpus = (): void => clearCache('corpus');

/** 按最近日期排序 */
export const byRecent = (a: Entry, b: Entry): number => (b.date ?? '').localeCompare(a.date ?? '');

/** 简单加权搜索：标题 > 标签 > 分类 > 摘要 */
export function searchEntries(entries: Entry[], q: string, limit = 12): Entry[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const scored: { e: Entry; s: number }[] = [];
  for (const e of entries) {
    const title = e.title.toLowerCase();
    let s = 0;
    if (title.startsWith(needle)) s += 8;
    else if (title.includes(needle)) s += 5;
    if (e.tags.some((t) => t.toLowerCase().includes(needle))) s += 4;
    if (e.category?.toLowerCase().includes(needle)) s += 3;
    if (e.summary.toLowerCase().includes(needle)) s += 2;
    if (s > 0) scored.push({ e, s });
  }
  return scored.sort((a, b) => b.s - a.s || byRecent(a.e, b.e)).slice(0, limit).map((x) => x.e);
}
