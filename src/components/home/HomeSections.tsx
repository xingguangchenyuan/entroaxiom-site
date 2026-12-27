import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { HomeData } from '../../content/contract.generated';
import { contentLink } from '../../content/corpus';
import type { GuestMessage } from '../../content/types';
import { axioms } from '../../config/axioms';
import { worldByKey } from '../../config/worlds';
import { useInView } from '../../hooks/useInView';
import { useCountUp } from '../../hooks/useCountUp';
import { formatBytes, formatDate } from '../../lib/format';
import { IconArrow, IconShuffle } from '../ui/Icons';
import { Sigil } from '../guestbook/Sigil';
import { Stars } from '../shelf/Stars';
import { ErrorState } from '../state/ErrorState';

/* ---------------- 今日神谕：每天抽一张公理牌 ---------------- */
function dayIndex(n: number, salt = 0, date = new Date()): number {
  const seed = date.getFullYear() * 372 + date.getMonth() * 31 + date.getDate() + salt * 7;
  return ((seed * 2654435761) >>> 0) % n;
}

export function Oracle() {
  const [salt, setSalt] = useState(0);
  const a = axioms[dayIndex(axioms.length, salt)];
  return (
    <section className="oracle" aria-labelledby="oracle-h" style={{ ['--c' as string]: a.color } as CSSProperties}>
      <div className="oracle__card" key={`${a.numeral}-${salt}`}>
        <span className="oracle__numeral latin">{a.numeral}</span>
        <p className="oracle__arcana latin">{a.arcana}</p>
        <h2 id="oracle-h" className="oracle__title display">{a.title}</h2>
        <p className="oracle__gloss">{a.gloss}</p>
      </div>
      <div className="oracle__side">
        <p className="home-kicker latin">Oraculum · 今日神谕</p>
        <p className="oracle__body">{a.body}</p>
        <div className="oracle__actions">
          {a.to && (
            <Link className="text-action" to={a.to}>
              {a.toLabel} <IconArrow size={14} />
            </Link>
          )}
          <button type="button" className="text-action" onClick={() => setSalt((s) => s + 1)}>
            <IconShuffle size={14} /> 再抽一张
          </button>
          <Link className="text-action" to="/axioms">
            全部七张牌
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 区块标题 ---------------- */
function SecHead({ latin, title, to, lead }: { latin: string; title: string; to?: string; lead?: string }) {
  return (
    <header className="home-sec__head">
      <div>
        <p className="home-kicker latin">{latin}</p>
        <h2 className="home-sec__title display">{title}</h2>
        {lead && <p className="home-sec__lead">{lead}</p>}
      </div>
      {to && (
        <Link to={to} className="text-action">
          全部 <IconArrow size={14} />
        </Link>
      )}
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
      <SecHead latin={`${w.latin} · ${w.body}`} title="最近的余烬" to={w.path} lead={w.motto} />
      {home?.failed.includes('essays') && <ErrorState onRetry={onRetry} />}
      <div className="essay-strip">
        {!home && <SkeletonRows n={3} />}
        {items.map((e, i) => (
          <Link key={e.id} to={contentLink(e.kind, e.id)} className={`essay-card glass glass--interactive lit${i === 0 ? ' essay-card--lead' : ''}`}>
            <span className="essay-card__date readout">{formatDate(undefined, e.date ?? undefined)}</span>
            <h3 className="essay-card__title display">{e.title}</h3>
            <p className="essay-card__sum">{e.summary}</p>
            <span className="tag">{e.category ?? '随笔'}</span>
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
      <SecHead latin={`${w.latin} · ${w.body}`} title="冷光下的笔记" to={w.path} lead={w.motto} />
      {home?.failed.includes('notes') && <ErrorState onRetry={onRetry} />}
      <ol className="note-ledger" role="list">
        {!home && <SkeletonRows n={4} />}
        {items.map((e, i) => (
          <li key={e.id}>
            <Link to={contentLink(e.kind, e.id)} className="note-ledger__row">
              <span className="note-ledger__n mono">{String(i + 1).padStart(2, '0')}</span>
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
      <SecHead latin={`${w.latin} · ${w.body}`} title="借来的星光" to={w.path} lead={w.motto} />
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
      <SecHead latin={`${w.latin} · ${w.body}`} title="掠过的彗星" to={w.path} lead={w.motto} />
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
