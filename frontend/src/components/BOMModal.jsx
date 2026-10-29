import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Save } from 'lucide-react';
import { API_BASE_URL } from '../services/api';
import toast from 'react-hot-toast';

const BOMModal = ({ isOpen, onClose, onSuccess }) => {
  const [hangHoaList, setHangHoaList] = useState([]);
  const [loading, setLoading] = useState(false);

  const [thanhPhamId, setThanhPhamId] = useState('');
  const [danhSachVatTu, setDanhSachVatTu] = useState([
    { vatTuId: '', soLuong: 1, haoHut_PhanTram: 0 }
  ]);

  useEffect(() => {
    if (isOpen) {
      fetchHangHoa();
    } else {
      // Reset form
      setThanhPhamId('');
      setDanhSachVatTu([{ vatTuId: '', soLuong: 1, haoHut_PhanTram: 0 }]);
    }
  }, [isOpen]);

  const fetchHangHoa = async () => {
    try {
      setLoading(true);
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/hanghoa`, {
        headers: {
          'Authorization': `Bearer ${userInfo?.token}`
        }
      });
      const data = await res.json();
      setHangHoaList(data);
    } catch (error) {
      console.error('Error fetching items:', error);
      toast.error('Lỗi khi tải danh sách hàng hoá');
    } finally {
      setLoading(false);
    }
  };

  const handleAddVatTuRow = () => {
    setDanhSachVatTu([...danhSachVatTu, { vatTuId: '', soLuong: 1, haoHut_PhanTram: 0 }]);
  };

  const handleRemoveVatTuRow = (index) => {
    const newList = [...danhSachVatTu];
    newList.splice(index, 1);
    setDanhSachVatTu(newList);
  };

  const handleChangeVatTu = (index, field, value) => {
    const newList = [...danhSachVatTu];
    newList[index][field] = value;
    setDanhSachVatTu(newList);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!thanhPhamId) {
      toast.error('Vui lòng chọn Thành phẩm');
      return;
    }
    
    // Validate rows
    for (const vt of danhSachVatTu) {
      if (!vt.vatTuId) {
        toast.error('Vui lòng chọn số Vật tư cho tất cả các dòng');
        return;
      }
      if (vt.soLuong <= 0) {
        toast.error('Số lượng vật tư phải lớn hơn 0');
        return;
      }
    }

    try {
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/bom`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        // select trả chuỗi — API nhận id số nguyên
        body: JSON.stringify({
          thanhPhamId: Number(thanhPhamId),
          danhSachVatTu: danhSachVatTu.map(d => ({ ...d, vatTuId: Number(d.vatTuId) }))
        })
      });

      const data = await res.json();
      
      if (res.ok) {
        toast.success('Đã lưu Định mức BOM thành công');
        onSuccess();
        onClose();
      } else {
        toast.error(data.message || 'Lỗi khi lưu định mức BOM');
      }
    } catch (error) {
      console.error('Error saving BOM:', error);
      toast.error('Đã xảy ra lỗi hệ thống');
    }
  };

  if (!isOpen) return null;

  const thanhPhams = hangHoaList.filter(h => h.loaiHangHoa === 'THANH_PHAM' || h.loaiHangHoa === 'BAN_THANH_PHAM');
  const vatTus = hangHoaList.filter(h => h.loaiHangHoa === 'VAT_TU' || h.loaiHangHoa === 'BAN_THANH_PHAM');

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1rem'
    }}>
      <div className="glass-panel" style={{
        width: '100%', maxWidth: '800px', borderRadius: '12px',
        maxHeight: '90vh', display: 'flex', flexDirection: 'column'
      }}>
        {/* Header */}
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Khai báo Định mức BOM (Công thức)</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={24} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>Đang tải hàng hoá...</div>
          ) : (
            <form id="bom-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Chọn Thành phẩm */}
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>Thành phẩm / Bán thành phẩm chính <span style={{color:'red'}}>*</span></label>
                <select 
                  className="input-field" 
                  value={thanhPhamId} 
                  onChange={(e) => setThanhPhamId(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="">-- Chọn thành phẩm cần thiết lập --</option>
                  {thanhPhams.map(tp => (
                    <option key={tp.id} value={tp.id}>[{tp.maHangHoa}] {tp.tenHangHoa} ({tp.donViTinh})</option>
                  ))}
                </select>
              </div>

              {/* Danh sách vật tư */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <label style={{ color: 'var(--text-secondary)', margin: 0 }}>Thành phần Vật tư <span style={{color:'red'}}>*</span></label>
                  <button type="button" onClick={handleAddVatTuRow} className="btn" style={{ background: 'rgba(59, 130, 246, 0.2)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
                    <Plus size={16} /> Thêm vật tư
                  </button>
                </div>

                <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                  {danhSachVatTu.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Chưa có vật tư nào. Bấm nút Thêm để bắt đầu.</div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                          <th style={{ padding: '0.75rem', textAlign: 'left', width: '150px', color: 'var(--text-secondary)' }}>Mã Vật Tư</th>
                          <th style={{ padding: '0.75rem', textAlign: 'left', color: 'var(--text-secondary)' }}>Tên Vật Tư</th>
                          <th style={{ padding: '0.75rem', textAlign: 'left', width: '80px', color: 'var(--text-secondary)' }}>ĐVT</th>
                          <th style={{ padding: '0.75rem', textAlign: 'right', width: '100px', color: 'var(--text-secondary)' }}>Số lượng</th>
                          <th style={{ padding: '0.75rem', textAlign: 'right', width: '100px', color: 'var(--text-secondary)' }}>Hao hụt (%)</th>
                          <th style={{ padding: '0.75rem', width: '50px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {danhSachVatTu.map((vt, index) => {
                          const selectedItem = hangHoaList.find(h => h.id === Number(vt.vatTuId));
                          return (
                            <tr key={index} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                              <td style={{ padding: '0.75rem', fontSize: '0.875rem', color: 'var(--accent-primary)' }}>
                                {selectedItem?.maHangHoa || '-'}
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                <select 
                                  className="input-field" 
                                  value={vt.vatTuId} 
                                  onChange={(e) => handleChangeVatTu(index, 'vatTuId', e.target.value)}
                                  style={{ width: '100%', border: 'none', background: 'rgba(255,255,255,0.05)' }}
                                >
                                  <option value="">-- Chọn vật tư --</option>
                                  {vatTus.map((v) => (
                                    <option key={v.id} value={v.id}>{v.tenHangHoa}</option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '0.75rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                                {selectedItem?.donViTinh || '-'}
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                <input 
                                  type="number" 
                                  className="input-field"
                                  value={vt.soLuong} 
                                  onChange={(e) => handleChangeVatTu(index, 'soLuong', Number(e.target.value))}
                                  style={{ width: '100%', textAlign: 'right', border: 'none', background: 'rgba(255,255,255,0.05)' }}
                                  min="0.001"
                                  step="0.001"
                                />
                              </td>
                              <td style={{ padding: '0.75rem' }}>
                                <input 
                                  type="number" 
                                  className="input-field"
                                  value={vt.haoHut_PhanTram} 
                                  onChange={(e) => handleChangeVatTu(index, 'haoHut_PhanTram', Number(e.target.value))}
                                  style={{ width: '100%', textAlign: 'right', border: 'none', background: 'rgba(255,255,255,0.05)' }}
                                  min="0"
                                  max="100"
                                  step="any"
                                />
                              </td>
                              <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                                <button 
                                  type="button" 
                                  onClick={() => handleRemoveVatTuRow(index)}
                                  style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }}
                                  title="Xóa dòng"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

            </form>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'flex-end', gap: '1rem', background: 'rgba(255,255,255,0.02)' }}>
          <button type="button" onClick={onClose} className="btn" style={{ background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--glass-border)' }}>
            Hủy
          </button>
          <button type="submit" form="bom-form" className="btn" style={{ background: 'var(--accent-primary)', color: 'white', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Save size={18} /> Lưu BOM
          </button>
        </div>

      </div>
    </div>
  );
};

export default BOMModal;
