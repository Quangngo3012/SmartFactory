import React, { useState, useEffect } from 'react';
import { X, Save } from 'lucide-react';
import { API_BASE_URL } from '../services/api';
import toast from 'react-hot-toast';

const UNITS = ['Cái', 'Bộ', 'Met'];

const HangHoaModal = ({ isOpen, onClose, onSuccess, initialData = null }) => {
  const [formData, setFormData] = useState({
    maHangHoa: '',
    tenHangHoa: '',
    loaiHangHoa: 'VAT_TU',
    donViTinh: '',
    quyCach: '',
    toSanXuatId: '',
    tonToiThieu: 0,
    giaVon: 0,
    donViMua: '',
    kieuQuyDoi: 'KHONG',
    heSoQuyDoi: 0,
  });
  const [toSanXuatList, setToSanXuatList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        maHangHoa: initialData.maHangHoa || '',
        tenHangHoa: initialData.tenHangHoa || '',
        loaiHangHoa: initialData.loaiHangHoa || 'VAT_TU',
        donViTinh: initialData.donViTinh || '',
        quyCach: initialData.quyCach || '',
        toSanXuatId: initialData.toSanXuatId ? String(initialData.toSanXuatId) : '',
        tonToiThieu: initialData.tonToiThieu ?? 0,
        giaVon: initialData.giaVon ?? 0,
        donViMua: initialData.donViMua || '',
        kieuQuyDoi: initialData.kieuQuyDoi || 'KHONG',
        heSoQuyDoi: initialData.heSoQuyDoi ?? 0,
      });
    } else {
      setFormData({
        maHangHoa: '',
        tenHangHoa: '',
        loaiHangHoa: 'VAT_TU',
        donViTinh: '',
        quyCach: '',
        toSanXuatId: '',
        tonToiThieu: 0,
        giaVon: 0,
        donViMua: '',
        kieuQuyDoi: 'KHONG',
        heSoQuyDoi: 0,
      });
    }
  }, [initialData, isOpen]);

  useEffect(() => {
    if (isOpen) {
      fetchToSanXuat();
    }
  }, [isOpen]);

  const fetchToSanXuat = async () => {
    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/tosanxuat`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      if (res.ok) {
        setToSanXuatList(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const unitSelectValue = formData.donViTinh === ''
    ? ''
    : UNITS.includes(formData.donViTinh) ? formData.donViTinh : 'Khác';

  const handleUnitSelect = (e) => {
    const val = e.target.value;
    setFormData(prev => ({ ...prev, donViTinh: val === 'Khác' ? '' : val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.maHangHoa || !formData.tenHangHoa || !formData.donViTinh) {
      toast.error('Vui lòng nhập đầy đủ các trường bắt buộc (*)');
      return;
    }

    try {
      setLoading(true);
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const url = initialData
        ? `${API_BASE_URL}/api/hanghoa/${initialData.id}`
        : `${API_BASE_URL}/api/hanghoa`;

      const method = initialData ? 'PUT' : 'POST';

      // Ô số để trống trả về chuỗi rỗng → gửi 0; backend chỉ nhận số không âm
      const soHoa = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v));
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        body: JSON.stringify({
          ...formData,
          tonToiThieu: soHoa(formData.tonToiThieu),
          giaVon: soHoa(formData.giaVon),
          heSoQuyDoi: soHoa(formData.heSoQuyDoi),
          toSanXuatId: formData.toSanXuatId ? Number(formData.toSanXuatId) : null, // S4 — khoá ngoại tổ
        })
      });

      const data = await res.json();
      
      if (res.ok) {
        toast.success(initialData ? 'Cập nhật hàng hoá thành công' : 'Thêm hàng hoá thành công');
        onSuccess();
        onClose();
      } else {
        toast.error(data.message || 'Có lỗi xảy ra');
      }
    } catch (error) {
      console.error('Error saving item:', error);
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1rem'
    }}>
      <div className="glass-panel" style={{
        width: '100%', maxWidth: '500px', borderRadius: '12px',
        display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
            {initialData ? 'Sửa Hàng Hoá' : 'Thêm Hàng Hoá Mới'}
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Mã Hàng Hoá <span style={{color:'red'}}>*</span></label>
            <input 
              type="text" 
              name="maHangHoa"
              value={formData.maHangHoa}
              onChange={handleChange}
              disabled={!!initialData}
              className="input-field"
              placeholder="VD: VT001, TP001..."
              style={{ width: '100%', opacity: initialData ? 0.6 : 1 }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Tên Hàng Hoá <span style={{color:'red'}}>*</span></label>
            <input 
              type="text" 
              name="tenHangHoa"
              value={formData.tenHangHoa}
              onChange={handleChange}
              className="input-field"
              placeholder="Nhập tên hàng hoá..."
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Phân Loại <span style={{color:'red'}}>*</span></label>
              <select
                name="loaiHangHoa"
                value={formData.loaiHangHoa}
                onChange={handleChange}
                className="input-field"
                style={{ width: '100%' }}
              >
                <option value="VAT_TU">Vật Tư</option>
                <option value="BAN_THANH_PHAM">Bán Thành Phẩm</option>
                <option value="THANH_PHAM">Thành Phẩm</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Đơn Vị Tính <span style={{color:'red'}}>*</span></label>
              <select
                value={unitSelectValue}
                onChange={handleUnitSelect}
                className="input-field"
                style={{ width: '100%' }}
              >
                <option value="">-- Chọn --</option>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                <option value="Khác">Khác...</option>
              </select>
              {unitSelectValue === 'Khác' && (
                <input
                  type="text"
                  name="donViTinh"
                  value={formData.donViTinh}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Nhập đơn vị tính..."
                  style={{ width: '100%', marginTop: '0.5rem' }}
                  autoFocus
                />
              )}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Tồn Kho Tối Thiểu
              <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                (Dashboard sẽ cảnh báo khi tồn thấp hơn mức này)
              </span>
            </label>
            <input
              type="number"
              name="tonToiThieu"
              value={formData.tonToiThieu}
              onChange={handleChange}
              className="input-field"
              min="0"
              placeholder="0 = không cảnh báo"
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Giá Vốn (đ/đơn vị)
              <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                (Dùng để tính giá thành theo BOM)
              </span>
            </label>
            <input
              type="number"
              name="giaVon"
              value={formData.giaVon}
              onChange={handleChange}
              className="input-field"
              min="0"
              step="any"
              placeholder="0"
              style={{ width: '100%' }}
            />
          </div>

          {/* ── Đơn vị mua & quy đổi ─────────────────────────────── */}
          <div style={{ border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '1rem', background: 'rgba(176,106,28,0.06)' }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.15rem' }}>Đơn Vị Mua & Quy Đổi</div>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Đơn vị tính ở trên là <b>đơn vị cơ sở</b> (mọi tồn kho, BOM, giá vốn dùng nó). Khai thêm nếu mặt hàng <b>mua theo đơn vị khác</b> (cuộn, bao…).
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Kiểu Quy Đổi</label>
                <select
                  name="kieuQuyDoi"
                  value={formData.kieuQuyDoi}
                  onChange={handleChange}
                  className="input-field"
                  style={{ width: '100%' }}
                >
                  <option value="KHONG">Không quy đổi (mua = tồn)</option>
                  <option value="CO_DINH">Cố định (1 đơn vị mua = N cơ sở)</option>
                  <option value="BIEN_THIEN">Biến thiên (cân/đo mỗi lần nhập)</option>
                </select>
              </div>
              {formData.kieuQuyDoi !== 'KHONG' && (
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Đơn Vị Mua</label>
                  <input
                    type="text"
                    name="donViMua"
                    value={formData.donViMua}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="VD: Cuộn, Bao..."
                    style={{ width: '100%' }}
                  />
                </div>
              )}
            </div>
            {formData.kieuQuyDoi === 'CO_DINH' && (
              <div style={{ marginTop: '0.75rem' }}>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                  Hệ Số Quy Đổi
                  <span style={{ marginLeft: '0.4rem', fontSize: '0.72rem', fontWeight: 400 }}>
                    (1 {formData.donViMua || 'đơn vị mua'} = ? {formData.donViTinh || 'đơn vị cơ sở'})
                  </span>
                </label>
                <input
                  type="number"
                  name="heSoQuyDoi"
                  value={formData.heSoQuyDoi}
                  onChange={handleChange}
                  className="input-field"
                  min="0"
                  step="any"
                  placeholder="VD: 50"
                  style={{ width: '100%' }}
                />
              </div>
            )}
            {formData.kieuQuyDoi === 'BIEN_THIEN' && (
              <p style={{ margin: '0.6rem 0 0', fontSize: '0.75rem', color: '#d97706' }}>
                Khi nhập mua, thủ kho phải nhập <b>lượng thực đo</b> theo {formData.donViTinh || 'đơn vị cơ sở'} — không dùng hệ số cố định.
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Quy Cách / Mô Tả</label>
            <textarea 
              name="quyCach"
              value={formData.quyCach}
              onChange={handleChange}
              className="input-field"
              style={{ width: '100%', height: '80px', resize: 'none' }}
            />
          </div>

          {(formData.loaiHangHoa === 'BAN_THANH_PHAM' || formData.loaiHangHoa === 'THANH_PHAM') && (
            <div>
              <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Tổ Sản Xuất Phụ Trách</label>
              <select 
                name="toSanXuatId"
                value={formData.toSanXuatId}
                onChange={handleChange}
                className="input-field"
                style={{ width: '100%' }}
              >
                <option value="">-- Chọn tổ phụ trách --</option>
                {/* Chỉ tổ đang dùng; tổ đã ngừng mà mặt hàng đang gắn thì vẫn hiện để không mất giá trị cũ */}
                {toSanXuatList.filter(t => t.trangThai || String(t.id) === formData.toSanXuatId).map(t => (
                  <option key={t.id} value={t.id}>{t.tenTo}{t.trangThai ? '' : ' (ngừng sử dụng)'}</option>
                ))}
              </select>
              <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Dùng để gợi ý sản phẩm nhanh khi lập kế hoạch sản xuất.</p>
            </div>
          )}

          <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--glass-border)' }}>
              Hủy
            </button>
            <button type="submit" disabled={loading} className="btn" style={{ background: 'var(--accent-primary)', color: 'white', display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '120px', justifyContent: 'center' }}>
              <Save size={18} /> {loading ? 'Đang lưu...' : 'Lưu Lại'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default HangHoaModal;
