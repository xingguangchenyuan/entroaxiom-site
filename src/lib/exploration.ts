import { axioms } from '../config/axioms';
import { worldByKey } from '../config/worlds';
import type { HomeData } from '../content/contract.generated';
import type { Corpus } from '../content/corpus';

const contentKinds = ['essays', 'notes', 'shelf', 'files'] as const;

/** 仅收起确认没有内容的入口。加载中、缺少统计、部分失败时保留入口与重试操作。 */
export function emptyContentPaths(source: HomeData | Corpus | null): Set<string> {
  const paths = new Set<string>();
  if (!source) return paths;
  for (const kind of contentKinds) {
    if (source.failed.includes(kind)) continue;
    const count = 'stats' in source ? source.stats[kind]?.count : source.counts[kind];
    if (count === 0) paths.add(worldByKey[kind].path);
  }
  if (paths.size === contentKinds.length) paths.add('/atlas');
  return paths;
}

export function drawAxiom(previous: string | null) {
  const pool = axioms.filter((card) => card.numeral !== previous);
  return pool[Math.floor(Math.random() * pool.length)] ?? axioms[0];
}

export function driftTarget(corpus: Corpus, pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  if (corpus.entries.length === 0 && corpus.failed.length === 0) {
    const card = drawAxiom(pathname === '/axioms' ? params.get('card') : null);
    return '/axioms?card=' + card.numeral;
  }

  // 书影音用查询参数定位作品，另有类型和状态筛选参数。
  const pool = corpus.entries.filter((entry) => entry.kind === 'shelf'
    ? pathname !== '/shelf' || entry.id !== params.get('item')
    : entry.to !== pathname);
  return pool[Math.floor(Math.random() * pool.length)]?.to ?? '/atlas';
}
