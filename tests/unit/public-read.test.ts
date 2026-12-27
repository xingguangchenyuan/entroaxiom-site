import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EssayStrip, LatestUpdate, NoteLedger, ShelfStrip } from '../../src/components/home/HomeSections';
import { __setClock, clearCache } from '../../src/content/cache';
import { invalidateContent, watchContentChanges } from '../../src/content/changes';
import type { HomeData, IndexEntry } from '../../src/content/contract.generated';
import { loadCorpus, peekCorpus } from '../../src/content/corpus';
import { getHome, peekHome } from '../../src/content/loader';

const essay: IndexEntry = { kind: 'essays', id: 'essay-1', title: '公开随笔', summary: '', tags: ['tag'], date: null };
const partial: HomeData = {
  latest: { essays: [essay], notes: [] },
  stats: { essays: { count: 16, latest: null }, notes: { count: 0, latest: null }, files: { count: 0, latest: null } },
  failed: ['shelf'], totalBytes: 0, tagCount: 1,
};
const fetchData = vi.fn(async (url: string) => {
  const data = url === '/api/public/home' ? partial : { entries: [essay], failed: ['shelf'] };
  return new Response(JSON.stringify({ success: true, error: null, data }));
});

beforeEach(() => {
  clearCache();
  fetchData.mockClear();
  vi.stubGlobal('fetch', fetchData);
  vi.stubGlobal('window', Object.assign(new EventTarget(), {
    setTimeout, clearTimeout, setInterval, clearInterval, localStorage: { setItem: vi.fn() },
  }));
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  __setClock(Date.now);
});

it('首页只请求摘要，栏目失败仅在相应栏目展示重试', async () => {
  const home = await getHome();
  expect(fetchData.mock.calls.map(([url]) => url)).toEqual(['/api/public/home']);
  const props = { home, onRetry: invalidateContent };
  const render = (component: typeof EssayStrip) => renderToStaticMarkup(
    createElement(StaticRouter, { location: '/' }, createElement(component, props)),
  );
  expect(render(EssayStrip)).toContain('公开随笔');
  expect(render(NoteLedger)).not.toContain('role="alert"');
  expect(render(ShelfStrip)).toContain('role="alert"');
});

it('最近更新跳过失败栏目和无日期条目，书影音直接打开对应详情', () => {
  const render = (home: HomeData) => renderToStaticMarkup(
    createElement(StaticRouter, { location: '/' }, createElement(LatestUpdate, { home })),
  );
  expect(render(partial)).toBe('');

  const latest: HomeData['latest'] = {
    essays: [essay, { ...essay, id: 'essay-2', date: '2026-10-18' }],
    shelf: [{ ...essay, kind: 'shelf', id: 'A&B', title: '录音集', date: '2026-11-01' }],
  };
  expect(render({ ...partial, latest })).toContain('href="/essays/essay-2"');
  const markup = render({ ...partial, latest, failed: [] });
  expect(markup).toContain('href="/shelf?item=A%26B"');
  expect(markup).toContain('录音集');
  expect(markup).toContain('2026.11.01');
});

it('语料按需请求，保留可用栏目，与首页一起在 60 秒失效', async () => {
  let now = 1000;
  __setClock(() => now);
  await getHome();
  const [first, second] = await Promise.all([loadCorpus(), loadCorpus()]);
  expect(first).toBe(second);
  expect(first.failed).toEqual(['shelf']);
  expect(first.entries[0].to).toBe('/essays/essay-1');
  expect(fetchData.mock.calls.map(([url]) => url)).toEqual(['/api/public/home', '/api/public/content-index']);
  now += 59_999;
  expect(peekCorpus()).toBe(first);
  now++;
  expect(peekCorpus()).toBeUndefined();
  expect(peekHome()).toBeUndefined();
  expect(await loadCorpus()).not.toBe(first);
});

it('跨标签页更新清除两层缓存，收到的通知不再广播', async () => {
  const stop = watchContentChanges();
  try {
    await Promise.all([getHome(), loadCorpus()]);
    window.dispatchEvent(Object.assign(new Event('storage'), {
      key: 'entroaxiom:public-content-change', newValue: 'version-2',
    }));
    expect(peekCorpus()).toBeUndefined();
    expect(peekHome()).toBeUndefined();
    expect(window.localStorage.setItem).not.toHaveBeenCalled();
  } finally {
    stop();
  }
});

it('公开版本变化刷新缓存并通知同源页面，相同版本保留缓存', async () => {
  const first = await loadCorpus();
  let version = '1';
  const stop = watchContentChanges(async () => ({ version }));
  try {
    await Promise.resolve();
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(peekCorpus()).toBe(first);
    version = '2';
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(peekCorpus()).toBeUndefined();
    expect(window.localStorage.setItem).toHaveBeenCalledWith('entroaxiom:public-content-change', 'version-2');
  } finally {
    stop();
  }
});

it.each(['后台标签页', '首次检查失败'])('%s 恢复时重新验证已读取的首页和索引', async (reason) => {
  Object.assign(document, { hidden: reason === '后台标签页' });
  const readVersion = vi.fn(async () => ({ version: '2' }));
  if (!document.hidden) readVersion.mockRejectedValueOnce(new Error('暂时离线'));
  const stop = watchContentChanges(readVersion);
  try {
    await Promise.all([getHome(), loadCorpus()]);
    expect(peekHome()).toBeDefined();
    Object.assign(document, { hidden: false });
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(peekHome()).toBeUndefined();
    expect(peekCorpus()).toBeUndefined();
    expect(window.localStorage.setItem).not.toHaveBeenCalled();

    const current = await getHome();
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(peekHome()).toBe(current);
  } finally {
    stop();
  }
});

it('演示模式同样限制首页和语料缓存寿命', async () => {
  vi.stubEnv('VITE_CONTENT_SOURCE', 'demo');
  vi.resetModules();
  const demo = await import('../../src/content/loader');
  const corpus = await import('../../src/content/corpus');
  const cache = await import('../../src/content/cache');
  let now = 0;
  cache.__setClock(() => now);
  const [home, index] = await Promise.all([demo.getHome(), corpus.loadCorpus()]);
  expect(fetchData).not.toHaveBeenCalled();
  expect(home.stats.essays?.count).toBe(index.counts.essays);
  expect(home.latest.essays!.length).toBeLessThanOrEqual(3);
  expect(corpus.peekCorpus()).toBe(index);
  now += 60_000;
  expect(corpus.peekCorpus()).toBeUndefined();
  expect(demo.peekHome()).toBeUndefined();
});
