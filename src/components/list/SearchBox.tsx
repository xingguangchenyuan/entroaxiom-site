import { useLayoutEffect, useRef, useState } from 'react';
import { copy } from '../../config/site';
import { isImeComposing } from '../../lib/ime';
import { IconClose, IconSearch } from '../ui/Icons';

interface Props {
  label: string;
  placeholder: string;
  /** 当前 URL 里的关键词（外部清空、前进后退后同步草稿） */
  currentQuery: string;
  onSubmit: (q: string) => void;
}

/**
 * 搜索框：边输入边筛选（220ms 防抖后写入 URL）；Esc 或 × 清空。
 * 输入法组合输入（拼音未确认）期间不提交，避免半截拼音触发筛选。
 */
export function SearchBox({ label, placeholder, currentQuery, onSubmit }: Props) {
  const [draft, setDraft] = useState(currentQuery);
  const composing = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const submitRef = useRef(onSubmit);

  // 等待期间可能切换分类或排序，届时应在最新的筛选条件上提交关键词。
  useLayoutEffect(() => {
    submitRef.current = onSubmit;
  }, [onSubmit]);

  useLayoutEffect(() => {
    setDraft(currentQuery);
    return () => window.clearTimeout(timer.current);
  }, [currentQuery]);

  const schedule = (v: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!composing.current) submitRef.current(v.trim());
    }, 220);
  };

  const clear = () => {
    window.clearTimeout(timer.current);
    setDraft('');
    onSubmit('');
  };

  return (
    <div className="slot search-box">
      <IconSearch className="slot__icon" />
      <label className="sr-only" htmlFor="search-input">{label}</label>
      <input
        id="search-input"
        type="search"
        value={draft}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          setDraft(e.target.value);
          schedule(e.target.value);
        }}
        onCompositionStart={() => (composing.current = true)}
        onCompositionEnd={(e) => {
          composing.current = false;
          schedule((e.target as HTMLInputElement).value);
        }}
        onKeyDown={(e) => {
          // 组合输入中的回车 / Esc 属于输入法（上屏或取消候选），不当作提交 / 清空
          if (isImeComposing(e.nativeEvent)) return;
          if (e.key === 'Enter') {
            window.clearTimeout(timer.current);
            onSubmit(draft.trim());
          } else if (e.key === 'Escape' && draft) {
            e.preventDefault();
            clear();
          }
        }}
      />
      {draft !== '' && (
        <button
          type="button"
          className="search-box__clear"
          aria-label={copy.clearSearch}
          onClick={clear}
        >
          <IconClose size={15} />
        </button>
      )}
    </div>
  );
}
