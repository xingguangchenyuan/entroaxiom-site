/**
 * 会员表单的校验规则 —— 与后端 contracts 必须一致（docs/API.md「会员」一节）：
 * 邮箱：形如 a@b.c，≤254；密码：10–72 位，至少一个字母一个数字；
 * 昵称：2–24 个字；星符：留言区那七个古典行星符号之一。
 *
 * 前端校验只是为了让错误在输入框下面立刻出现，后端仍然是唯一裁判。
 */

import type { SigilKey } from '../content/types';

export const MEMBER_LIMITS = { passwordMin: 10, passwordMax: 72, nicknameMin: 2, nicknameMax: 24, emailMax: 254 } as const;

export type AuthField = 'email' | 'password' | 'confirm' | 'nickname' | 'avatar';
export type AuthErrors = Partial<Record<AuthField, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** 控制字符（含换行、零宽）不允许出现在昵称里 */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029]/;

/** 字符数按“用户感知的字”计（emoji 算一个） */
export const charCount = (s: string): number => Array.from(s).length;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function emailProblem(email: string): string | null {
  const v = email.trim();
  if (!v) return '请填写邮箱';
  if (v.length > MEMBER_LIMITS.emailMax) return '邮箱太长了';
  if (!EMAIL.test(v)) return '邮箱格式不对，例如 name@example.com';
  return null;
}

export function passwordProblem(password: string): string | null {
  const n = charCount(password);
  if (!password) return '请设置密码';
  if (n < MEMBER_LIMITS.passwordMin) return `密码至少 ${MEMBER_LIMITS.passwordMin} 位`;
  if (n > MEMBER_LIMITS.passwordMax) return `密码最多 ${MEMBER_LIMITS.passwordMax} 位`;
  if (!/[A-Za-z]/.test(password)) return '密码里要有一个字母';
  if (!/[0-9]/.test(password)) return '密码里要有一个数字';
  return null;
}

/** 生成一条“还差什么”的提示，用于输入框下方的实时读数 */
export function passwordHint(password: string): string {
  if (!password) return `${MEMBER_LIMITS.passwordMin}–${MEMBER_LIMITS.passwordMax} 位，至少含一个字母和一个数字`;
  const missing: string[] = [];
  if (charCount(password) < MEMBER_LIMITS.passwordMin) missing.push(`还差 ${MEMBER_LIMITS.passwordMin - charCount(password)} 位`);
  if (!/[A-Za-z]/.test(password)) missing.push('缺字母');
  if (!/[0-9]/.test(password)) missing.push('缺数字');
  return missing.length ? missing.join(' · ') : '可以了';
}

export function nicknameProblem(nickname: string): string | null {
  const v = nickname.trim();
  if (!v) return '给自己起一个称呼';
  if (charCount(v) < MEMBER_LIMITS.nicknameMin) return `称呼至少 ${MEMBER_LIMITS.nicknameMin} 个字`;
  if (charCount(v) > MEMBER_LIMITS.nicknameMax) return `称呼最多 ${MEMBER_LIMITS.nicknameMax} 个字`;
  if (CONTROL.test(v)) return '称呼里不能有控制字符';
  return null;
}

export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm extends LoginForm {
  confirm: string;
  nickname: string;
  avatar: SigilKey;
}

export function validateLogin(form: LoginForm): { errors: AuthErrors; ok: boolean } {
  const errors: AuthErrors = {};
  const email = emailProblem(form.email);
  if (email) errors.email = email;
  if (!form.password) errors.password = '请填写密码';
  return { errors, ok: Object.keys(errors).length === 0 };
}

export function validateRegister(form: RegisterForm): { errors: AuthErrors; ok: boolean } {
  const errors: AuthErrors = {};
  const email = emailProblem(form.email);
  if (email) errors.email = email;
  const nickname = nicknameProblem(form.nickname);
  if (nickname) errors.nickname = nickname;
  const password = passwordProblem(form.password);
  if (password) errors.password = password;
  if (form.confirm !== form.password) errors.confirm = '两次输入的密码不一样';
  return { errors, ok: Object.keys(errors).length === 0 };
}

/** 后端 422 的 details → 字段名（兼容 {field} / {loc:[...]} / "body.email" 几种写法） */
export function authErrorField(details: unknown): AuthField | null {
  const FIELDS: AuthField[] = ['email', 'password', 'confirm', 'nickname', 'avatar'];
  const pick = (value: unknown): AuthField | null => {
    if (typeof value !== 'string') return null;
    const parts = value.split('.');
    const hit = parts.find((p) => FIELDS.includes(p as AuthField));
    return (hit as AuthField | undefined) ?? null;
  };
  if (typeof details === 'string') return pick(details);
  if (Array.isArray(details) && details.length > 0) {
    const first = details[0] as { field?: unknown; loc?: unknown };
    const direct = pick(first?.field);
    if (direct) return direct;
    const loc = first?.loc;
    if (Array.isArray(loc)) {
      const rest = loc.map(String).filter((p) => p !== 'body' && p !== 'query');
      return pick(rest.join('.'));
    }
    return pick(loc);
  }
  return null;
}
