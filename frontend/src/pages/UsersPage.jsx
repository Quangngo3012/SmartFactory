import React, { useState, useEffect } from 'react';
import { UserPlus, Users, Lock, Shield, Package, CheckCircle, Layers, Unlock, Trash2 } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    hoTen: '',
    email: '',
    matKhau: '',
    vaiTro: 'THU_KHO'
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/auth/users`, {
        headers: {
          'Authorization': `Bearer ${userInfo?.token}`
        }
      });
      const data = await res.json();
      setUsers(data);
    } catch (error) {
      console.error('Lỗi khi lấy danh sách nhân viên:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setSuccess('');
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      
      if (res.ok) {
        setSuccess('Tạo tài khoản thành công!');
        setFormData({ hoTen: '', email: '', matKhau: '', vaiTro: 'THU_KHO' });
        setShowAddForm(false);
        fetchUsers();
      } else {
        setError(data.message || 'Lỗi khi tạo tài khoản');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn XÓA VĨNH VIỄN nhân viên này? Mã nhân viên sẽ được tự động lấp vào cho người mới nếu bị trống.')) return;
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/auth/users/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess('Đã xóa thành công!');
        fetchUsers();
      } else {
        setError(data.message || 'Lỗi khi xóa tài khoản');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/auth/users/${id}/status`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(data.message);
        fetchUsers();
      } else {
        setError(data.message || 'Lỗi khi thay đổi trạng thái');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };

  const getRoleBadge = (role) => {
    switch(role) {
      case 'ADMIN': return { bg: 'rgba(239, 68, 68, 0.2)', color: '#ef4444', icon: <Shield size={14} />, label: 'Quản trị viên' };
      case 'QUAN_DOC': return { bg: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b', icon: <Layers size={14} />, label: 'Quản Đốc' };
      case 'THU_KHO': return { bg: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6', icon: <Package size={14} />, label: 'Thủ Kho' };
      case 'QA_QC': return { bg: 'rgba(16, 185, 129, 0.2)', color: '#10b981', icon: <CheckCircle size={14} />, label: 'QA/QC' };
      default: return { bg: 'rgba(255, 255, 255, 0.1)', color: 'white', label: role };
    }
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Users size={24} /> Quản lý Nhân sự & Phân quyền
        </h2>
        <button 
          className="btn" 
          onClick={() => setShowAddForm(!showAddForm)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: showAddForm ? 'rgba(255,255,255,0.1)' : 'var(--accent-primary)' }}
        >
          {showAddForm ? 'Đóng form' : <><UserPlus size={18} /> Cấp tài khoản mới</>}
        </button>
      </div>

      {success && <div style={{ padding: '1rem', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>{success}</div>}
      {error && <div style={{ padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>{error}</div>}

      {showAddForm && (
        <div className="glass-panel animate-fade-in" style={{ padding: '1.5rem', borderRadius: '12px', marginBottom: '2rem' }}>
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', fontSize: '1.1rem' }}>Thông tin tài khoản mới (Mã NV sẽ tự động tạo)</h3>
          <form onSubmit={handleRegister} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Họ Tên</label>
              <input type="text" required value={formData.hoTen} onChange={e => setFormData({...formData, hoTen: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Email đăng nhập</label>
              <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Mật khẩu khởi tạo</label>
              <input type="password" required value={formData.matKhau} onChange={e => setFormData({...formData, matKhau: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Vai trò (Quyền hạn)</label>
              <select value={formData.vaiTro} onChange={e => setFormData({...formData, vaiTro: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#1e293b', border: '1px solid var(--glass-border)', color: 'white' }}>
                <option value="THU_KHO">Thủ Kho (Quản lý Tồn kho)</option>
                <option value="QUAN_DOC">Quản Đốc (Sản xuất)</option>
                <option value="QA_QC">QA/QC (Kiểm định)</option>
                <option value="ADMIN">Admin (Toàn quyền)</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button type="submit" className="btn" style={{ width: '100%', padding: '0.75rem' }}>Tạo tài khoản</button>
            </div>
          </form>
        </div>
      )}

      <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>Mã NV</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>Họ tên</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>Email</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>Vai trò</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>Trạng thái</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" style={{ padding: '2rem', textAlign: 'center' }}>Đang tải...</td></tr>
              ) : (
                users.map(u => {
                  const badge = getRoleBadge(u.vaiTro);
                  return (
                    <tr key={u._id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="table-row-hover">
                      <td style={{ padding: '1rem 1.5rem', fontWeight: 500 }}>{u.maNhanVien}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>{u.hoTen}</td>
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{u.email}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <span style={{ background: badge.bg, color: badge.color, padding: '0.25rem 0.75rem', borderRadius: '99px', fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500 }}>
                          {badge.icon} {badge.label}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        {u.trangThai === 'HoatDong' ? (
                          <span style={{ color: '#10b981', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Lock size={14} opacity={0} /> Hoạt động</span>
                        ) : (
                          <span style={{ color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Lock size={14} /> Tạm khóa</span>
                        )}
                      </td>
                      <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                        <button 
                          onClick={() => handleToggleStatus(u._id)}
                          style={{ background: 'transparent', border: 'none', color: u.trangThai === 'HoatDong' ? '#f59e0b' : '#10b981', cursor: 'pointer', padding: '0.5rem', marginRight: '0.5rem' }}
                          title={u.trangThai === 'HoatDong' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                        >
                          {u.trangThai === 'HoatDong' ? <Lock size={18} /> : <Unlock size={18} />}
                        </button>
                        <button 
                          onClick={() => handleDelete(u._id)}
                          style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem' }}
                          title="Xóa vĩnh viễn"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <style>{`
        .table-row-hover:hover { background: rgba(255, 255, 255, 0.03); }
      `}</style>
    </div>
  );
};

export default UsersPage;
