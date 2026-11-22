import type { ReactNode } from 'react';
import { AxiomMark } from '../layout/AxiomMark';

interface Props {
  /** 视界玫瑰（登录）/ 极光绿（注册）：整页的强调色由它决定 */
  hue: 'rose' | 'aurora';
  /** 页眉的拉丁铭文，如 APERTURE · SIGN IN */
  latin: string;
  title: string;
  lede: string;
  /** 左侧的几条说明，每行一条 */
  notes: string[];
  /** 右侧面板里的表单 */
  children: ReactNode;
}

/**
 * 注册 / 登录共用的骨架：左边是「门」的说明与站标，右边是一块玻璃面板装表单。
 * 窄屏时说明收成标题与一两行提示，面板顶上来 —— 手机上先看到能操作的东西。
 */
export function AuthShell({ hue, latin, title, lede, notes, children }: Props) {
  return (
    <main id="main" className="page auth" data-hue={hue} tabIndex={-1}>
      <div className="auth__grid">
        <section className="auth__intro" aria-labelledby="auth-title">
          <span className="auth__mark" aria-hidden="true">
            <AxiomMark />
          </span>
          <p className="latin auth__latin">{latin}</p>
          <h1 id="auth-title" className="auth__title display">{title}</h1>
          <p className="auth__lede">{lede}</p>
          <ul className="auth__notes" role="list">
            {notes.map((n) => (
              <li key={n} className="auth__note">{n}</li>
            ))}
          </ul>
          {/* 装饰性的轨道：一条缓慢自转的椭圆 + 两颗小星，纯 CSS/SVG，不抢表单的注意力 */}
          <div className="auth__orbit" aria-hidden="true">
            <svg viewBox="0 0 320 320" focusable="false">
              <g fill="none" stroke="currentColor">
                <ellipse cx="160" cy="160" rx="150" ry="54" transform="rotate(-18 160 160)" strokeWidth="0.8" opacity="0.5" />
                <ellipse cx="160" cy="160" rx="122" ry="122" strokeWidth="0.5" opacity="0.22" strokeDasharray="2 6" />
                <ellipse cx="160" cy="160" rx="88" ry="30" transform="rotate(34 160 160)" strokeWidth="0.6" opacity="0.3" />
              </g>
              <circle cx="160" cy="160" r="3" fill="currentColor" opacity="0.8" />
              <circle cx="278" cy="96" r="1.6" fill="currentColor" opacity="0.7" />
              <circle cx="62" cy="232" r="1.2" fill="currentColor" opacity="0.55" />
            </svg>
          </div>
        </section>
        <section className="auth__panel glass lit">{children}</section>
      </div>
    </main>
  );
}
