import { useId } from 'react';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  label: string;
}

/** 分段控制：滑块用 CSS 变量定位，切换时有弹性滑动 */
export function Segmented<T extends string>({ value, options, onChange, label }: SegmentedProps<T>) {
  const name = useId();
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="seg" role="radiogroup" aria-label={label} style={{ ['--n' as string]: options.length, ['--i' as string]: i }}>
      <span className="seg__thumb" aria-hidden="true" />
      {options.map((o, index) => (
        <label key={o.value} className="seg__item">
          <input type="radio" name={name} value={o.value} checked={index === i} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}
