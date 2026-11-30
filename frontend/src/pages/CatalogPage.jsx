import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Settings, Users, Briefcase, Plus, Edit2, Trash2, X, Check, Save } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const CatalogPage = () => {
  const [activeTab, setActiveTab] = useState('DOITAC'); // DOITAC, TOSANXUAT
  const [doiTacList, setDoiTacList] = useState([]);
  const [toSanXuatList, setToSanXuatList] = useState([]);
  
  // States cho modal thêm/sửa
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Dữ liệu form Đối tác
  const [dtForm, setDtForm] = useState({ id: '', maDoiTac: '', tenDoiTac: '', loaiDoiTac: 'NCC', soDienThoai: '', diaChi: '', trangThai: true });
  // Dữ liệu form Tổ
  const [tsForm, setTsForm] = useState({ id: '', maTo: '', tenTo: '', moTa: '', trangThai: true });

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  // Thủ kho chỉ thêm / sửa đối tác (M0 4.1 P08); xoá đối tác (P09) và danh mục tổ (P06) là của Quản trị
  const laQuanTri = userInfo?.vaiTro === 'ADMIN';

  useEffect(() => {
    fetchCatalogs();
  }, []);

  const fetchCatalogs = async () => {
    try {
      const hdrs = { 'Authorization': `Bearer ${userInfo?.token}` };
      const [resDoiTac, resTo] = await Promise.all([
        fetch(`${API_BASE_URL}/api/doitac`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/tosanxuat`, { headers: hdrs })
      ]);
      
      if (resDoiTac.ok) setDoiTacList(await resDoiTac.json());
      if (resTo.ok) setToSanXuatList(await resTo.json());
    } catch (error) {
      console.error('Lỗi khi tải danh mục', error);
      toast.error('Không thể tải dữ liệu danh mục');
    }
  };

  const handleOpenModal = (isEdit = false, item = null) => {
    setIsEditing(isEdit);
    if (activeTab === 'DOITAC') {
      if (isEdit && item) {
        setDtForm({ id: item.id, maDoiTac: item.maDoiTac, tenDoiTac: item.tenDoiTac, loaiDoiTac: item.loaiDoiTac, soDienThoai: item.soDienThoai || '', diaChi: item.diaChi || '', trangThai: item.trangThai });
      } else {
        setDtForm({ id: '', maDoiTac: '', tenDoiTac: '', loaiDoiTac: 'NCC', soDienThoai: '', diaChi: '', trangThai: true });
      }
    } else {
      if (isEdit && item) {
        setTsForm({ id: item.id, maTo: item.maTo, tenTo: item.tenTo, moTa: item.moTa || '', trangThai: item.trangThai });
      } else {
        setTsForm({ id: '', maTo: '', tenTo: '', moTa: '', trangThai: true });
      }
    }
    setShowModal(true);
  };

  const handleSaveDoiTac = async (e) => {
    e.preventDefault();
    try {
      const url = isEditing ? `${API_BASE_URL}/api/doitac/${dtForm.id}` : `${API_BASE_URL}/api/doitac`;
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify(dtForm)
      });
      if (res.ok) {
        toast.success(`${isEditing ? 'Cập nhật' : 'Thêm'} đối tác thành công`);
        setShowModal(false);
        fetchCatalogs();
      } else {
        const data = await res.json();
        toast.error(data.message || 'Lỗi lưu thông tin');
      }
    } catch (error) { toast.error('Lỗi kết nối'); }
  };

  const handleSaveTo = async (e) => {
    e.preventDefault();
    try {
      const url = isEditing ? `${API_BASE_URL}/api/tosanxuat/${tsForm.id}` : `${API_BASE_URL}/api/tosanxuat`;
      const method = isEditing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify(tsForm)
      });
      if (res.ok) {
        toast.success(`${isEditing ? 'Cập nhật' : 'Thêm'} Tổ SX thành công`);
        setShowModal(false);
        fetchCatalogs();
      } else {
        const data = await res.json();
        toast.error(data.message || 'Lỗi lưu thông tin');
      }
    } catch (error) { toast.error('Lỗi kết nối'); }
  };

  const handleDelete = async (id, type) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mục này?')) return;
    try {
      const ep = type === 'DOITAC' ? 'doitac' : 'tosanxuat';
      const res = await fetch(`${API_BASE_URL}/api/${ep}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      if (res.ok) {
        toast.success('Đã xóa thành công');
        fetchCatalogs();
      } else {
        const data = await res.json();
        toast.error(data.message || 'Không thể xóa');
      }
    } catch (error) { toast.error('Lỗi kết nối server'); }
  };

  // Rendering
  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Settings size={24} color="var(--accent-primary)" /> Quản Lý Danh Mục Chung
        </h2>
        
        <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--bg-secondary)', padding: '0.25rem', borderRadius: '8px' }}>
          <button 
            className={`btn ${activeTab === 'DOITAC' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('DOITAC')}
          >
            <Users size={18} style={{ marginRight: '0.5rem' }} /> Đối Tác (NCC/Đại lý)
          </button>
          {laQuanTri && (
            <button
              className={`btn ${activeTab === 'TOSANXUAT' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('TOSANXUAT')}
            >
              <Briefcase size={18} style={{ marginRight: '0.5rem' }} /> Tổ Sản Xuất
            </button>
          )}
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <button className="btn btn-primary" onClick={() => handleOpenModal()}>
            <Plus size={18} /> {activeTab === 'DOITAC' ? 'Thêm Đối Tác' : 'Thêm Tổ SX'}
          </button>
        </div>

        {/* Bảng Danh sách */}
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                {activeTab === 'DOITAC' ? (
                  <>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Mã ĐT</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Tên Đối Tác</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Phân Loại</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Điện thoại</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Địa chỉ</th>
                  </>
                ) : (
                  <>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Mã Tổ</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Tên Tổ SX</th>
                    <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Mô tả nhiệm vụ</th>
                  </>
                )}
                <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Trạng thái</th>
                <th style={{ padding: '1rem', color: 'var(--text-secondary)', textAlign: 'right', width: '120px' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {activeTab === 'DOITAC' && doiTacList.map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="row-hover">
                  <td style={{ padding: '1rem', fontWeight: 'bold' }}>{item.maDoiTac}</td>
                  <td style={{ padding: '1rem', color: 'var(--accent-primary)' }}>{item.tenDoiTac}</td>
                  <td style={{ padding: '1rem' }}>
                    <span className="badge" style={{ 
                      background: item.loaiDoiTac === 'NCC' ? 'rgba(16,185,129,0.1)' : 'rgba(56,189,248,0.1)', 
                      color: item.loaiDoiTac === 'NCC' ? '#059669' : '#0284c7', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem' 
                    }}>
                      {item.loaiDoiTac === 'NCC' ? 'Nhà Cung Cấp' : (item.loaiDoiTac === 'DAI_LY' ? 'Đại Lý' : 'Khách Lẻ')}
                    </span>
                  </td>
                  <td style={{ padding: '1rem' }}>{item.soDienThoai || '-'}</td>
                  <td style={{ padding: '1rem' }}>{item.diaChi || '-'}</td>
                  <td style={{ padding: '1rem' }}><TrangThai dangDung={item.trangThai} /></td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button onClick={() => handleOpenModal(true, item)} className="icon-btn" style={{ color: '#0284c7', marginRight: '0.5rem' }}><Edit2 size={16}/></button>
                    {laQuanTri && <button onClick={() => handleDelete(item.id, 'DOITAC')} className="icon-btn" style={{ color: '#ef4444' }}><Trash2 size={16}/></button>}
                  </td>
                </tr>
              ))}

              {activeTab === 'TOSANXUAT' && toSanXuatList.map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="row-hover">
                  <td style={{ padding: '1rem', fontWeight: 'bold' }}>{item.maTo}</td>
                  <td style={{ padding: '1rem', color: 'var(--accent-primary)', fontSize: '1.1rem' }}>{item.tenTo}</td>
                  <td style={{ padding: '1rem', color: 'var(--text-secondary)' }}>{item.moTa || '---'}</td>
                  <td style={{ padding: '1rem' }}><TrangThai dangDung={item.trangThai} /></td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <button onClick={() => handleOpenModal(true, item)} className="icon-btn" style={{ color: '#0284c7', marginRight: '0.5rem' }}><Edit2 size={16}/></button>
                    <button onClick={() => handleDelete(item.id, 'TOSANXUAT')} className="icon-btn" style={{ color: '#ef4444' }}><Trash2 size={16}/></button>
                  </td>
                </tr>
              ))}
              
              {((activeTab === 'DOITAC' && doiTacList.length === 0) || (activeTab === 'TOSANXUAT' && toSanXuatList.length === 0)) && (
                <tr><td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Chưa có dữ liệu danh mục.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form — createPortal: .glass-panel / hiệu ứng có transform làm hỏng position: fixed */}
      {showModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, backdropFilter: 'blur(4px)' }}>
          <div className="glass-panel" style={{ width: '500px', padding: '2rem', borderRadius: '12px', background: '#fff', border: '1px solid rgba(15,23,42,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid rgba(15,23,42,0.1)', paddingBottom: '1rem' }}>
              <h3 style={{ margin: 0, color: 'var(--text-primary)' }}>{isEditing ? 'Cập Nhật' : 'Thêm Mới'} {activeTab === 'DOITAC' ? 'Đối Tác' : 'Tổ Sản Xuất'}</h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer' }}><X size={20}/></button>
            </div>

            {activeTab === 'DOITAC' ? (
              <form onSubmit={handleSaveDoiTac}>
                <div style={{ marginBottom: '1rem' }}>
                  <label className="form-label">Phân loại</label>
                  <select className="form-input" value={dtForm.loaiDoiTac} onChange={e => setDtForm({...dtForm, loaiDoiTac: e.target.value})}>
                    <option value="NCC">Nhà Cung Cấp (NCC)</option>
                    <option value="DAI_LY">Đại Lý Khách Hàng</option>
                    <option value="KHACH_LE">Khách lẻ / Khác</option>
                  </select>
                </div>
                <div className="grid-2-tight" style={{ marginBottom: '1rem' }}>
                  <div>
                    <label className="form-label">Mã Đối Tác *</label>
                    <input type="text" className="form-input" required value={dtForm.maDoiTac} onChange={e => setDtForm({...dtForm, maDoiTac: e.target.value})} disabled={isEditing} />
                  </div>
                  <div>
                    <label className="form-label">Tên Đối Tác *</label>
                    <input type="text" className="form-input" required value={dtForm.tenDoiTac} onChange={e => setDtForm({...dtForm, tenDoiTac: e.target.value})} />
                  </div>
                </div>
                <div className="grid-2-tight" style={{ marginBottom: '1rem' }}>
                  <div>
                    <label className="form-label">Số Điện Thoại</label>
                    <input type="text" className="form-input" value={dtForm.soDienThoai} onChange={e => setDtForm({...dtForm, soDienThoai: e.target.value})} />
                  </div>
                  <div>
                    <label className="form-label">Địa Chỉ</label>
                    <input type="text" className="form-input" value={dtForm.diaChi} onChange={e => setDtForm({...dtForm, diaChi: e.target.value})} />
                  </div>
                </div>
                {isEditing && <ODangDung checked={dtForm.trangThai} onChange={v => setDtForm({ ...dtForm, trangThai: v })} />}
                <div style={{ textAlign: 'right', marginTop: '2rem' }}>
                  <button type="submit" className="btn btn-primary"><Save size={16} /> LƯU THÔNG TIN</button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveTo}>
                <div className="grid-2-tight" style={{ marginBottom: '1rem' }}>
                  <div>
                    <label className="form-label">Mã Tổ *</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      required 
                      value={tsForm.maTo} 
                      onChange={e => setTsForm({...tsForm, maTo: e.target.value.toUpperCase().replace(/\s/g, '_')})} 
                      disabled={isEditing} 
                      placeholder="VD: TO_MAY"
                    />
                  </div>
                  <div>
                    <label className="form-label">Tên Tổ SX *</label>
                    <input type="text" className="form-input" required value={tsForm.tenTo} onChange={e => setTsForm({...tsForm, tenTo: e.target.value})} />
                  </div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <label className="form-label">Mô tả nhiệm vụ chuyên môn</label>
                  <textarea className="form-input" rows="3" value={tsForm.moTa} onChange={e => setTsForm({...tsForm, moTa: e.target.value})}></textarea>
                </div>
                {isEditing && <ODangDung checked={tsForm.trangThai} onChange={v => setTsForm({ ...tsForm, trangThai: v })} />}
                <div style={{ textAlign: 'right', marginTop: '2rem' }}>
                  <button type="submit" className="btn btn-primary"><Save size={16} /> LƯU TỔ SX</button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .btn-ghost { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; padding: 0.5rem 1rem; border-radius: 6px; }
        .row-hover:hover { background: rgba(15,23,42,0.03); }
        .icon-btn { background: none; border: none; cursor: pointer; transition: transform 0.2s; }
        .icon-btn:hover { transform: scale(1.1); }
      `}</style>
    </div>
  );
};

// Đang dùng / ngừng dùng: danh mục ngừng dùng không còn hiện trong ô chọn của phiếu mới, nhưng chứng từ cũ vẫn giữ tên
const TrangThai = ({ dangDung }) => (
  <span style={{ color: dangDung ? '#059669' : '#64748b', fontSize: '0.85rem' }}>{dangDung ? 'Đang dùng' : 'Ngừng dùng'}</span>
);

const ODangDung = ({ checked, onChange }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem', cursor: 'pointer' }}>
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
    Đang sử dụng <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>(bỏ chọn = ngừng sử dụng, thay cho xoá khi đã có chứng từ)</span>
  </label>
);

export default CatalogPage;
