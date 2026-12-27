import { loadCorpus, peekCorpus, type Corpus } from '../content/corpus';
import { invalidateContent } from '../content/changes';
import { useAsync } from './useAsync';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; corpus: Corpus };

/** 读取全站语料（带缓存）；error 状态可调用 retry 重新请求 */
export function useCorpus(): State & { retry: () => void } {
  const state = useAsync(loadCorpus, [], peekCorpus);
  if (state.status === 'ready') return { status: 'ready', corpus: state.data, retry: invalidateContent };
  if (state.status === 'error') {
    const message = state.error instanceof Error ? state.error.message : '加载失败';
    return { status: 'error', message, retry: invalidateContent };
  }
  return { status: 'loading', retry: invalidateContent };
}
