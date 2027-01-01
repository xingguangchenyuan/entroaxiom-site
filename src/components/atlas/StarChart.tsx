import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Entry } from '../../content/corpus';
import type { ContentType } from '../../content/types';
import { worldByKey } from '../../config/worlds';

const KINDS: ContentType[] = ['essays', 'notes', 'shelf', 'files'];
const SIZE = 1000;
const C = SIZE / 2;
const R_IN = 90;
const R_OUT = 440;

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export interface Star {
  e: Entry;
  x: number;
  y: number;
  r: number;
  color: string;
}

/**
 * 极坐标星盘布局：
 *  - 角度：按模块分四个扇区（随笔/笔记/书影音/文件），扇区内按 id 哈希散开；
 *  - 半径：时间。越新越靠近中心的“视界”，越久远越往外飘；
 *  - 星等：标签越多越亮。
 */
function layoutStars(entries: Entry[]): Star[] {
  const dated = entries.map((e) => (e.date ? Date.parse(e.date) : NaN)).filter((t) => !Number.isNaN(t));
  const min = dated.length ? Math.min(...dated) : 0;
  const max = dated.length ? Math.max(...dated) : 1;
  const span = Math.max(1, max - min);
  return entries.map((e) => {
    const k = Math.max(0, KINDS.indexOf(e.kind));
    const h = hash(`${e.kind}:${e.id}`);
    const sector = (Math.PI * 2) / KINDS.length;
    const a = -Math.PI / 2 + k * sector + sector * (0.12 + ((h % 1000) / 1000) * 0.76);
    const t = e.date ? Date.parse(e.date) : NaN;
    const age = Number.isNaN(t) ? 0.95 : 1 - (t - min) / span;
    const jitter = (((h >>> 10) % 100) / 100 - 0.5) * 40;
    const rad = R_IN + 30 + age * (R_OUT - R_IN - 60) + jitter;
    return { e, x: C + Math.cos(a) * rad, y: C + Math.sin(a) * rad, r: 3 + Math.min(4, e.tags.length) * 1.1, color: worldByKey[e.kind].color };
  });
}

interface Props {
  entries: Entry[];
  hidden: Set<ContentType>;
  tag: string | null;
  onTag: (t: string | null) => void;
}

interface Preview {
  star: Star;
  source: 'mouse' | 'keyboard' | 'touch';
}

/**
 * 星盘：SVG 圆形星图。悬停/聚焦一颗星时，与它共享标签的星被连成星座；
 * 选择一个标签（来自侧栏）时，该标签下的星全部点亮并按时间顺序连线。
 */
export function StarChart({ entries, hidden, tag, onTag }: Props) {
  const navigate = useNavigate();
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const stars = useMemo(() => layoutStars(entries), [entries]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const visible = useMemo(() => stars.filter((s) => !hidden.has(s.e.kind)), [stars, hidden]);
  const selected = preview && visible.includes(preview.star) ? preview.star : null;

  useLayoutEffect(() => setPreview(null), [tag, hidden, entries]);

  useLayoutEffect(() => {
    if (preview?.source === 'touch' && window.matchMedia('(max-width: 960px)').matches) {
      cardRef.current?.querySelector('.chart__card-title')?.scrollIntoView({ block: 'nearest' });
    }
  }, [preview]);

  // 窄屏上星盘比屏幕宽（星点才点得中）：初始把视界滚到中间，而不是从最左边开始
  useLayoutEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    const center = () => {
      const over = st.scrollWidth - st.clientWidth;
      if (over > 8) st.scrollLeft = over / 2;
    };
    center();
    window.addEventListener('resize', center);
    return () => window.removeEventListener('resize', center);
  }, []);

  const lit = useMemo(() => {
    if (tag) return visible.filter((s) => s.e.tags.includes(tag)).sort((a, b) => (a.e.date ?? '').localeCompare(b.e.date ?? ''));
    if (selected) {
      const ts = new Set(selected.e.tags);
      return visible.filter((s) => s === selected || s.e.tags.some((t) => ts.has(t)));
    }
    return [];
  }, [tag, selected, visible]);
  const litSet = new Set(lit);

  const lines: [Star, Star][] = [];
  if (tag) for (let i = 1; i < lit.length; i++) lines.push([lit[i - 1], lit[i]]);
  else if (selected) lit.forEach((s) => s !== selected && lines.push([selected, s]));

  const tabStop = selected ?? lit[0] ?? visible[0];
  const focusStar = (i: number) => stageRef.current?.querySelectorAll<SVGGElement>('.chart__star')[i]?.focus();
  const closePreview = () => {
    if (selected && cardRef.current?.contains(document.activeElement)) focusStar(visible.indexOf(selected));
    setPreview(null);
  };
  const chooseTag = (next: string | null) => {
    cardRef.current?.focus({ preventScroll: true });
    setPreview(null);
    onTag(next);
  };

  const onStarKey = (event: KeyboardEvent<SVGGElement>, index: number) => {
    const { key } = event;
    if (key === 'Enter') {
      event.preventDefault();
      navigate(visible[index].e.to);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      setPreview({ star: visible[index], source: 'keyboard' });
      return;
    }
    if (!['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const delta = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
    let next = (index + delta + visible.length) % visible.length;
    if (key === 'Home') next = 0;
    if (key === 'End') next = visible.length - 1;
    focusStar(next);
  };

  // 触摸产生的焦点和合成鼠标事件不能代替第一次轻点。用实际屏幕距离选最近的星，
  // 星点密集时仍能命中较小的一颗，横滑取消点击时也不会触发导航。
  const onTap = (event: MouseEvent<SVGSVGElement>) => {
    if (!touching.current) return;
    touching.current = false;
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = rect.width / SIZE;
    let nearest: Star | null = null;
    let radius = 24;
    for (const star of visible) {
      const distance = Math.hypot(event.clientX - rect.left - star.x * scale, event.clientY - rect.top - star.y * scale);
      if (distance < radius) {
        nearest = star;
        radius = distance;
      }
    }
    if (!nearest) setPreview(null);
    else if (selected === nearest && preview?.source === 'touch') navigate(nearest.e.to);
    else setPreview({ star: nearest, source: 'touch' });
  };

  return (
    <div
      className={`chart${lit.length ? ' is-focused' : ''}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && selected) closePreview();
      }}
    >
      <div className="chart__stage" ref={stageRef}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="chart__svg"
        role="group"
        aria-label="内容星盘，方向键切换星点，回车打开，Tab 进入摘要"
        onPointerDown={(event) => { touching.current = event.pointerType === 'touch' || event.pointerType === 'pen'; }}
        onPointerCancel={() => { touching.current = false; }}
        onClickCapture={onTap}
      >
        <defs>
          <radialGradient id="chart-core">
            <stop offset="0" stopColor="var(--chart-core)" />
            <stop offset="0.7" stopColor="var(--chart-core)" />
            <stop offset="0.86" stopColor="var(--chart-edge)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--mist-lilac)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* 同心时间环 */}
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <circle key={f} cx={C} cy={C} r={R_IN + f * (R_OUT - R_IN)} className="chart__ring" />
        ))}
        {/* 扇区分割与铭文 */}
        {KINDS.map((k, i) => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / KINDS.length;
          const mid = a + Math.PI / KINDS.length;
          return (
            <g key={k} data-hue={worldByKey[k].hue}>
              <line x1={C + Math.cos(a) * R_IN} y1={C + Math.sin(a) * R_IN} x2={C + Math.cos(a) * (R_OUT + 30)} y2={C + Math.sin(a) * (R_OUT + 30)} className="chart__spoke" />
              <text x={C + Math.cos(mid) * (R_OUT + 34)} y={C + Math.sin(mid) * (R_OUT + 34)} className="chart__label" fill="var(--hue)" textAnchor="middle" dominantBaseline="middle">
                {worldByKey[k].latin.toUpperCase()} · {worldByKey[k].module}
              </text>
            </g>
          );
        })}
        {lines.map(([a, b], i) => (
          <line
            key={i}
            x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            className="chart__line"
            data-hue={worldByKey[a.e.kind].hue}
            stroke={tag ? 'var(--chart-highlight)' : 'var(--hue)'}
          />
        ))}
        <circle cx={C} cy={C} r={R_IN} fill="url(#chart-core)" className="chart__core" />
        <text x={C} y={C - 6} className="chart__core-t" textAnchor="middle">NUNC</text>
        <text x={C} y={C + 16} className="chart__core-s" textAnchor="middle">此刻</text>

        {visible.map((s, i) => {
          const on = litSet.has(s) || selected === s;
          return (
            <g
              key={`${s.e.kind}:${s.e.id}`}
              className={`chart__star${on ? ' is-lit' : ''}`}
              transform={`translate(${s.x} ${s.y})`}
              style={{ ['--c' as string]: s.color } as CSSProperties}
              data-hue={worldByKey[s.e.kind].hue}
              tabIndex={tabStop === s ? 0 : -1}
              role="link"
              aria-label={`${worldByKey[s.e.kind].module}：${s.e.title}`}
              aria-controls="chart-preview"
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse' && !cardRef.current?.querySelector('a:focus-visible, button:focus-visible')) {
                  setPreview({ star: s, source: 'mouse' });
                }
              }}
              onFocus={() => {
                if (!touching.current) setPreview({ star: s, source: 'keyboard' });
              }}
              onClick={() => navigate(s.e.to)}
              onKeyDown={(event) => onStarKey(event, i)}
            >
              <circle r={s.r * 3.2} className="chart__halo" />
              <circle r={s.r} className="chart__dot" data-atlas-entry={`${s.e.kind}:${s.e.id}`} />
            </g>
          );
        })}
      </svg>
      </div>

      <div className="chart__card" id="chart-preview" ref={cardRef} aria-live="polite" tabIndex={-1}>
        {selected ? (
          <>
            <p className="chart__card-meta" data-hue={worldByKey[selected.e.kind].hue}>
              {worldByKey[selected.e.kind].module}
              {selected.e.date && <time>{selected.e.date.slice(0, 10)}</time>}
            </p>
            <p className="chart__card-title"><Link to={selected.e.to}>{selected.e.title}</Link></p>
            {selected.e.summary && <p className="chart__card-sum">{selected.e.summary}</p>}
            {selected.e.tags.length > 0 && (
              <p className="chart__card-tags">
                {selected.e.tags.map((t) => (
                  <button key={t} type="button" className="tag" onClick={() => chooseTag(t)}>{t}</button>
                ))}
              </p>
            )}
            <button type="button" className="text-action" onClick={closePreview}>{tag ? '返回星座' : '关闭预览'}</button>
          </>
        ) : tag ? (
          <>
            <p className="chart__card-title">「{tag}」座 · {lit.length} 颗星</p>
            <ul className="chart__card-list" role="list">
              {lit.map((s) => (
                <li key={`${s.e.kind}:${s.e.id}`}>
                  <Link to={s.e.to} style={{ ['--c' as string]: s.color } as CSSProperties} data-hue={worldByKey[s.e.kind].hue}>{s.e.title}</Link>
                </li>
              ))}
            </ul>
            <button type="button" className="text-action" onClick={() => chooseTag(null)}>解散星座</button>
          </>
        ) : !visible.length ? (
          <p className="chart__hint">当前没有可见的星点，请在上方选择有内容的栏目。</p>
        ) : (
          <p className="chart__hint">
            <span className="only-wide">悬停或聚焦星点查看摘要和相关内容。用方向键切换星点，按回车打开。</span>
            <span className="only-mob">左右滑动星盘，轻点星点预览，再点一次打开。</span>
          </p>
        )}
      </div>
    </div>
  );
}
