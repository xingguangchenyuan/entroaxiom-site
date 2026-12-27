import { useState, type CSSProperties, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { SigilKey } from '../content/types';
import { ApiRequestError } from '../content/api';
import { authErrorField, passwordHint, validateRegister, type AuthErrors, type AuthField } from '../lib/memberForm';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { AuthShell } from '../components/auth/AuthShell';
import { SIGIL_KEYS, SIGIL_META } from '../config/sigils';
import { Sigil } from '../components/guestbook/Sigil';
import { Knob } from '../components/ui/Knob';
import { IconEye, IconEyeOff, IconSpark } from '../components/ui/Icons';

function safeFrom(raw: unknown): string {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';
}

/**
 * 注册页：领一个坐标。
 *
 * 除了邮箱密码，只多问两样东西：称呼和星符。星符就是留言区那七个古典行星符号，
 * 登录后会出现在顶栏与收藏旁 —— 让「账号」在这座星仪里有个看得见的样子。
 */
export function RegisterPage() {
  useDocumentTitle('登记');
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeFrom((location.state as { from?: unknown } | null)?.from);
  const { member, status, unavailable, register } = useAuth();

  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState<SigilKey>('moon');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [peek, setPeek] = useState(false);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  if (status === 'ready' && member) return <Navigate to={from} replace />;

  const clear = (field: AuthField) => setErrors((x) => ({ ...x, [field]: undefined }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const { errors: errs, ok } = validateRegister({ email, password, confirm, nickname, avatar });
    setErrors(errs);
    if (!ok) return;

    setPending(true);
    setNotice(null);
    try {
      await register({ email, password, nickname: nickname.trim(), avatar });
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.code === 'EMAIL_TAKEN' || err.status === 409) {
          setErrors({ email: '这个邮箱已经登记过了，直接登录吧' });
          setNotice({ tone: 'err', text: '这个邮箱已经登记过了。' });
        } else if (err.code === 'RATE_LIMITED' || err.status === 429) {
          setNotice({ tone: 'err', text: '登记得太频繁了，过一会儿再来。' });
        } else if (err.status === 422) {
          const field = authErrorField(err.details);
          if (field) setErrors({ [field]: err.message || '这一项不符合要求' });
          setNotice({ tone: 'err', text: err.message || '有几处需要修改一下。' });
        } else {
          setNotice({ tone: 'err', text: err.message || '登记没有成功，稍后再试。' });
        }
      } else {
        setNotice({ tone: 'err', text: '登记没有成功，稍后再试。' });
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <AuthShell
      hue="aurora"
      latin="Aperture · Registration"
      title="登记一个坐标"
      lede="让这座星仪记住你。从此你收藏的星体，会沿着你自己的轨道排列。"
      notes={[
        '邮箱只用于登录，不会公开，也不会出现在留言里。',
        '星符会作为你在站内的印记，出现在顶栏与收藏旁。',
        '收藏是私人的，只有登录后的你自己看得到。',
      ]}
    >
      <h2 className="auth__panel-title">登记</h2>
      <p className="auth__panel-lede">三步：邮箱、称呼、密码。</p>

      <form className="auth-form" onSubmit={submit} noValidate>
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-email">邮箱</label>
          <input
            id="reg-email"
            className="slot"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) clear('email');
            }}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'reg-email-err' : undefined}
            placeholder="name@example.com"
          />
          {errors.email && <p id="reg-email-err" className="auth-err">{errors.email}</p>}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-nickname">称呼</label>
          <input
            id="reg-nickname"
            className="slot"
            autoComplete="nickname"
            maxLength={48}
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              if (errors.nickname) clear('nickname');
            }}
            aria-invalid={!!errors.nickname}
            aria-describedby={errors.nickname ? 'reg-nickname-err' : 'reg-nickname-hint'}
            placeholder="别人怎么称呼你"
          />
          {errors.nickname ? (
            <p id="reg-nickname-err" className="auth-err">{errors.nickname}</p>
          ) : (
            <p id="reg-nickname-hint" className="auth-hint">2–24 个字，之后可以改。</p>
          )}
        </div>

        <fieldset className="auth-sigils">
          <legend className="auth-label">星符<span className="auth-hint">选一个作为你的印记</span></legend>
          <div className="auth-sigils__row">
            {SIGIL_KEYS.map((k) => (
              <label
                key={k}
                className={`auth-sigil${avatar === k ? ' is-on' : ''}`}
                style={{ ['--c' as string]: SIGIL_META[k].color } as CSSProperties}
              >
                <input
                  type="radio"
                  name="avatar"
                  value={k}
                  checked={avatar === k}
                  onChange={() => setAvatar(k)}
                  className="sr-only"
                />
                <Sigil sigil={k} size={34} />
                <span className="auth-sigil__name">{SIGIL_META[k].name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="auth-field">
          <div className="auth-field__top">
            <label className="auth-label" htmlFor="reg-password">密码</label>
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
            id="reg-password"
            className="slot"
            type={peek ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) clear('password');
            }}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'reg-password-err' : 'reg-password-hint'}
          />
          {errors.password ? (
            <p id="reg-password-err" className="auth-err">{errors.password}</p>
          ) : (
            <p id="reg-password-hint" className="auth-hint">{passwordHint(password)}</p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-confirm">再输一次密码</label>
          <input
            id="reg-confirm"
            className="slot"
            type={peek ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (errors.confirm) clear('confirm');
            }}
            aria-invalid={!!errors.confirm}
            aria-describedby={errors.confirm ? 'reg-confirm-err' : undefined}
          />
          {errors.confirm && <p id="reg-confirm-err" className="auth-err">{errors.confirm}</p>}
        </div>

        {unavailable && (
          <p className="auth-notice auth-notice--info" role="status">
            这个站点当前没有接入账号服务，登记暂不可用。
          </p>
        )}
        {notice && (
          <p className={`auth-notice auth-notice--${notice.tone}`} role={notice.tone === 'err' ? 'alert' : 'status'}>
            {notice.text}
          </p>
        )}

        <Knob type="submit" block busy={pending} className="auth-submit">
          <IconSpark size={16} /> {pending ? '正在登记…' : '点亮坐标'}
        </Knob>
      </form>

      <p className="auth-switch">
        <span className="readout">已经有坐标</span>
        <Link className="text-action" to="/login" state={location.state}>
          直接登录 · Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
