import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as memberApi from '../content/authApi';
import { favoriteKey } from '../content/authApi';
import { ApiRequestError } from '../content/api';
import type { FavoriteType, Member, SigilKey } from '../content/types';

export interface RegisterPayload {
  email: string;
  password: string;
  nickname?: string;
  avatar?: SigilKey;
}

interface AuthContextValue {
  /** 当前登录的会员；未登录为 null */
  member: Member | null;
  /** loading：首次向 /auth/me 问「我是谁」还没回来 */
  status: 'loading' | 'ready';
  /** 账号服务本身不可用（没接后端 / 演示构建），页面据此说人话 */
  unavailable: boolean;
  /** 已收藏的键集合，元素形如 `essay:xxx` */
  favorites: ReadonlySet<string>;
  login: (email: string, password: string) => Promise<Member>;
  register: (payload: RegisterPayload) => Promise<Member>;
  logout: () => Promise<void>;
  updateProfile: (patch: { nickname?: string; avatar?: SigilKey | null }) => Promise<Member>;
  isFavorite: (type: FavoriteType, id: string) => boolean;
  /** 返回切换后的状态；未登录时抛 401 */
  toggleFavorite: (type: FavoriteType, id: string) => Promise<boolean>;
  refreshFavorites: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * 会员会话的唯一真相。
 *
 * 会话是 httpOnly Cookie，JS 读不到 token，所以启动时只能问一次 `/api/public/auth/me`：
 * 401 就是匿名（正常状态），其他错误说明账号服务没接上（演示构建 / 后端没起），
 * 后者用 unavailable 暴露出去，免得登录页把「接口不存在」当成「密码错了」。
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<Member | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [unavailable, setUnavailable] = useState(false);
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(() => new Set());

  const memberRef = useRef<Member | null>(null);
  const favoritesRef = useRef<ReadonlySet<string>>(favorites);
  memberRef.current = member;
  favoritesRef.current = favorites;

  const loadFavorites = useCallback(async () => {
    const items = await memberApi.listFavorites();
    setFavorites(new Set(items.map((f) => favoriteKey(f.type, f.id))));
  }, []);

  useEffect(() => {
    let alive = true;
    memberApi
      .fetchMe()
      .then((me) => {
        if (!alive) return;
        setMember(me ?? null);
        setStatus('ready');
        if (me) {
          void loadFavorites().catch(() => {
            /* 收藏列表拉不到不该挡住页面 */
          });
        }
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setMember(null);
        setStatus('ready');
        // 只有「接口不存在 / 连不上」才算账号服务不可用；5xx 也只是暂时性，仍允许重试登录
        if (err instanceof ApiRequestError) setUnavailable(err.status === 404 || err.code === 'ENDPOINT_NOT_FOUND' || err.code === 'NETWORK_ERROR');
      });
    return () => {
      alive = false;
    };
  }, [loadFavorites]);

  const applyMember = useCallback(
    (next: Member) => {
      setMember(next);
      setUnavailable(false);
      return next;
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const me = applyMember(await memberApi.loginMember({ email, password }));
      await loadFavorites().catch(() => setFavorites(new Set()));
      return me;
    },
    [applyMember, loadFavorites],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const me = applyMember(await memberApi.registerMember(payload));
      await loadFavorites().catch(() => setFavorites(new Set()));
      return me;
    },
    [applyMember, loadFavorites],
  );

  const logout = useCallback(async () => {
    try {
      await memberApi.logoutMember();
    } finally {
      setMember(null);
      setFavorites(new Set());
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: { nickname?: string; avatar?: SigilKey | null }) => {
      const me = applyMember(await memberApi.updateMemberProfile(patch));
      return me;
    },
    [applyMember],
  );

  const isFavorite = useCallback((type: FavoriteType, id: string) => favoritesRef.current.has(favoriteKey(type, id)), []);

  const toggleFavorite = useCallback(async (type: FavoriteType, id: string) => {
    if (!memberRef.current) throw new ApiRequestError('请先登录再收藏', 401, 'UNAUTHORIZED');
    const key = favoriteKey(type, id);
    const wasFavorite = favoritesRef.current.has(key);
    const flip = (on: boolean) =>
      setFavorites((prev) => {
        const next = new Set(prev);
        if (on) next.add(key);
        else next.delete(key);
        return next;
      });

    // 先改界面再去请求：收藏是低风险操作，等一个网络来回会让星标卡顿
    flip(!wasFavorite);
    try {
      if (wasFavorite) await memberApi.removeFavorite(type, id);
      else await memberApi.addFavorite(type, id);
      return !wasFavorite;
    } catch (err) {
      flip(wasFavorite);
      throw err;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      member,
      status,
      unavailable,
      favorites,
      login,
      register,
      logout,
      updateProfile,
      isFavorite,
      toggleFavorite,
      refreshFavorites: loadFavorites,
    }),
    [member, status, unavailable, favorites, login, register, logout, updateProfile, isFavorite, toggleFavorite, loadFavorites],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 <AuthProvider> 内部使用');
  return ctx;
}
