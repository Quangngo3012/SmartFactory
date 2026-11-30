import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { UserPlus, Users, Lock, Shield, Package, CheckCircle, Layers, Unlock, Trash2, Pencil, X } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const VAI_TRO_OPTIONS = [
  ['THU_KHO', 'Thủ Kho (Quản lý Tồn kho)'],
  ['QUAN_DOC', 'Quản Đốc (Sản xuất)'],
  ['QA_QC', 'QA/QC (Kiểm định)'],
  ['TO_TRUONG', 'Tổ trưởng (Phiếu đề nghị + tiến độ tổ)'],
  ['ADMIN', 'Admin (Toàn quyền)'],
];

// Q3 (v6): tổ trưởng bắt buộc gắn một tổ — ô chọn tổ chỉ hiện khi chọn vai trò này (vai trò khác máy chủ tự bỏ tổ)
const ChonTo = ({ dsTo, value, onChange }) => (
  <div>
    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Tổ phụ trách <span style={{ color: '#ef4444' }}>*</span></label>
    <select required value={value} onChange={e => onChange(e.target.value)} style={{ ...inputStyle, background: '#fff' }}>
      <option value="">-- Chọn tổ --</option>
      {dsTo.filter(t => t.trangThai || String(t.id) === String(value)).map(t => (
        <option key={t.id} value={t.id}>{t.tenTo}{t.trangThai ? '' : ' (ngừng sử dụng)'}</option>
      ))}
    </select>
  </div>
);
const inputStyle = { width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#fff', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' };

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    hoTen: '',
    email: '',
    matKhau: '',
    vaiTro: 'THU_KHO',
    toSanXuatId: '',
  });
  const [dsTo, setDsTo] = useState([]);
  const [editForm, setEditForm] = useState(null); // { id, maNhanVien, hoTen, email, vaiTro, toSanXuatId, matKhau }
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const idCuaToi = JSON.parse(localStorage.getItem('userInfo'))?.id;

  useEffect(() => {
    fetchUsers();
    const userInfo = JSON.parse(localStorage.getItem('userInfo'));
    fetch(`${API_BASE_URL}/api/tosanxuat`, { headers: { Authorization: `Bearer ${userInfo?.token}` } })
      .then(r => (r.ok ? r.json() : [])).then(setDsTo).catch(() => {});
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
      if (res.ok) setUsers(data);
      else setError(data.message || 'Không tải được danh sách tài khoản');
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
        body: JSON.stringify({ ...formData, toSanXuatId: formData.toSanXuatId ? Number(formData.toSanXuatId) : null }),
      });
      const data = await res.json();
      
      if (res.ok) {
        setSuccess('Tạo tài khoản thành công!');
        setFormData({ hoTen: '', email: '', matKhau: '', vaiTro: 'THU_KHO', toSanXuatId: '' });
        setShowAddForm(false);
        fetchUsers();
      } else {
        setError(data.message || 'Lỗi khi tạo tài khoản');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };

  // F1.4 — sửa tài khoản: đổi họ tên, email, vai trò; ô mật khẩu để trống = giữ mật khẩu cũ
  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setSuccess('');
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const { id, hoTen, email, vaiTro, toSanXuatId, matKhau } = editForm;
      const res = await fetch(`${API_BASE_URL}/api/auth/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ hoTen, email, vaiTro, toSanXuatId: toSanXuatId ? Number(toSanXuatId) : null, ...(matKhau ? { matKhau } : {}) }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(`Đã cập nhật tài khoản ${data.maNhanVien}${matKhau ? ' (đã đặt lại mật khẩu)' : ''}`);
        setEditForm(null);
        fetchUsers();
      } else {
        setError(data.message || 'Lỗi khi cập nhật tài khoản');
      }
    } catch (err) {
      setError('Lỗi kết nối máy chủ');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn XÓA VĨNH VIỄN nhân viên này? Chỉ xoá được tài khoản chưa lập chứng từ nào — nếu đã có, hãy KHOÁ thay vì xoá.')) return;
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
      case 'QUAN_DOC': return { bg: 'rgba(245, 158, 11, 0.2)', color: '#d97706', icon: <Layers size={14} />, label: 'Quản Đốc' };
      case 'THU_KHO': return { bg: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6', icon: <Package size={14} />, label: 'Thủ Kho' };
      case 'QA_QC': return { bg: 'rgba(16, 185, 129, 0.2)', color: '#059669', icon: <CheckCircle size={14} />, label: 'QA/QC' };
      case 'TO_TRUONG': return { bg: 'rgba(168, 85, 247, 0.2)', color: '#9333ea', icon: <Users size={14} />, label: 'Tổ trưởng' };
      default: return { bg: 'rgba(15,23,42,0.1)', color: 'var(--text-primary)', label: role };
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
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: showAddForm ? 'rgba(15,23,42,0.1)' : 'var(--accent-primary)', color: showAddForm ? 'var(--text-primary)' : 'white' }}
        >
          {showAddForm ? 'Đóng form' : <><UserPlus size={18} /> Cấp tài khoản mới</>}
        </button>
      </div>

      {success && <div style={{ padding: '1rem', background: 'rgba(16, 185, 129, 0.1)', color: '#059669', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid rgba(16, 185, 129, 0.2)' }}>{success}</div>}
      {error && <div style={{ padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>{error}</div>}

      {showAddForm && (
        <div className="glass-panel animate-fade-in" style={{ padding: '1.5rem', borderRadius: '12px', marginBottom: '2rem' }}>
          <h3 style={{ marginTop: 0, marginBottom: '1.5rem', fontSize: '1.1rem' }}>Thông tin tài khoản mới (Mã NV sẽ tự động tạo)</h3>
          <form onSubmit={handleRegister} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Họ Tên</label>
              <input type="text" required value={formData.hoTen} onChange={e => setFormData({...formData, hoTen: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#fff', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Email đăng nhập</label>
              <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', background: '#fff', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Mật khẩu khởi tạo</label>
              <input type="password" required minLength={6} maxLength={128} placeholder="Tối thiểu 6 ký tự" value={formData.matKhau} onChange={e => setFormData({...formData, matKhau: e.target.value})} style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Vai trò (Quyền hạn)</label>
              <select value={formData.vaiTro} onChange={e => setFormData({...formData, vaiTro: e.target.value})} style={{ ...inputStyle, background: '#fff' }}>
                {VAI_TRO_OPTIONS.map(([v, nhan]) => <option key={v} value={v}>{nhan}</option>)}
              </select>
            </div>
            {formData.vaiTro === 'TO_TRUONG' && (
              <ChonTo dsTo={dsTo} value={formData.toSanXuatId} onChange={v => setFormData({ ...formData, toSanXuatId: v })} />
            )}
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem', justifyContent: 'center' }}>Tạo tài khoản</button>
            </div>
          </form>
        </div>
      )}

      <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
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
                  const laToi = u.id === idCuaToi;
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="table-row-hover">
                      <td style={{ padding: '1rem 1.5rem', fontWeight: 500 }}>{u.maNhanVien}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>{u.hoTen}{laToi && <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}> (bạn)</span>}</td>
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{u.email}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <span style={{ background: badge.bg, color: badge.color, padding: '0.25rem 0.75rem', borderRadius: '99px', fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500 }}>
                          {badge.icon} {badge.label}
                        </span>
                        {u.toSanXuat && <span style={{ marginLeft: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{u.toSanXuat.tenTo}</span>}
                      </td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        {u.trangThai === 'HoatDong' ? (
                          <span style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Lock size={14} opacity={0} /> Hoạt động</span>
                        ) : (
                          <span style={{ color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Lock size={14} /> Tạm khóa</span>
                        )}
                      </td>
                      <td style={{ padding: '1rem 1.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          onClick={() => setEditForm({ id: u.id, maNhanVien: u.maNhanVien, hoTen: u.hoTen, email: u.email, vaiTro: u.vaiTro, toSanXuatId: u.toSanXuatId ? String(u.toSanXuatId) : '', matKhau: '' })}
                          style={{ background: 'transparent', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', padding: '0.5rem', marginRight: '0.5rem' }}
                          title="Sửa tài khoản / đặt lại mật khẩu"
                        >
                          <Pencil size={18} />
                        </button>
                        {/* Không tự khoá / tự xoá chính mình — backend cũng chặn (US-AD-02 AC3) */}
                        {!laToi && (
                          <>
                            <button
                              onClick={() => handleToggleStatus(u.id)}
                              style={{ background: 'transparent', border: 'none', color: u.trangThai === 'HoatDong' ? '#d97706' : '#059669', cursor: 'pointer', padding: '0.5rem', marginRight: '0.5rem' }}
                              title={u.trangThai === 'HoatDong' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {u.trangThai === 'HoatDong' ? <Lock size={18} /> : <Unlock size={18} />}
                            </button>
                            <button
                              onClick={() => handleDelete(u.id)}
                              style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem' }}
                              title="Xóa vĩnh viễn"
                            >
                              <Trash2 size={18} />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {editForm && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
             onClick={() => setEditForm(null)}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '480px', padding: '1.5rem', borderRadius: '12px', background: 'var(--bg-secondary)' }}
               onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Sửa tài khoản {editForm.maNhanVien}</h3>
              <button onClick={() => setEditForm(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleUpdate} style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Họ Tên</label>
                <input type="text" required maxLength={100} value={editForm.hoTen} onChange={e => setEditForm({ ...editForm, hoTen: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Email đăng nhập</label>
                <input type="email" required maxLength={100} value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Vai trò</label>
                <select value={editForm.vaiTro} disabled={editForm.id === idCuaToi} onChange={e => setEditForm({ ...editForm, vaiTro: e.target.value })} style={{ ...inputStyle, background: '#fff' }}>
                  {VAI_TRO_OPTIONS.map(([v, nhan]) => <option key={v} value={v}>{nhan}</option>)}
                </select>
                {editForm.id === idCuaToi && <small style={{ color: 'var(--text-secondary)' }}>Không tự đổi vai trò của chính mình (tránh mất quyền Quản trị).</small>}
              </div>
              {editForm.vaiTro === 'TO_TRUONG' && (
                <ChonTo dsTo={dsTo} value={editForm.toSanXuatId} onChange={v => setEditForm({ ...editForm, toSanXuatId: v })} />
              )}
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.875rem' }}>Đặt lại mật khẩu</label>
                <input type="password" minLength={6} maxLength={128} placeholder="Để trống = giữ mật khẩu cũ" value={editForm.matKhau} onChange={e => setEditForm({ ...editForm, matKhau: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn" onClick={() => setEditForm(null)} style={{ background: 'rgba(15,23,42,0.1)' }}>Huỷ</button>
                <button type="submit" className="btn btn-primary">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      <style>{`
        .table-row-hover:hover { background: rgba(15,23,42,0.03); }
      `}</style>
    </div>
  );
};

export default UsersPage;
