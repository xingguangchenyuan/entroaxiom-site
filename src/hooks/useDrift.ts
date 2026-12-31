import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { loadCorpus } from '../content/corpus';
import { driftTarget } from '../lib/exploration';

/** 暂无公开内容时随机翻开一张公理，加载失败时由星图提供重试。 */
export function useDrift(): () => void {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return useCallback(() => {
    loadCorpus()
      .then((corpus) => navigate(driftTarget(corpus, pathname, search)))
      .catch(() => navigate('/atlas'));
  }, [navigate, pathname, search]);
}
