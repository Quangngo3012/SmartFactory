import React, { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { LogOut, Bell, UserCircle, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Header = ({ onToggleSidebar }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleNames = {
    'ADMIN': 'Quản Trị Viên',
    'THU_KHO': 'Thủ Kho',
    'QUAN_DOC': 'Quản Đốc',
    'QA_QC': 'Nhân viên QA-QC',
    'TO_TRUONG': 'Tổ Trưởng'
  };

  return (
    <div className="top-header glass-panel" style={{ borderLeft: 'none', borderRight: 'none', borderTop: 'none', borderRadius: 0 }}>
      <div className="header-left">
        <button className="icon-button mobile-only" onClick={onToggleSidebar} aria-label="Toggle sidebar">
          <Menu size={20} />
        </button>
        <div style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
          Chào mừng trở lại, <span style={{ color: 'var(--text-primary)' }}>{user?.hoTen}</span>
        </div>
      </div>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <div style={{ cursor: 'pointer', color: 'var(--text-secondary)' }}><Bell size={20} /></div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', paddingLeft: '1.5rem', borderLeft: '1px solid var(--glass-border)' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>{user?.hoTen || 'Guest'}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--accent-primary)' }}>{roleNames[user?.vaiTro] || 'Unknown'}{user?.toSanXuat ? ` · ${user.toSanXuat.tenTo}` : ''}</div>
          </div>
          <UserCircle size={36} color="var(--text-secondary)" />
          
          <button onClick={handleLogout} style={{ background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', marginLeft: '0.5rem' }} title="Đăng xuất">
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Header;
