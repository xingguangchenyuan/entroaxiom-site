import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ApiRequestError } from '../content/api';
import { authErrorField, validateLogin, type AuthErrors } from '../lib/memberForm';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthShell } from '../components/auth/AuthShell';
import { Knob } from '../components/ui/Knob';
import { IconEye, IconEyeOff, IconKey } from '../components/ui/Icons';

/** 登录成功后回到来源页；只接受站内路径，避免被 state 里的绝对地址带去外站 */
function safeFrom(raw: unknown): string {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

/**
 * 登录页：一扇重新回到星仪的门。
 *
 * 会话是 httpOnly Cookie，前端不保存任何 token；这里只负责收邮箱密码、
 * 把后端的错误码翻成人话，成功后回到来时的页面。
 */
export function LoginPage() {
  useDocumentTitle('登录');
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeFrom((location.state as { from?: unknown } | null)?.from);
  const { member, status, unavailable, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [peek, setPeek] = useState(false);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  // 已经登录就别再显示登录框（比如从收藏提示点回来）
  if (status === 'ready' && member) return <Navigate to={from === '/' ? '/account' : from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const { errors: errs, ok } = validateLogin({ email, password });
    setErrors(errs);
    if (!ok) return;

    setPending(true);
    setNotice(null);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.code === 'INVALID_CREDENTIALS' || err.status === 401) {
          setNotice({ tone: 'err', text: '邮箱或密码不对。再核对一下键盘的输入法状态。' });
        } else if (err.code === 'RATE_LIMITED' || err.status === 429) {
          setNotice({ tone: 'err', text: '尝试得太频繁了，过一会儿再来。' });
        } else if (err.status === 422) {
          const field = authErrorField(err.details);
          if (field) setErrors({ [field]: err.message || '这一项不符合要求' });
          setNotice({ tone: 'err', text: err.message || '有几处需要修改一下。' });
        } else {
          setNotice({ tone: 'err', text: err.message || '登录没有成功，稍后再试。' });
        }
      } else {
        setNotice({ tone: 'err', text: '登录没有成功，稍后再试。' });
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      hue="rose"
      latin="Aperture · Sign in"
      title="越过视界"
      lede="回到你上一次停下的地方。收藏过的星体，还挂在天上。"
      notes={[
        '账号只用来记住收藏，不出现在任何公开页面。',
        '会话保存在浏览器的 Cookie 里，关掉标签页不会立刻失效。',
        '不登录也可以在留言区留下一颗彗星。',
      ]}
    >
      <h2 className="auth__panel-title">登录</h2>
      <p className="auth__panel-lede">用登记时的邮箱进入。</p>

      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="auth-field">
          <label className="auth-label" htmlFor="login-email">邮箱</label>
          <input
            id="login-email"
            className="slot"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((x) => ({ ...x, email: undefined }));
            }}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'login-email-err' : undefined}
            placeholder="name@example.com"
          />
          {errors.email && <p id="login-email-err" className="auth-err">{errors.email}</p>}
        </div>

        <div className="auth-field">
          <div className="auth-field__top">
            <label className="auth-label" htmlFor="login-password">密码</label>
            <button
              type="button"
              className="auth-peek"
              onClick={() => setPeek((v) => !v)}
              aria-pressed={peek}
              aria-label={peek ? '隐藏密码' : '显示密码'}
            >
              {peek ? <IconEyeOff size={15} /> : <IconEye size={15} />}
              {peek ? '隐藏' : '显示'}
            </button>
          </div>
          <input
            id="login-password"
            className="slot"
            type={peek ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((x) => ({ ...x, password: undefined }));
            }}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'login-password-err' : undefined}
          />
          {errors.password && <p id="login-password-err" className="auth-err">{errors.password}</p>}
        </div>

        {unavailable && (
          <p className="auth-notice auth-notice--info" role="status">
            这个站点当前没有接入账号服务，登录暂不可用。
          </p>
        )}
        {notice && (
          <p className={`auth-notice auth-notice--${notice.tone}`} role={notice.tone === 'err' ? 'alert' : 'status'}>
            {notice.text}
          </p>
        )}

        <Knob type="submit" block busy={pending} className="auth-submit">
          <IconKey size={16} /> {pending ? '正在核对…' : '进入星仪'}
        </Knob>
      </form>

      <p className="auth-switch">
        <span className="readout">还没有坐标</span>
        <Link className="text-action" to="/register" state={location.state}>
          登记一个 · Register
        </Link>
      </p>
    </AuthShell>
  );
}
