import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { fetchFavoriteCounts } from '../../content/authApi';
import type { FavoriteType } from '../../content/types';
import { IconStar } from '../ui/Icons';

interface Props {
  type: FavoriteType;
  id: string;
  /** 是否显示全站收藏数（列表里太吵，详情页才打开） */
  showCount?: boolean;
  className?: string;
}

/**
 * 星标收藏。
 *
 * 未登录时点击不弹错，而是带着来路跳去登录页 —— 登录成功后回到同一条内容上。
 * 收藏本身是幂等接口，这里仍然先乐观改界面、失败再回滚：星标必须立刻响应。
 */
export function FavoriteButton({ type, id, showCount = true, className = '' }: Props) {
  const { member, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const active = isFavorite(type, id);

  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!showCount) return;
    let alive = true;
    fetchFavoriteCounts(type, [id])
      .then((counts) => {
        if (alive) setCount(counts[id] ?? 0);
      })
      .catch(() => {
        /* 计数拿不到就不显示数字，不影响收藏本身 */
      });
    return () => {
      alive = false;
    };
  }, [type, id, showCount]);

  const toggle = async () => {
    if (!member) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const now = await toggleFavorite(type, id);
      setCount((c) => Math.max(0, (c ?? 0) + (now ? 1 : -1)));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`fav${active ? ' is-on' : ''}${className ? ` ${className}` : ''}`}
        aria-pressed={active}
        aria-busy={busy || undefined}
        title={member ? (active ? '取消收藏' : '收藏') : '登录后可收藏'}
        onClick={() => void toggle()}
      >
        <IconStar size={15} />
        <span className="fav__label">{active ? '已收藏' : '收藏'}</span>
        {showCount && count != null && count > 0 && <span className="fav__n mono">{count}</span>}
      </button>
      {failed && (
        <span className="fav__err" role="status">
          没保存上，再点一次
        </span>
      )}
    </>
  );
}
