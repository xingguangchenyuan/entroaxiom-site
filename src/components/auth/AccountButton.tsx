import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Sigil } from '../guestbook/Sigil';
import { IconKey } from '../ui/Icons';

/**
 * 顶栏最右侧的账号入口：未登录是一枚钥匙（去登录），登录后换成自己的星符。
 * 用同一块位置承载两种状态，切换时宽度变化不大，顶栏不会跳一下。
 */
export function AccountButton() {
  const { member, status } = useAuth();

  if (status === 'loading') {
    return <span className="nav__account is-idle" aria-hidden="true" />;
  }

  if (!member) {
    return (
      <Link to="/login" className="nav__account" aria-label="登录或注册" title="登录 / 注册">
        <IconKey size={17} />
        <span className="nav__account-label">登录</span>
      </Link>
    );
  }

  return (
    <Link
      to="/account"
      className="nav__account is-member"
      aria-label={`我的坐标（${member.nickname}）`}
      title={`${member.nickname} · 我的坐标`}
    >
      <Sigil sigil={member.avatar ?? 'moon'} size={24} />
      <span className="nav__account-label">{member.nickname}</span>
    </Link>
  );
}
