import { useId } from 'react';

interface Props {
  className?: string;
  /**
   * 描边加粗倍率。原始文件的线宽（7 / 3.2 / 2.4 / 1.8）是按 484×264 的大图定的，
   * 缩到导航的 34px 后主笔画只剩 0.9px、余波不足 0.4px，会糊成一团；
   * 所以组件内统一按倍率加重，让 24–44px 这一档的每个尺寸都立得住。
   */
  weight?: number;
}

/**
 * 站标：一个 ∞ 形的轨道核心，向右散开成层层余波与星尘。
 * 造型源自 mark-dark.svg（蓝白 → 橙的横向渐变），这里只做等比加重，不改形状。
 */
const CORE =
  'M256 256 C306 164 416 112 416 256 C416 400 306 348 256 256 C206 164 96 112 96 256 C96 400 206 348 256 256Z';

/** 三层余波：越靠外越细、越淡，像被甩出去的轨道 */
const WAVES = [
  { d: 'M256 256 C312 158 434 98 434 256 C434 414 312 354 256 256', width: 3.2, opacity: 0.75 },
  { d: 'M256 256 C318 152 454 80 454 256 C454 432 318 360 256 256', width: 2.4, opacity: 0.52 },
  { d: 'M256 256 C326 146 476 56 476 256 C476 456 326 366 256 256', width: 1.8, opacity: 0.34 },
] as const;

/** 星尘：[cx, cy, r, opacity] */
const STARDUST = [
  [492, 206, 3.6, 0.9],
  [506, 264, 3, 0.8],
  [490, 320, 2.4, 0.7],
  [518, 178, 2.2, 0.6],
  [526, 240, 2.6, 0.55],
  [514, 348, 1.8, 0.5],
  [540, 298, 1.5, 0.45],
  [500, 140, 1.6, 0.4],
  [534, 208, 1.4, 0.35],
  [549, 262, 1.2, 0.3],
] as const;

export function AxiomMark({ className = '', weight = 2 }: Props) {
  // 同一页会渲染两次（顶栏 + 页脚），渐变 id 必须唯一，否则后者会引用到前者的定义
  const gid = `mark-${useId().replace(/:/g, '')}`;

  return (
    <svg className={className} viewBox="80 124 484 264" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="96" y1="0" x2="549" y2="0">
          <stop offset="0" stopColor="var(--mark-start)" />
          <stop offset="0.45" stopColor="var(--mark-mid)" />
          <stop offset="1" stopColor="var(--mark-end)" />
        </linearGradient>
      </defs>

      <g stroke={`url(#${gid})`} strokeLinecap="round" strokeLinejoin="round">
        <path d={CORE} strokeWidth={7 * weight} />
        {WAVES.map((w) => (
          <path key={w.d} d={w.d} strokeWidth={w.width * weight} opacity={w.opacity} />
        ))}
      </g>

      <g className="mark__dust" fill="var(--mark-end)">
        {STARDUST.map(([cx, cy, r, o]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r * weight} opacity={o} />
        ))}
      </g>
    </svg>
  );
}
