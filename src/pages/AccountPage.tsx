import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ApiRequestError } from '../content/api';
import type { ContentType, FavoriteType, SigilKey } from '../content/types';
import { useCorpus } from '../hooks/useCorpus';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate, formatDateTime } from '../lib/format';
import { nicknameProblem } from '../lib/memberForm';
import { Sigil, SIGIL_KEYS, SIGIL_META } from '../components/guestbook/Sigil';
import { Knob } from '../components/ui/Knob';
import { IconCheck, IconEdit, IconLogout } from '../components/ui/Icons';
import { EmptyState } from '../components/state/EmptyState';

/** 收藏契约用单数（essay），语料表用复数（essays），这里是两者唯一的换算点 */
const TYPE_META: Record<FavoriteType, { corpus: ContentType; label: string; latin: string; path: string }> = {
  essay: { corpus: 'essays', label: '随笔', latin: 'Essays', path: '/essays' },
  note: { corpus: 'notes', label: '笔记', latin: 'Notes', path: '/notes' },
  shelf: { corpus: 'shelf', label: '书影音', latin: 'Shelf', path: '/shelf' },
  file: { corpus: 'files', label: '文件', latin: 'Archive', path: '/files' },
};

const TYPE_ORDER: FavoriteType[] = ['essay', 'note', 'shelf', 'file'];

/**
 * 个人中心：一张「坐标卡」。
 *
 * 左边是身份（星符、称呼、邮箱、登出），右边是收藏 —— 收藏只存了 type + id，
 * 标题与链接从全站语料里取；取不到的（内容转为私密或已删除）如实标成「已不在公开范围」。
 */
export function AccountPage() {
  useDocumentTitle('我的坐标');
  const navigate = useNavigate();
  const { member, status, favorites, updateProfile, logout, unavailable } = useAuth();
  const corpus = useCorpus();

  const [nickname, setNickname] = useState(member?.nickname ?? '');
  const [savingName, setSavingName] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState<SigilKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // 会员信息刷新（比如另一个标签页改过）后，把输入框同步回来。
  // 依赖只取 id / nickname：换星符同样会产生新的 member 对象，若依赖整个 member，
  // 正在输入、还没保存的称呼会被这次更新冲掉（保存按钮也随之变回 disabled）。
  const memberId = member?.id;
  const memberNickname = member?.nickname;
  useEffect(() => {
    if (memberNickname !== undefined) setNickname(memberNickname);
  }, [memberId, memberNickname]);

  const entries = useMemo(() => {
    const map = new Map<string, { title: string; to: string; meta?: string }>();
    if (corpus.status === 'ready') {
      for (const e of corpus.corpus.entries) {
        const type = (Object.keys(TYPE_META) as FavoriteType[]).find((t) => TYPE_META[t].corpus === e.kind);
        if (!type) continue;
        map.set(`${type}:${e.id}`, { title: e.title, to: e.to, meta: formatDate(e.date) });
      }
    }
    return map;
  }, [corpus]);

  const grouped = useMemo(() => {
    const groups: Record<FavoriteType, string[]> = { essay: [], note: [], shelf: [], file: [] };
    for (const key of favorites) {
      const [type] = key.split(':') as [FavoriteType];
      if (groups[type]) groups[type].push(key);
    }
    return groups;
  }, [favorites]);

  if (status === 'loading') {
    return (
      <main id="main" className="page account" data-hue="sol" tabIndex={-1} aria-busy="true">
        <div className="skeleton"><div className="skeleton__row" /><div className="skeleton__row" /></div>
      </main>
    );
  }
  if (!member) return <Navigate to="/login" state={{ from: '/account' }} replace />;

  const avatar: SigilKey = member.avatar ?? 'moon';
  const total = favorites.size;

  const saveNickname = async (e: FormEvent) => {
    e.preventDefault();
    if (savingName || !member) return;
    const problem = nicknameProblem(nickname);
    if (problem) {
      setError(problem);
      return;
    }
    if (nickname.trim() === member.nickname) return;
    setSavingName(true);
    setError(null);
    setNotice(null);
    try {
      await updateProfile({ nickname: nickname.trim() });
      setNotice('称呼已更新。');
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : '没能保存，稍后再试。');
    } finally {
      setSavingName(false);
    }
  };

  const pickAvatar = async (key: SigilKey) => {
    if (savingAvatar || key === member.avatar) return;
    setSavingAvatar(key);
    setError(null);
    try {
      await updateProfile({ avatar: key });
      setNotice(`星符已换成${SIGIL_META[key].name}。`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : '没能保存，稍后再试。');
    } finally {
      setSavingAvatar(null);
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <main id="main" className="page account" data-hue="sol" tabIndex={-1}>
      <header className="account__head">
        <p className="latin account__latin">Coordinate · Member</p>
        <h1 className="account__title display">我的坐标</h1>
        <p className="account__sub readout">
          {member.email} · 自 {formatDateTime(member.createdAt)} 起在轨
        </p>
      </header>

      <div className="account__grid">
        <section className="account__card glass lit" aria-labelledby="account-id-title">
          <h2 id="account-id-title" className="account__card-title">身份</h2>

          <div className="account__id">
            <span className="account__avatar" style={{ ['--c' as string]: SIGIL_META[avatar].color } as CSSProperties}>
              <Sigil sigil={avatar} size={64} />
            </span>
            <div>
              <p className="account__nickname display">{member.nickname}</p>
              <p className="readout">{member.email}</p>
            </div>
          </div>

          <form className="account__form" onSubmit={saveNickname} noValidate>
            <label className="auth-label" htmlFor="account-nickname">称呼</label>
            <div className="account__name-row">
              <input
                id="account-nickname"
                className="slot"
                value={nickname}
                maxLength={48}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="nickname"
              />
              <Knob type="submit" tone="dark" size="sm" busy={savingName} disabled={savingName || nickname.trim() === member.nickname}>
                <IconEdit size={14} /> 保存
              </Knob>
            </div>
          </form>

          <fieldset className="auth-sigils account__sigils">
            <legend className="auth-label">星符<span className="auth-hint">换一个印记</span></legend>
            <div className="auth-sigils__row">
              {SIGIL_KEYS.map((k) => (
                <label
                  key={k}
                  className={`auth-sigil${avatar === k ? ' is-on' : ''}`}
                  style={{ ['--c' as string]: SIGIL_META[k].color } as CSSProperties}
                  aria-busy={savingAvatar === k || undefined}
                >
                  <input
                    type="radio"
                    name="account-avatar"
                    value={k}
                    checked={avatar === k}
                    className="sr-only"
                    onChange={() => void pickAvatar(k)}
                  />
                  <Sigil sigil={k} size={30} />
                  <span className="auth-sigil__name">{SIGIL_META[k].name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p className="auth-notice auth-notice--err" role="alert">{error}</p>}
          {notice && <p className="auth-notice auth-notice--ok" role="status">{notice}</p>}
          {unavailable && <p className="auth-notice auth-notice--info" role="status">账号服务当前不可用，改动可能不会保存。</p>}

          <div className="account__actions">
            <Knob tone="dark" onClick={() => void signOut()} busy={signingOut} disabled={signingOut}>
              <IconLogout size={15} /> {signingOut ? '正在退出…' : '退出登录'}
            </Knob>
            <Link className="text-action" to="/guestbook">去留言区</Link>
          </div>
        </section>

        <section className="account__card glass account__favs" aria-labelledby="account-fav-title">
          <h2 id="account-fav-title" className="account__card-title">
            收藏<span className="account__count mono">{total}</span>
          </h2>

          {total === 0 ? (
            <EmptyState message="还没有收藏" hint="在随笔、笔记、书影音或文件页点一下星标，它就会排到这里的轨道上。" />
          ) : (
            <div className="account__groups">
              {TYPE_ORDER.filter((t) => grouped[t].length > 0).map((type) => (
                <section key={type} className="account__group" aria-labelledby={`fav-${type}`}>
                  <h3 id={`fav-${type}`} className="account__group-title">
                    <span className="latin">{TYPE_META[type].latin}</span>
                    <span>{TYPE_META[type].label}</span>
                    <span className="account__count mono">{grouped[type].length}</span>
                  </h3>
                  <ul className="account__fav-list" role="list">
                    {grouped[type].map((key) => {
                      const hit = entries.get(key);
                      if (!hit) {
                        return (
                          <li key={key} className="account__fav is-missing">
                            <span className="account__fav-title">这条内容已不在公开范围</span>
                            <span className="readout">{key.split(':')[1]}</span>
                          </li>
                        );
                      }
                      return (
                        <li key={key} className="account__fav">
                          <Link to={hit.to} className="account__fav-link">
                            <span className="account__fav-title">{hit.title}</span>
                            {hit.meta && <span className="readout">{hit.meta}</span>}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <Link className="text-action account__group-more" to={TYPE_META[type].path}>
                    去{TYPE_META[type].label} <IconCheck size={13} />
                  </Link>
                </section>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
