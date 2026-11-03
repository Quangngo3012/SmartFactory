import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  Settings, Building2, Warehouse, UserCog, Info, Save, Plus, Edit2, Trash2, X,
  KeyRound, Image as ImageIcon, CheckCircle, Database, Server, RefreshCw
} from 'lucide-react';
import { API_BASE_URL } from '../services/api';
import { AuthContext } from '../context/AuthContext';

const TABS = [
  { key: 'CONGTY',   label: 'Thông tin công ty', icon: <Building2 size={18} /> },
  { key: 'KHO',      label: 'Quản lý Kho',        icon: <Warehouse size={18} /> },
  { key: 'TAIKHOAN', label: 'Tài khoản',          icon: <UserCog size={18} /> },
  { key: 'HETHONG',  label: 'Thông tin hệ thống', icon: <Info size={18} /> },
];

const SettingsPage = () => {
  const { user, login } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('CONGTY');
  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const hdrs = { 'Authorization': `Bearer ${userInfo?.token}` };
  const jsonHdrs = { ...hdrs, 'Content-Type': 'application/json' };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem' }}>
        <Settings size={24} color="var(--accent-primary)" />
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>Cài Đặt Hệ Thống</h2>
      </div>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`btn ${activeTab === t.key ? 'btn-primary' : 'btn-ghost'}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'CONGTY'   && <CongTyTab hdrs={hdrs} jsonHdrs={jsonHdrs} />}
      {activeTab === 'KHO'      && <KhoTab hdrs={hdrs} jsonHdrs={jsonHdrs} />}
      {activeTab === 'TAIKHOAN' && <TaiKhoanTab jsonHdrs={jsonHdrs} user={user} login={login} userInfo={userInfo} />}
      {activeTab === 'HETHONG'  && <HeThongTab hdrs={hdrs} />}

      <style>{`
        .btn-ghost { background: transparent; border: 1px solid var(--glass-border); color: var(--text-secondary); cursor: pointer; padding: 0.5rem 1rem; border-radius: 8px; }
        .btn-ghost:hover { background: rgba(255,255,255,0.04); }
        .row-hover:hover { background: rgba(255,255,255,0.03); }
        .icon-btn { background: none; border: none; cursor: pointer; transition: transform 0.2s; }
        .icon-btn:hover { transform: scale(1.15); }
      `}</style>
    </div>
  );
};

// ─────────────────────────── TAB 1: THÔNG TIN CÔNG TY ───────────────────────────
const CongTyTab = ({ hdrs, jsonHdrs }) => {
  const [form, setForm] = useState({ tenCongTy: '', maSoThue: '', diaChi: '', soDienThoai: '', email: '', website: '', logo: '' });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchCauHinh(); }, []);

  const fetchCauHinh = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/cauhinh`, { headers: hdrs });
      if (res.ok) {
        const data = await res.json();
        setForm({
          tenCongTy: data.tenCongTy || '', maSoThue: data.maSoThue || '', diaChi: data.diaChi || '',
          soDienThoai: data.soDienThoai || '', email: data.email || '', website: data.website || '', logo: data.logo || ''
        });
      }
    } catch { toast.error('Không thể tải cấu hình công ty'); }
    finally { setLoading(false); }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 500 * 1024) { toast.error('Logo nên nhỏ hơn 500KB'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setForm(f => ({ ...f, logo: ev.target.result }));
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await fetch(`${API_BASE_URL}/api/cauhinh`, { method: 'PUT', headers: jsonHdrs, body: JSON.stringify(form) });
      if (res.ok) toast.success('Đã lưu thông tin công ty');
      else { const d = await res.json(); toast.error(d.message || 'Lỗi khi lưu'); }
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="glass-panel" style={{ padding: '3rem', borderRadius: '12px', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</div>;

  return (
    <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 0, marginBottom: '1.5rem' }}>
        Thông tin này sẽ được dùng làm tiêu đề (header) khi in các phiếu: Phiếu đề nghị, Kế hoạch sản xuất...
      </p>

      <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
        {/* Logo */}
        <div style={{ width: '180px', flexShrink: 0 }}>
          <label className="form-label">Logo công ty</label>
          <div style={{
            width: '180px', height: '180px', borderRadius: '12px', border: '1px dashed var(--glass-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
            background: 'rgba(255,255,255,0.02)', marginBottom: '0.75rem'
          }}>
            {form.logo
              ? <img src={form.logo} alt="logo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              : <ImageIcon size={48} color="var(--text-secondary)" opacity={0.4} />}
          </div>
          <label className="btn btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.8rem' }}>
            <ImageIcon size={15} /> Chọn ảnh
            <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: 'none' }} />
          </label>
          {form.logo && (
            <button onClick={() => setForm(f => ({ ...f, logo: '' }))} className="btn btn-ghost" style={{ fontSize: '0.8rem', marginLeft: '0.5rem', color: '#ef4444' }}>Xóa</button>
          )}
        </div>

        {/* Form fields */}
        <div style={{ flex: 1, minWidth: '300px' }}>
          <div style={{ marginBottom: '1rem' }}>
            <label className="form-label">Tên công ty *</label>
            <input className="form-input" value={form.tenCongTy} onChange={e => setForm({ ...form, tenCongTy: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label className="form-label">Mã số thuế</label>
              <input className="form-input" value={form.maSoThue} onChange={e => setForm({ ...form, maSoThue: e.target.value })} />
            </div>
            <div>
              <label className="form-label">Số điện thoại</label>
              <input className="form-input" value={form.soDienThoai} onChange={e => setForm({ ...form, soDienThoai: e.target.value })} />
            </div>
          </div>
          <div style={{ marginBottom: '1rem' }}>
            <label className="form-label">Địa chỉ</label>
            <input className="form-input" value={form.diaChi} onChange={e => setForm({ ...form, diaChi: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <label className="form-label">Email</label>
              <input className="form-input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="form-label">Website</label>
              <input className="form-input" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} />
            </div>
          </div>
        </div>
      </div>

      <div style={{ textAlign: 'right', marginTop: '1.5rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1.25rem' }}>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          <Save size={16} /> {saving ? 'Đang lưu...' : 'Lưu thông tin'}
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────── TAB 2: QUẢN LÝ KHO ───────────────────────────
const KhoTab = ({ hdrs, jsonHdrs }) => {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ id: '', maKho: '', tenKho: '', diaChi: '', moTa: '', trangThai: true });

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/kho`, { headers: hdrs });
      if (res.ok) setList(await res.json());
    } catch { toast.error('Không thể tải danh sách kho'); }
    finally { setLoading(false); }
  };

  const openModal = (edit = false, item = null) => {
    setIsEditing(edit);
    if (edit && item) setForm({ id: item.id, maKho: item.maKho, tenKho: item.tenKho, diaChi: item.diaChi || '', moTa: item.moTa || '', trangThai: item.trangThai });
    else setForm({ id: '', maKho: '', tenKho: '', diaChi: '', moTa: '', trangThai: true });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const url = isEditing ? `${API_BASE_URL}/api/kho/${form.id}` : `${API_BASE_URL}/api/kho`;
      const res = await fetch(url, { method: isEditing ? 'PUT' : 'POST', headers: jsonHdrs, body: JSON.stringify(form) });
      if (res.ok) { toast.success(`${isEditing ? 'Cập nhật' : 'Thêm'} kho thành công`); setShowModal(false); fetchList(); }
      else { const d = await res.json(); toast.error(d.message || 'Lỗi khi lưu'); }
    } catch { toast.error('Lỗi kết nối server'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Bạn có chắc muốn xóa kho này?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/kho/${id}`, { method: 'DELETE', headers: hdrs });
      if (res.ok) { toast.success('Đã xóa kho'); fetchList(); }
      else { const d = await res.json(); toast.error(d.message || 'Không thể xóa'); }
    } catch { toast.error('Lỗi kết nối server'); }
  };

  return (
    <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>
          Danh sách kho dùng cho Phiếu đề nghị xuất/nhập, điều chuyển nội bộ.
        </p>
        <button className="btn btn-primary" onClick={() => openModal()}><Plus size={18} /> Thêm Kho</button>
      </div>

      <div className="table-wrap">
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
              <th style={{ padding: '0.85rem', color: 'var(--text-secondary)' }}>Mã Kho</th>
              <th style={{ padding: '0.85rem', color: 'var(--text-secondary)' }}>Tên Kho</th>
              <th style={{ padding: '0.85rem', color: 'var(--text-secondary)' }}>Địa chỉ</th>
              <th style={{ padding: '0.85rem', color: 'var(--text-secondary)' }}>Trạng thái</th>
              <th style={{ padding: '0.85rem', color: 'var(--text-secondary)', textAlign: 'right', width: '110px' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan="5" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Chưa có kho nào. Bấm "Thêm Kho" để khai báo.</td></tr>
            ) : list.map(item => (
              <tr key={item.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="row-hover">
                <td style={{ padding: '0.85rem', fontWeight: 'bold' }}>{item.maKho}</td>
                <td style={{ padding: '0.85rem', color: 'var(--accent-primary)' }}>{item.tenKho}</td>
                <td style={{ padding: '0.85rem', color: 'var(--text-secondary)' }}>{item.diaChi || '—'}</td>
                <td style={{ padding: '0.85rem' }}>
                  <span style={{
                    fontSize: '0.78rem', padding: '0.2rem 0.6rem', borderRadius: '4px',
                    color: item.trangThai ? '#10b981' : '#94a3b8',
                    background: item.trangThai ? 'rgba(16,185,129,0.12)' : 'rgba(148,163,184,0.12)'
                  }}>
                    {item.trangThai ? 'Đang dùng' : 'Ngừng dùng'}
                  </span>
                </td>
                <td style={{ padding: '0.85rem', textAlign: 'right' }}>
                  <button onClick={() => openModal(true, item)} className="icon-btn" style={{ color: '#38bdf8', marginRight: '0.6rem' }}><Edit2 size={16} /></button>
                  <button onClick={() => handleDelete(item.id)} className="icon-btn" style={{ color: '#ef4444' }}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, backdropFilter: 'blur(4px)' }}>
          <div className="glass-panel" style={{ width: '480px', maxWidth: '92vw', padding: '2rem', borderRadius: '12px', background: '#1a1f2e', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>{isEditing ? 'Cập nhật Kho' : 'Thêm Kho'}</h3>
              <button onClick={() => setShowModal(false)} className="icon-btn" style={{ color: 'white' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label className="form-label">Mã Kho *</label>
                  <input className="form-input" required value={form.maKho}
                    onChange={e => setForm({ ...form, maKho: e.target.value.toUpperCase().replace(/\s/g, '_') })}
                    disabled={isEditing} placeholder="VD: KHO_TONG" />
                </div>
                <div>
                  <label className="form-label">Tên Kho *</label>
                  <input className="form-input" required value={form.tenKho} onChange={e => setForm({ ...form, tenKho: e.target.value })} placeholder="VD: Kho Tổng" />
                </div>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label className="form-label">Địa chỉ</label>
                <input className="form-input" value={form.diaChi} onChange={e => setForm({ ...form, diaChi: e.target.value })} />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label className="form-label">Mô tả</label>
                <textarea className="form-input" rows="2" value={form.moTa} onChange={e => setForm({ ...form, moTa: e.target.value })} />
              </div>
              {isEditing && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={form.trangThai} onChange={e => setForm({ ...form, trangThai: e.target.checked })} />
                  Đang sử dụng
                </label>
              )}
              <div style={{ textAlign: 'right', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary"><Save size={16} /> Lưu</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

// ─────────────────────────── TAB 3: TÀI KHOẢN ───────────────────────────
const TaiKhoanTab = ({ jsonHdrs, user, login, userInfo }) => {
  const [hoTen, setHoTen] = useState(userInfo?.hoTen || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [pwForm, setPwForm] = useState({ matKhauCu: '', matKhauMoi: '', xacNhan: '' });
  const [savingPw, setSavingPw] = useState(false);

  const handleSaveProfile = async () => {
    if (!hoTen.trim()) { toast.error('Họ tên không được trống'); return; }
    try {
      setSavingProfile(true);
      const res = await fetch(`${API_BASE_URL}/api/auth/profile`, { method: 'PUT', headers: jsonHdrs, body: JSON.stringify({ hoTen }) });
      const data = await res.json();
      if (res.ok) {
        toast.success('Đã cập nhật hồ sơ');
        login({ ...userInfo, hoTen: data.hoTen }); // refresh tên hiển thị ngay
      } else toast.error(data.message || 'Lỗi cập nhật');
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setSavingProfile(false); }
  };

  const handleChangePw = async () => {
    if (pwForm.matKhauMoi !== pwForm.xacNhan) { toast.error('Xác nhận mật khẩu không khớp'); return; }
    if (pwForm.matKhauMoi.length < 6) { toast.error('Mật khẩu mới phải ít nhất 6 ký tự'); return; }
    try {
      setSavingPw(true);
      const res = await fetch(`${API_BASE_URL}/api/auth/doi-mat-khau`, {
        method: 'PUT', headers: jsonHdrs,
        body: JSON.stringify({ matKhauCu: pwForm.matKhauCu, matKhauMoi: pwForm.matKhauMoi })
      });
      const data = await res.json();
      if (res.ok) { toast.success('Đổi mật khẩu thành công'); setPwForm({ matKhauCu: '', matKhauMoi: '', xacNhan: '' }); }
      else toast.error(data.message || 'Lỗi đổi mật khẩu');
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setSavingPw(false); }
  };

  const ROLE_LABEL = { ADMIN: 'Quản trị viên', THU_KHO: 'Thủ kho', QUAN_DOC: 'Quản đốc', QA_QC: 'QA / QC', TO_TRUONG: 'Tổ trưởng' };

  return (
    <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
      {/* Hồ sơ */}
      <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', flex: 1, minWidth: '320px' }}>
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><UserCog size={20} color="var(--accent-primary)" /> Hồ sơ cá nhân</h3>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Mã nhân viên</label>
          <input className="form-input" value={userInfo?.maNhanVien || '—'} disabled />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Email</label>
          <input className="form-input" value={userInfo?.email || '—'} disabled />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Vai trò</label>
          <input className="form-input" value={ROLE_LABEL[userInfo?.vaiTro] || userInfo?.vaiTro || '—'} disabled />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Họ tên</label>
          <input className="form-input" value={hoTen} onChange={e => setHoTen(e.target.value)} />
        </div>
        <button className="btn btn-primary" onClick={handleSaveProfile} disabled={savingProfile}>
          <Save size={16} /> {savingProfile ? 'Đang lưu...' : 'Lưu hồ sơ'}
        </button>
      </div>

      {/* Đổi mật khẩu */}
      <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', flex: 1, minWidth: '320px' }}>
        <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><KeyRound size={20} color="var(--accent-primary)" /> Đổi mật khẩu</h3>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Mật khẩu hiện tại</label>
          <input type="password" className="form-input" value={pwForm.matKhauCu} onChange={e => setPwForm({ ...pwForm, matKhauCu: e.target.value })} />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Mật khẩu mới</label>
          <input type="password" className="form-input" value={pwForm.matKhauMoi} onChange={e => setPwForm({ ...pwForm, matKhauMoi: e.target.value })} placeholder="Tối thiểu 6 ký tự" />
        </div>
        <div style={{ marginBottom: '1rem' }}>
          <label className="form-label">Xác nhận mật khẩu mới</label>
          <input type="password" className="form-input" value={pwForm.xacNhan} onChange={e => setPwForm({ ...pwForm, xacNhan: e.target.value })} />
        </div>
        <button className="btn btn-primary" onClick={handleChangePw} disabled={savingPw || !pwForm.matKhauCu || !pwForm.matKhauMoi}>
          <KeyRound size={16} /> {savingPw ? 'Đang đổi...' : 'Đổi mật khẩu'}
        </button>
      </div>
    </div>
  );
};

// ─────────────────────────── TAB 4: THÔNG TIN HỆ THỐNG ───────────────────────────
// Khai báo ngoài HeThongTab: component tạo trong lúc render bị React dựng lại từ đầu mỗi lần vẽ
const StatCard = ({ label, value, color }) => (
  <div className="glass-panel" style={{ padding: '1.25rem', borderRadius: '12px', flex: 1, minWidth: '150px' }}>
    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>{label}</div>
    <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: color || 'var(--text-primary)' }}>{value}</div>
  </div>
);

const Row = ({ icon, label, value, valueColor }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 0', borderBottom: '1px solid var(--glass-border)' }}>
    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>{icon} {label}</span>
    <span style={{ fontWeight: 600, color: valueColor || 'var(--text-primary)' }}>{value}</span>
  </div>
);

const HeThongTab = ({ hdrs }) => {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchInfo = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/cauhinh/system-info`, { headers: hdrs });
      if (res.ok) setInfo(await res.json());
      else toast.error('Không thể tải thông tin hệ thống');
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchInfo(); }, []);

  const fmtUptime = (giay) => {
    if (giay == null) return '—';
    const h = Math.floor(giay / 3600), m = Math.floor((giay % 3600) / 60), s = giay % 60;
    return `${h}h ${m}m ${s}s`;
  };

  if (loading) return <div className="glass-panel" style={{ padding: '3rem', borderRadius: '12px', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</div>;
  if (!info) return null;

  // F2.5 (SRS Bước 5): { phienBan, csdl: { ketNoi, ten, mayChu, phienBanSQLServer, banSQLServer }, soLieu: {…} }
  const dbOk = info.csdl?.ketNoi === true;
  const sl = info.soLieu || {};

  return (
    <div>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <StatCard label="Người dùng" value={sl.nguoiDung ?? 0} color="#3b82f6" />
        <StatCard label="Mặt hàng" value={sl.hangHoa ?? 0} color="#f59e0b" />
        <StatCard label="Kho" value={sl.kho ?? 0} color="#10b981" />
        <StatCard label="Tổ sản xuất" value={sl.toSanXuat ?? 0} />
        <StatCard label="Đối tác" value={sl.doiTac ?? 0} />
        <StatCard label="Phiếu nhập / xuất" value={sl.phieuNhapXuat ?? 0} />
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Server size={20} color="var(--accent-primary)" /> Trạng thái hệ thống</h3>
          <button className="btn btn-ghost" onClick={fetchInfo} style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <RefreshCw size={14} /> Làm mới
          </button>
        </div>
        <Row icon={<Info size={16} />} label="Phiên bản ứng dụng" value={`v${info.phienBan}`} />
        <Row icon={<Server size={16} />} label="Node.js" value={info.nodeVersion} />
        <Row icon={<Settings size={16} />} label="Môi trường" value={info.moiTruong} />
        <Row icon={<RefreshCw size={16} />} label="Thời gian hoạt động (server)" value={fmtUptime(info.uptimeGiay)} />
        <Row icon={<Database size={16} />} label="Kết nối CSDL"
          value={<span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>{dbOk && <CheckCircle size={15} />}{dbOk ? 'Đang kết nối' : 'Mất kết nối'}</span>}
          valueColor={dbOk ? '#10b981' : '#ef4444'} />
        <Row icon={<Database size={16} />} label="SQL Server" value={`${info.csdl?.banSQLServer || ''} ${info.csdl?.phienBanSQLServer || ''}`.trim()} />
        <Row icon={<Database size={16} />} label="Tên CSDL" value={info.csdl?.ten} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.85rem 0' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}><Server size={16} /> Máy chủ CSDL</span>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)', maxWidth: '60%', textAlign: 'right', wordBreak: 'break-all' }}>{info.csdl?.mayChu}</span>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
