import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as memberApi from '../content/authApi';
import { favoriteKey } from '../content/authApi';
import { ApiRequestError } from '../content/api';
import { subscribeContentChanges } from '../content/changes';
import type { FavoriteRef, FavoriteType, Member, SigilKey } from '../content/types';
import { AuthContext, type AuthContextValue } from './useAuth';

export type RegisterPayload = memberApi.RegisterInput;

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

  const [favoriteSummaries, setFavoriteSummaries] = useState<ReadonlyMap<string, FavoriteRef['summary']>>(() => new Map());
  const [favoriteStatus, setFavoriteStatus] = useState<AuthContextValue['favoriteStatus']>('loading');
  const favoriteRequest = useRef(0);
  const memberRef = useRef<Member | null>(null);
  const favoritesRef = useRef<ReadonlySet<string>>(favorites);
  memberRef.current = member;
  favoritesRef.current = favorites;

  const loadFavorites = useCallback(async () => {
    const request = ++favoriteRequest.current;
    setFavoriteStatus('loading');
    try {
      const items = await memberApi.listFavorites();
      if (request !== favoriteRequest.current) return;
      const summaries = new Map(items.map((f) => [favoriteKey(f.type, f.id), f.summary]));
      setFavoriteSummaries(summaries);
      setFavorites(new Set(summaries.keys()));
      setFavoriteStatus('ready');
    } catch {
      if (request === favoriteRequest.current) setFavoriteStatus('error');
    }
  }, []);

  useEffect(() => subscribeContentChanges(() => {
    if (memberRef.current) void loadFavorites();
  }), [loadFavorites]);

  useEffect(() => {
    let alive = true;
    memberApi
      .fetchMe()
      .then((me) => {
        if (!alive) return;
        setMember(me ?? null);
        setStatus('ready');
        if (me) void loadFavorites();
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
      await loadFavorites();
      return me;
    },
    [applyMember, loadFavorites],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const me = applyMember(await memberApi.registerMember(payload));
      await loadFavorites();
      return me;
    },
    [applyMember, loadFavorites],
  );

  const logout = useCallback(async () => {
    try {
      await memberApi.logoutMember();
    } finally {
      ++favoriteRequest.current;
      setMember(null);
      setFavorites(new Set());
      setFavoriteSummaries(new Map());
      setFavoriteStatus('loading');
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
    const ownerId = memberRef.current.id;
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
      if (memberRef.current?.id === ownerId) flip(wasFavorite);
      throw err;
    } finally {
      if (memberRef.current?.id === ownerId) void loadFavorites();
    }
  }, [loadFavorites]);

  const value = useMemo<AuthContextValue>(
    () => ({
      member,
      status,
      unavailable,
      favorites,
      favoriteSummaries,
      favoriteStatus,
      login,
      register,
      logout,
      updateProfile,
      isFavorite,
      toggleFavorite,
      refreshFavorites: loadFavorites,
    }),
    [member, status, unavailable, favorites, favoriteSummaries, favoriteStatus, login, register, logout, updateProfile, isFavorite, toggleFavorite, loadFavorites],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
