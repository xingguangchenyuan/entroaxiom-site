import { afterEach, describe, expect, it, vi } from 'vitest';
import { axioms } from '../../src/config/axioms';
import type { HomeData } from '../../src/content/contract.generated';
import type { Corpus, Entry } from '../../src/content/corpus';
import { driftTarget, emptyContentPaths } from '../../src/lib/exploration';

const zero = { count: 0, latest: null };
const emptyHome: HomeData = {
  stats: { essays: zero, notes: zero, shelf: zero, files: zero },
  latest: {},
  failed: [],
  totalBytes: 0,
  tagCount: 0,
};

function corpus(entries: Entry[] = [], failed: Corpus['failed'] = []): Corpus {
  const counts = { essays: 0, notes: 0, shelf: 0, files: 0 };
  for (const entry of entries) counts[entry.kind]++;
  return { entries, counts, failed, categories: [], tags: [], totalBytes: 0 };
}

const essay: Entry = { kind: 'essays', id: 'night', title: '夜空', summary: '', tags: [], to: '/essays/night' };
const book: Entry = { kind: 'shelf', id: 'book 1', title: '星图', summary: '', tags: [], to: '/shelf?item=book%201' };

describe('emptyContentPaths', () => {
  it('首页和索引都在四类内容确认全空时收起星图', () => {
    const allEmpty = new Set(['/essays', '/notes', '/shelf', '/files', '/atlas']);
    expect(emptyContentPaths(emptyHome)).toEqual(allEmpty);
    expect(emptyContentPaths(corpus())).toEqual(allEmpty);
  });

  it('任一栏目有内容时保留该入口和星图', () => {
    expect(emptyContentPaths(corpus([essay]))).toEqual(new Set(['/notes', '/shelf', '/files']));
  });

  it('加载中或缺少统计时保留尚未确定的入口', () => {
    expect(emptyContentPaths(null)).toEqual(new Set());
    const stats = { essays: zero, shelf: zero, files: zero };
    expect(emptyContentPaths({ ...emptyHome, stats })).toEqual(new Set(['/essays', '/shelf', '/files']));
  });

  it('失败栏目即使计数为零也保留入口和星图', () => {
    const confirmed = new Set(['/essays', '/notes', '/shelf']);
    expect(emptyContentPaths({ ...emptyHome, failed: ['files'] })).toEqual(confirmed);
    expect(emptyContentPaths(corpus([], ['files']))).toEqual(confirmed);
  });
});

describe('driftTarget', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('空索引漂流到有效公理，随机数相同时也不会重复当前牌', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const cards = axioms.map((card) => '/axioms?card=' + card.numeral);
    const first = driftTarget(corpus(), '/', '');
    expect(cards).toContain(first);
    const current = new URL(first, 'https://example.com');
    const next = driftTarget(corpus(), current.pathname, current.search);
    expect(cards).toContain(next);
    expect(next).not.toBe(first);
  });

  it('部分加载失败时优先使用可用内容，没有条目时回星图重试', () => {
    expect(driftTarget(corpus([essay], ['notes']), '/', '')).toBe(essay.to);
    expect(driftTarget(corpus([], ['notes']), '/', '')).toBe('/atlas');
  });

  it('带筛选条件的书影音详情只排除当前作品，保留同栏其他作品', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const other = { ...book, id: 'second', title: '星尘', to: '/shelf?item=second' };
    const search = '?kind=book&item=book+1&status=done';
    expect(driftTarget(corpus([book, other]), '/shelf', search)).toBe(other.to);
    expect(driftTarget(corpus([book]), '/shelf', '?kind=book')).toBe(book.to);
  });

  it('唯一条目就是当前文章时回星图', () => {
    expect(driftTarget(corpus([essay]), essay.to, '')).toBe('/atlas');
  });
});
