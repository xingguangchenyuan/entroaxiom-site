import { createContext, useContext } from 'react';
import type { RegisterInput } from '../content/authApi';
import type { FavoriteRef, FavoriteType, Member, SigilKey } from '../content/types';

export interface AuthContextValue {
  /** 当前登录的会员；未登录为 null */
  member: Member | null;
  /** loading：首次向 /auth/me 问「我是谁」还没回来 */
  status: 'loading' | 'ready';
  /** 账号服务本身不可用（没接后端 / 演示构建），页面据此说人话 */
  unavailable: boolean;
  /** 已收藏的键集合，元素形如 `essay:xxx` */
  favorites: ReadonlySet<string>;
  favoriteSummaries: ReadonlyMap<string, FavoriteRef['summary']>;
  favoriteStatus: 'loading' | 'ready' | 'error';
  login: (email: string, password: string) => Promise<Member>;
  register: (payload: RegisterInput) => Promise<Member>;
  logout: () => Promise<void>;
  updateProfile: (patch: { nickname?: string; avatar?: SigilKey | null }) => Promise<Member>;
  isFavorite: (type: FavoriteType, id: string) => boolean;
  /** 返回切换后的状态；未登录时抛 401 */
  toggleFavorite: (type: FavoriteType, id: string) => Promise<boolean>;
  refreshFavorites: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 <AuthProvider> 内部使用');
  return ctx;
}
