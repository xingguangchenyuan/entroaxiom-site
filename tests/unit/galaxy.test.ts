import { afterEach, expect, it, vi } from 'vitest';
import { Galaxy, type LabelFrame } from '../../src/lib/galaxy';

// 记录每帧实际贴到主画布的图层及其渐变色，忽略路径绘制。
function makeCanvas() {
  const stops: string[] = [];
  const layers: { stops: string[] }[] = [];
  const gradient = () => ({ addColorStop: (_offset: number, color: string) => stops.push(color) });
  const methods = {
    createRadialGradient: gradient,
    createLinearGradient: gradient,
    createImageData: () => ({ data: [] }),
    clearRect: () => (layers.length = 0),
    drawImage: (source: { stops: string[] }) => layers.push(source),
  };
  const noop = () => undefined;
  const ctx = new Proxy(methods, { get: (target, key) => Reflect.get(target, key) ?? noop });
  return { style: {}, getContext: () => ctx, stops, layers };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it('Galaxy 在减少动态效果下同尺寸切换主题，立即重绘并保留行星位置与焦点', () => {
  const createElement = vi.fn(makeCanvas);
  vi.stubGlobal('document', { createElement });
  const stage = makeCanvas();
  const onLabels = vi.fn<(frames: LabelFrame[]) => void>();
  const galaxy = new Galaxy(stage as unknown as HTMLCanvasElement, { reduced: true, mobile: false, theme: 'dark', onLabels });
  galaxy.resize(520, 1);
  galaxy.start();
  galaxy.setHovered('notes');
  const darkLayers = [...stage.layers];
  const darkLabels = onLabels.mock.lastCall![0];
  expect(darkLabels).toHaveLength(5);
  expect(darkLabels.filter((label) => label.active).map((label) => label.key)).toEqual(['notes']);

  onLabels.mockClear();
  galaxy.setTheme('light');
  expect(stage.layers).toHaveLength(darkLayers.length);
  expect(stage.layers.some((layer) => darkLayers.includes(layer))).toBe(false);
  expect(stage.layers[0].stops).not.toEqual(darkLayers[0].stops);
  expect(onLabels).toHaveBeenCalledWith(darkLabels.map((label) => ({ ...label, alpha: 1 })));

  createElement.mockClear();
  galaxy.setTheme('light');
  expect(createElement).not.toHaveBeenCalled();
  expect(onLabels).toHaveBeenCalledTimes(1);
});
