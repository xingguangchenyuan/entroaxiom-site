import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { motion, type Transition } from 'motion/react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { listShelf, peekShelf } from '../content/loader';
import type { ShelfItem, ShelfKind, ShelfStatus } from '../content/types';
import { SHELF_KIND, SHELF_STATUS } from '../config/shelf';
import { copy } from '../config/site';
import { worldByKey } from '../config/worlds';
import { useAsync } from '../hooks/useAsync';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { ModuleHeader } from '../components/list/ModuleHeader';
import { DemoBadge } from '../components/list/DemoBadge';
import { Stars } from '../components/shelf/Stars';
import { Cover, KindIcon, ShelfDrawer } from '../components/shelf/ShelfDrawer';
import { Segmented } from '../components/ui/Segmented';
import { EmptyState } from '../components/state/EmptyState';
import { ErrorState } from '../components/state/ErrorState';
import { NoResults } from '../components/state/NoResults';

type KindFilter = 'all' | ShelfKind;
type StatusFilter = 'all' | ShelfStatus;
const EMPTY_SHELF: ShelfItem[] = [];
const reorder: Transition = { duration: 0.28, ease: [0.22, 1, 0.36, 1] };

/**
 * 书影音：气态巨星的光环。
 * 顶部是三色“光谱”切换（书/影/音），状态用航行隐喻（已抵达/航行中/待观测）。
 * “航行中”的条目单独置顶为一条横向轨道；其余为星云封面墙。点击卡片从右侧抽屉展开短评（?item=id 可分享）。
 */
export function ShelfPage() {
  const world = worldByKey.shelf;
  useDocumentTitle(world.module);
  const state = useAsync(() => listShelf(), [], peekShelf);
  const reduced = usePrefersReducedMotion();
  const page = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const closing = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedKind = params.get('kind');
  const requestedStatus = params.get('status');
  const kind: KindFilter = requestedKind === 'book' || requestedKind === 'film' || requestedKind === 'music' ? requestedKind : 'all';
  const status: StatusFilter = requestedStatus === 'done' || requestedStatus === 'doing' || requestedStatus === 'want' ? requestedStatus : 'all';
  const openId = params.get('item');

  const setFilter = (k: 'kind' | 'status', v: KindFilter | StatusFilter) => {
    const next = new URLSearchParams(params);
    if (v === 'all') next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const openItem = (id: string, source: HTMLButtonElement) => {
    trigger.current = source;
    const next = new URLSearchParams(params);
    next.set('item', id);
    setParams(next, { state: { shelfItem: id } });
  };

  useEffect(() => {
    closing.current = false;
  }, [openId]);

  // 本页打开的详情退回原历史记录；直接访问分享链接时留在当前筛选结果中。
  const closeItem = () => {
    if (!openId || closing.current) return;
    closing.current = true;
    if (location.state?.shelfItem === openId) {
      navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('item');
    setParams(next, { replace: true });
  };

  const restoreFocus = () => {
    const target = trigger.current?.isConnected ? trigger.current : page.current;
    trigger.current = null;
    target?.focus({ preventScroll: true });
  };

  const all = state.status === 'ready' ? state.data : EMPTY_SHELF;
  const shown = useMemo(
    () =>
      all
        .filter((i) => (kind === 'all' || i.kind === kind) && (status === 'all' || i.status === status))
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [all, kind, status],
  );
  const doing = status === 'all' ? shown.filter((i) => i.status === 'doing') : [];
  const rest = status === 'all' ? shown.filter((i) => i.status !== 'doing') : shown;
  const open = openId ? all.find((i) => i.id === openId) : undefined;

  const tally = useMemo(() => {
    const t: Record<ShelfKind, number> = { book: 0, film: 0, music: 0 };
    all.forEach((i) => (t[i.kind] += 1));
    return t;
  }, [all]);

  return (
    <main id="main" className="page" tabIndex={-1} data-hue={world.hue} ref={page}>
      <ModuleHeader world={world} total={state.status === 'ready' ? all.length : undefined} unit="件">
        <DemoBadge />
      </ModuleHeader>

      <div className="shelf-bar">
        <div className="shelf-kinds" role="group" aria-label="按类型">
          <button type="button" className="shelf-kind" aria-pressed={kind === 'all'} onClick={() => setFilter('kind', 'all')}>
            <span className="latin">Omnia</span> 全部 <span className="chip__n">{all.length}</span>
          </button>
          {(Object.keys(SHELF_KIND) as ShelfKind[]).map((k) => (
            <button
              key={k}
              type="button"
              className="shelf-kind"
              aria-pressed={kind === k}
              onClick={() => setFilter('kind', k)}
              style={{ ['--c' as string]: SHELF_KIND[k].color } as CSSProperties}
            >
              <KindIcon kind={k} /> <span className="latin">{SHELF_KIND[k].latin}</span> {SHELF_KIND[k].label}
              <span className="chip__n">{tally[k]}</span>
            </button>
          ))}
        </div>
        <Segmented<StatusFilter>
          label="按状态"
          value={status}
          onChange={(v) => setFilter('status', v)}
          options={[
            { value: 'all', label: '全部' },
            { value: 'done', label: SHELF_STATUS.done },
            { value: 'doing', label: SHELF_STATUS.doing },
            { value: 'want', label: SHELF_STATUS.want },
          ]}
        />
      </div>

      {state.status === 'loading' && <div className="skeleton"><div className="skeleton__row" /><div className="skeleton__row" /></div>}
      {state.status === 'error' && <ErrorState onRetry={state.retry} />}
      {state.status === 'ready' && all.length === 0 && <EmptyState message={copy.empty.shelf} />}
      {state.status === 'ready' && all.length > 0 && shown.length === 0 && <NoResults onClear={() => setParams(new URLSearchParams(), { replace: true })} />}

      {doing.length > 0 && (
        <section className="shelf-doing" aria-label="航行中">
          <h2 className="shelf-doing__k display">
            航行中 <span className="latin" aria-hidden="true">In Itinere</span>
          </h2>
          <motion.ul role="list" layoutScroll>
            {doing.map((item) => (
              <motion.li key={item.id} layout={reduced ? false : 'position'} layoutDependency={shown} transition={reorder}>
                <button
                  type="button"
                  className="shelf-doing__item"
                  aria-haspopup="dialog"
                  onClick={(event) => openItem(item.id, event.currentTarget)}
                >
                  <Cover item={item} reduced={reduced} />
                  <span className="shelf-doing__info">
                    <span className="sr-only">{SHELF_KIND[item.kind].label}</span>
                    <span className="shelf-doing__title display">{item.title}</span>
                    <span className="shelf-doing__creator">{item.creator}</span>
                    {item.quote && <span className="shelf-doing__quote">“{item.quote}”</span>}
                  </span>
                </button>
              </motion.li>
            ))}
          </motion.ul>
        </section>
      )}

      {rest.length > 0 && (
        <ul className="shelf-wall" role="list" aria-label="书影音收藏">
          {rest.map((item) => (
            <motion.li key={item.id} layout={reduced ? false : 'position'} layoutDependency={shown} transition={reorder}>
              <button
                type="button"
                className="shelf-card"
                aria-haspopup="dialog"
                onClick={(event) => openItem(item.id, event.currentTarget)}
                style={{ ['--c' as string]: SHELF_KIND[item.kind].color } as CSSProperties}
              >
                <span className="shelf-card__art">
                  <Cover item={item} reduced={reduced} />
                </span>
                <span className="shelf-card__body">
                  <span className="shelf-card__title display">{item.title}</span>
                  <span className="shelf-card__creator">
                    {[item.creator, item.year].filter(Boolean).join(' · ')}
                  </span>
                  <span className="shelf-card__foot">
                    <KindIcon kind={item.kind} size={14} />
                    <span className="sr-only">{SHELF_KIND[item.kind].label}</span>
                    {item.rating != null && <Stars value={item.rating} />}
                    {(item.rating == null || item.status !== 'done') && (
                      <span className="readout">{SHELF_STATUS[item.status]}</span>
                    )}
                  </span>
                </span>
              </button>
            </motion.li>
          ))}
        </ul>
      )}

      <ShelfDrawer item={open} reduced={reduced} onClose={closeItem} onRestoreFocus={restoreFocus} />
    </main>
  );
}
