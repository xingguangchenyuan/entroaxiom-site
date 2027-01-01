import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { HomeData, IndexEntry } from '../../content/contract.generated';
import { contentLink } from '../../content/corpus';
import type { GuestMessage } from '../../content/types';
import { axioms, type Axiom } from '../../config/axioms';
import { worldByKey, type World } from '../../config/worlds';
import { drawAxiom } from '../../lib/exploration';
import { useInView } from '../../hooks/useInView';
import { useCountUp } from '../../hooks/useCountUp';
import { formatBytes } from '../../lib/format';
import { IconArrow, IconShuffle } from '../ui/Icons';
import { Sigil } from '../guestbook/Sigil';
import { Stars } from '../shelf/Stars';
import { ErrorState } from '../state/ErrorState';

/** 首页摘要已经包含各栏更新日期，直接从成功加载的栏目里选取。 */
export function LatestUpdate({ home }: { home: HomeData | null }) {
  if (!home) return <div className="hero__latest skeleton__row" aria-hidden="true" />;

  let latest: IndexEntry | undefined;
  for (const item of Object.values(home.latest).flat()) {
    if (!item.date || home.failed.includes(item.kind)) continue;
    if (!latest?.date || item.date > latest.date) latest = item;
  }
  if (!latest?.date) return null;

  const date = latest.date.slice(0, 10);
  const world = worldByKey[latest.kind];
  return (
    <Link to={contentLink(latest.kind, latest.id)} className="hero__latest" data-hue={world.hue}>
      <span className="hero__latest-label">最近更新</span>
      <span className="hero__latest-title"><span className="sr-only">{world.module} · </span>{latest.title}</span>
      <time dateTime={date} className="mono">{date.replace(/-/g, '.')}</time>
      <IconArrow size={16} />
    </Link>
  );
}

/* ---------------- 今日神谕：每天抽一张公理牌 ---------------- */
function dayIndex(n: number, date = new Date()): number {
  const seed = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate();
  return ((seed * 2654435761) >>> 0) % n;
}

export function Oracle({ empty }: { empty: ReadonlySet<string> }) {
  const [{ current: a, previous }, setDraw] = useState<{ current: Axiom; previous?: Axiom }>(
    () => ({ current: axioms[dayIndex(axioms.length)] }),
  );
  const draw = () => setDraw({ current: drawAxiom(a.numeral), previous: a });
  return (
    <section className="oracle" aria-labelledby="oracle-h" data-hue={a.hue} style={{ ['--c' as string]: a.color } as CSSProperties}>
      <div className="oracle__deck">
        {[previous, a].map((card) => card && (
          <div
            key={card.numeral}
            className="oracle__card"
            data-hue={card.hue}
            style={{ '--c': card.color } as CSSProperties}
            aria-hidden={card === previous}
            onAnimationEnd={card === previous ? () => setDraw({ current: a }) : undefined}
          >
            <span className="oracle__numeral latin">{card.numeral}</span>
            <p className="oracle__arcana latin">{card.arcana}</p>
            <h2 id={card === a ? 'oracle-h' : undefined} className="oracle__title display">{card.title}</h2>
            <p className="oracle__gloss">{card.gloss}</p>
          </div>
        ))}
      </div>
      <div className="oracle__side">
        <div>
          <p className="home-kicker">今日神谕</p>
          <div aria-live="polite" aria-atomic="true">
            <p key={a.numeral} className="oracle__body"><span className="sr-only">{a.title}。</span>{a.body}</p>
          </div>
        </div>
        <div className="oracle__actions">
          <button type="button" className="text-action" onClick={draw}>
            <IconShuffle size={14} /> 再抽一张
          </button>
          {a.to && !empty.has(a.to) && (
            <Link className="text-action" to={a.to}>
              {a.toLabel} <IconArrow size={14} />
            </Link>
          )}
          <Link className="text-action" to="/axioms">
            全部七张牌
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 区块标题 ---------------- */
function SecHead({ world }: { world: World }) {
  return (
    <header className="home-sec__head">
      <div>
        <h2 className="home-sec__title display">{world.module}</h2>
        <p className="home-sec__lead">{world.motto}</p>
      </div>
      <Link to={world.path} className="text-action">
        全部<span className="sr-only">{world.module}</span> <IconArrow size={14} />
      </Link>
    </header>
  );
}

function SkeletonRows({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="skeleton__row" aria-hidden="true" />
      ))}
    </>
  );
}

interface StripProps {
  home: HomeData | null;
  onRetry: () => void;
}

/* ---------------- 随笔：余烬 ---------------- */
export function EssayStrip({ home, onRetry }: StripProps) {
  const items = home?.latest.essays ?? [];
  const w = worldByKey.essays;
  return (
    <section className="home-sec" data-hue={w.hue}>
      <SecHead world={w} />
      {home?.failed.includes('essays') && <ErrorState onRetry={onRetry} />}
      <div className="essay-strip">
        {!home && <SkeletonRows n={3} />}
        {items.map((e, i) => (
          <Link key={e.id} to={contentLink(e.kind, e.id)} className={i === 0 ? 'essay-card essay-card--lead' : 'essay-card'}>
            <div className="essay-card__meta">
              {e.date && <time className="readout" dateTime={e.date}>{e.date.slice(0, 10)}</time>}
              <span>{e.category ?? '随笔'}</span>
            </div>
            <h3 className="essay-card__title display">{e.title}</h3>
            {e.summary && <p className="essay-card__sum">{e.summary}</p>}
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- 笔记：冰卫星 ---------------- */
export function NoteLedger({ home, onRetry }: StripProps) {
  const items = home?.latest.notes ?? [];
  const w = worldByKey.notes;
  return (
    <section className="home-sec" data-hue={w.hue}>
      <SecHead world={w} />
      {home?.failed.includes('notes') && <ErrorState onRetry={onRetry} />}
      <ol className="note-ledger" role="list">
        {!home && <SkeletonRows n={4} />}
        {items.map((e) => (
          <li key={e.id}>
            <Link to={contentLink(e.kind, e.id)} className="note-ledger__row">
              <span className="note-ledger__title">{e.title}</span>
              <span className="note-ledger__cat">{e.category}</span>
              <span className="note-ledger__date readout">{e.date?.slice(0, 10)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------- 书影音：气态巨星 ---------------- */
export function ShelfStrip({ home, onRetry }: StripProps) {
  const items = home?.latest.shelf ?? [];
  const w = worldByKey.shelf;
  return (
    <section className="home-sec" data-hue={w.hue}>
      <SecHead world={w} />
      {home?.failed.includes('shelf') && <ErrorState onRetry={onRetry} />}
      <div className="shelf-strip">
        {!home && <SkeletonRows n={3} />}
        {items.map((e, i) => (
          <Link key={e.id} to={contentLink(e.kind, e.id)} className="shelf-chip" data-kind={e.shelfKind} style={{ ['--i' as string]: i } as CSSProperties}>
            <span className="shelf-chip__kind latin">{e.category}</span>
            <span className="shelf-chip__title display">{e.title}</span>
            <span className="shelf-chip__by">{e.summary}</span>
            {e.rating != null && <Stars value={e.rating} size={11} />}
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- 留言：彗星 ---------------- */
export function CometTicker({ messages, failed, onRetry }: { messages: GuestMessage[] | null; failed?: boolean; onRetry?: () => void }) {
  const w = worldByKey.guestbook;
  const list = messages ?? [];
  return (
    <section className="home-sec" data-hue={w.hue}>
      <SecHead world={w} />
      {failed && <ErrorState onRetry={onRetry} />}
      {!failed && list.length > 0 && (
        <div className="comet-ticker" aria-label="最近的留言">
          <div className="comet-ticker__track" style={{ ['--n' as string]: list.length } as CSSProperties}>
            {[...list, ...list].map((m, i) => (
              <figure key={`${m.id}-${i}`} className="comet-ticker__item" aria-hidden={i >= list.length || undefined}>
                <Sigil sigil={m.sigil} size={22} />
                <blockquote>{m.body}</blockquote>
                <figcaption>— {m.name}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
      <Link to="/guestbook" className="knob home-sec__cta">
        <span className="knob__cap">留下你的尾迹</span>
      </Link>
    </section>
  );
}

/* ---------------- 刻度：数字 ---------------- */
function Meter({ label, value, active, hue, format, unknown }: { label: string; value: number; active: boolean; hue: string; format?: (n: number) => string; unknown?: boolean }) {
  const n = useCountUp(value, active);
  return (
    <div className="meter" data-hue={hue}>
      {/* unknown：数据还没读到（或读取失败），显示「—」而不是一个会让人误会的 0 */}
      <span className="meter__value mono">{unknown ? '—' : format ? format(n) : n}</span>
      <span className="meter__label">{label}</span>
    </div>
  );
}

export function Scale({ home, guests }: { home: HomeData | null; guests?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.3);
  const stats = home?.stats;
  const active = seen && !!home;
  const missingTags = !home || home.failed.some((kind) => kind !== 'files');
  return (
    <section className="scale" ref={ref} aria-label="星系规模">
      <Meter label="篇随笔" value={stats?.essays?.count ?? 0} active={active} hue="ember" unknown={!stats?.essays} />
      <Meter label="条笔记" value={stats?.notes?.count ?? 0} active={active} hue="glacier" unknown={!stats?.notes} />
      <Meter label="份书影音" value={stats?.shelf?.count ?? 0} active={active} hue="nebula" unknown={!stats?.shelf} />
      <Meter label="档案" value={home?.totalBytes ?? 0} active={active} hue="sol" format={(n) => formatBytes(n)} unknown={!stats?.files} />
      <Meter label="颗彗星" value={guests ?? 0} active={seen} hue="aurora" unknown={guests === undefined} />
      <Meter label="个标签" value={home?.tagCount ?? 0} active={active} hue="rose" unknown={missingTags} />
    </section>
  );
}
