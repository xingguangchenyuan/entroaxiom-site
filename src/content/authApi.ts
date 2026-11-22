/**
 * 会员账号与收藏的接口客户端（/api/public/auth/* 与 /api/public/favorites*）。
 *
 * 与 content/api.ts 的分工：那边是「只读内容 + 留言投递」，这里是「要身份的可写接口」。
 * 会话靠 httpOnly Cookie 维持（后端下发，前端不碰 token），所以请求一律 same-origin。
 * 契约见 docs/API.md「会员」一节。
 */

import { apiRequest } from './api';
import type { FavoriteRef, FavoriteType, Member, SigilKey } from './types';

const BASE = '/api/public';
const SIGILS: readonly SigilKey[] = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];

export interface WireMember {
  id: string;
  email: string;
  nickname: string;
  avatar: string | null;
  createdAt: string;
}

export function toMember(w: WireMember): Member {
  return {
    id: w.id,
    email: w.email,
    nickname: w.nickname,
    avatar: w.avatar && (SIGILS as readonly string[]).includes(w.avatar) ? (w.avatar as SigilKey) : null,
    createdAt: w.createdAt,
  };
}

export interface RegisterInput {
  email: string;
  password: string;
  nickname?: string;
  avatar?: SigilKey;
}

export async function registerMember(input: RegisterInput): Promise<Member> {
  const data = await apiRequest<{ member: WireMember }>(`${BASE}/auth/register`, { method: 'POST', body: input });
  if (!data?.member) throw new Error('注册接口没有返回会员信息');
  return toMember(data.member);
}

export async function loginMember(input: { email: string; password: string }): Promise<Member> {
  const data = await apiRequest<{ member: WireMember }>(`${BASE}/auth/login`, { method: 'POST', body: input });
  if (!data?.member) throw new Error('登录接口没有返回会员信息');
  return toMember(data.member);
}

export async function logoutMember(): Promise<void> {
  await apiRequest<{ ok: boolean }>(`${BASE}/auth/logout`, { method: 'POST' });
}

/** 未登录时返回 undefined（401 是正常状态，不是错误） */
export async function fetchMe(): Promise<Member | undefined> {
  const data = await apiRequest<{ member: WireMember }>(`${BASE}/auth/me`, { allow401: true });
  return data?.member ? toMember(data.member) : undefined;
}

export async function updateMemberProfile(patch: { nickname?: string; avatar?: SigilKey | null }): Promise<Member> {
  const data = await apiRequest<{ member: WireMember }>(`${BASE}/auth/me`, { method: 'PATCH', body: patch });
  if (!data?.member) throw new Error('资料更新接口没有返回会员信息');
  return toMember(data.member);
}

export async function listFavorites(): Promise<FavoriteRef[]> {
  const data = await apiRequest<{ items: FavoriteRef[] }>(`${BASE}/favorites`, { allow401: true });
  return data?.items ?? [];
}

export async function addFavorite(type: FavoriteType, id: string): Promise<void> {
  await apiRequest<{ active: boolean }>(`${BASE}/favorites/${type}/${encodeURIComponent(id)}`, { method: 'PUT' });
}

export async function removeFavorite(type: FavoriteType, id: string): Promise<void> {
  await apiRequest<{ active: boolean }>(`${BASE}/favorites/${type}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** 一次取多个条目的收藏数：{ [id]: n }，没有收藏的条目不会出现在结果里 */
export async function fetchFavoriteCounts(type: FavoriteType, ids: string[]): Promise<Record<string, number>> {
  const list = ids.filter(Boolean).slice(0, 60);
  if (list.length === 0) return {};
  const query = new URLSearchParams({ type, ids: list.join(',') });
  const data = await apiRequest<{ counts: Record<string, number> }>(`${BASE}/favorites/counts?${query.toString()}`);
  return data?.counts ?? {};
}

/** 收藏的统一键：`${type}:${id}`，用于 Set / Map */
export const favoriteKey = (type: FavoriteType, id: string): string => `${type}:${id}`;
