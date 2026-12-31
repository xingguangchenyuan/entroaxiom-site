import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { copy } from '../config/site';
import { worldByKey } from '../config/worlds';
import { listNotes, peekNotes } from '../content/loader';
import type { Note } from '../content/types';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useListQuery, type SortKey } from '../hooks/useListQuery';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { categoryCounts, filterItems } from '../lib/listFilter';
import { ModuleHeader } from '../components/list/ModuleHeader';
import { SearchBox } from '../components/list/SearchBox';
import { CategoryFilter } from '../components/list/CategoryFilter';
import { DemoBadge } from '../components/list/DemoBadge';
import { Segmented } from '../components/ui/Segmented';
import { EmptyState } from '../components/state/EmptyState';
import { ErrorState } from '../components/state/ErrorState';
import { NoResults } from '../components/state/NoResults';

const EMPTY_NOTES: Note[] = [];

/**
 * 学习笔记：冰卫星的“观测卡片墙”。
 * 分类和日期在标题上方，方便按主题和时间查找。
 */
export function NotesPage() {
  const world = worldByKey.notes;
  useDocumentTitle(world.module);
  const state = useAsync(() => listNotes(), [], peekNotes);
  const reduced = usePrefersReducedMotion();
  const { query, category, sort, detailState, setQuery, setCategory, setSort, clear } = useListQuery();

  const all = state.status === 'ready' ? state.data : EMPTY_NOTES;
  const { categories, counts } = useMemo(() => categoryCounts(all), [all]);
  const shown = useMemo(() => filterItems(all, query, category, sort), [all, query, category, sort]);

  return (
    <main id="main" className="page" tabIndex={-1} data-hue={world.hue}>
      <ModuleHeader world={world} total={state.status === 'ready' ? all.length : undefined} unit="条">
        <DemoBadge />
      </ModuleHeader>

      <div className="toolbar">
        <SearchBox label={copy.placeholder.notes} placeholder={copy.placeholder.notes} currentQuery={query} onSubmit={setQuery} />
        <Segmented<SortKey>
          label="排序"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'recent', label: '最近' },
            { value: 'title', label: '标题' },
          ]}
        />
      </div>
      <CategoryFilter categories={categories} counts={counts} active={category} onSelect={setCategory} />

      {state.status === 'loading' && <div className="skeleton"><div className="skeleton__row" /><div className="skeleton__row" /></div>}
      {state.status === 'error' && <ErrorState onRetry={state.retry} />}
      {state.status === 'ready' && all.length === 0 && <EmptyState message={copy.empty.notes} />}
      {state.status === 'ready' && all.length > 0 && shown.length === 0 && <NoResults onClear={clear} />}

      {shown.length > 0 && (
        <ul className="frost-grid" role="list">
          {shown.map((n) => (
            <motion.li
              key={n.id}
              layout={reduced ? false : 'position'}
              layoutDependency={shown}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link to={`/notes/${encodeURIComponent(n.id)}`} state={detailState} className="frost-card">
                <div className="frost-card__meta">
                  <span className="frost-card__cat">{n.category ?? '未分类'}</span>
                  <span className="readout">{(n.updated ?? n.date ?? '').slice(0, 10)}</span>
                </div>
                <h2 className="frost-card__title">{n.title}</h2>
                <p className="frost-card__sum">{n.summary}</p>
                {n.tags?.length ? (
                  <div className="frost-card__tags">
                    {n.tags.slice(0, 3).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                ) : null}
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
    </main>
  );
}
