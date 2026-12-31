import { Component, createRef, type ReactNode } from 'react';
import { worldByKey } from '../../config/worlds';
import type { Entry } from '../../content/corpus';

export type AtlasView = 'chart' | 'timeline' | 'tags';

interface Props {
  view: AtlasView;
  entries: Entry[];
  tag: string | null;
  reduced: boolean;
  children: ReactNode;
}

interface Anchor {
  node: Element;
  x: number;
  y: number;
}

function measure(root: HTMLElement, entries: Entry[], selectedTag: string | null) {
  const points = new Map<string, Anchor>();
  const tags = new Map<string, Anchor>();
  // 飞行层在投影之后，若中途切换，当前帧的坐标就会覆盖原定终点。
  for (const node of root.querySelectorAll('[data-atlas-entry], [data-atlas-tag]')) {
    const rect = node.getBoundingClientRect();
    const point = { node, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const key = node.getAttribute('data-atlas-entry');
    if (key) points.set(key, point);
    else tags.set(node.getAttribute('data-atlas-tag') ?? '', point);
  }
  if (tags.size) {
    // 每条内容只跟随一个标签。点击星云标签时，所有匹配条目从这个标签展开。
    for (const entry of entries) {
      const key = `${entry.kind}:${entry.id}`;
      const tag = selectedTag && entry.tags.includes(selectedTag) ? selectedTag : entry.tags[0];
      const anchor = tags.get(tag ?? '');
      if (anchor && !points.has(key)) points.set(key, anchor);
    }
  }
  return points;
}

/** 在 React 替换旧投影之前读取位置，包括从标签链接或浏览器历史触发的切换。 */
export class AtlasProjection extends Component<Props> {
  private root = createRef<HTMLDivElement>();
  private layer = createRef<HTMLDivElement>();
  private cancel?: () => void;

  getSnapshotBeforeUpdate(prev: Props) {
    if (prev.view === this.props.view || this.props.reduced || !Element.prototype.animate || !this.root.current) return null;
    return measure(this.root.current, prev.entries, this.props.tag ?? prev.tag);
  }

  componentDidUpdate(prev: Props, _state: unknown, start: Map<string, Anchor> | null) {
    if (prev.view === this.props.view && prev.tag === this.props.tag && prev.entries === this.props.entries && !this.props.reduced) return;
    this.cancel?.();
    const layer = this.layer.current;
    if (!start || !layer || !this.root.current) return;

    const { entries, tag, view } = this.props;
    const end = measure(this.root.current, entries, tag ?? prev.tag);
    const flights: Animation[] = [];
    const targets: Element[] = [];
    for (const entry of entries) {
      const key = `${entry.kind}:${entry.id}`;
      const from = start.get(key);
      const to = end.get(key);
      if (!from || !to) continue;
      // 远离视口的时间线行直接就位，避免从几千像素外同时飞入大量星点。
      if (Math.max(from.y, to.y) > innerHeight * 1.4 || Math.min(from.y, to.y) < -innerHeight * 0.4) continue;

      const dot = document.createElement('span');
      dot.dataset.atlasEntry = key;
      dot.style.color = worldByKey[entry.kind].color;
      layer.append(dot);
      if (view !== 'tags') {
        to.node.setAttribute('data-arriving', '');
        targets.push(to.node);
      }
      const frames = [
        { transform: `translate(${from.x}px, ${from.y}px)`, opacity: 1 },
        { opacity: 1, offset: 0.8 },
        { transform: `translate(${to.x}px, ${to.y}px)`, opacity: view === 'tags' ? 0 : 1 },
      ];
      flights.push(dot.animate(frames, { duration: 460, easing: 'cubic-bezier(0.22, 0.7, 0.24, 1)', fill: 'both' }));
    }
    if (!flights.length) return;

    const finish = () => {
      flights[0].onfinish = null;
      flights[0].oncancel = null;
      for (const animation of flights) animation.cancel();
      for (const target of targets) target.removeAttribute('data-arriving');
      layer.replaceChildren();
      window.removeEventListener('resize', finish);
      window.removeEventListener('scroll', finish);
      this.cancel = undefined;
    };
    flights[0].onfinish = finish;
    flights[0].oncancel = finish;
    this.cancel = finish;
    window.addEventListener('resize', finish);
    window.addEventListener('scroll', finish);
  }

  componentWillUnmount() {
    this.cancel?.();
  }

  render() {
    return (
      <div ref={this.root}>
        {this.props.children}
        <div ref={this.layer} className="atlas-flight" aria-hidden="true" />
      </div>
    );
  }
}
