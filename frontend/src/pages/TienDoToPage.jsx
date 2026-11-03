// Q3 (v6) · Tiến độ tổ — F6.4 GET /api/dashboard/tien-do-to, story US-TT-03. CHỈ ĐỌC (tổ trưởng không báo tiến độ).
// Tổ trưởng: trang chủ của vai trò này, máy chủ luôn trả tổ của tài khoản. Quản trị / Quản đốc: chọn tổ ở ô trên cùng.
import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Clock, CheckCircle, FileText, AlertTriangle, Hammer } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const ngayVN = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—');

const TRANG_THAI_LENH = {
  CHUA_THUC_HIEN: { nhan: 'Chưa thực hiện', mau: '#94a3b8' },
  DANG_THUC_HIEN: { nhan: 'Đang thực hiện', mau: '#3b82f6' },
  CHO_QC: { nhan: 'Chờ QC', mau: '#f59e0b' },
};
const TRANG_THAI_PHIEU = {
  CHO_DUYET: { nhan: 'Chờ duyệt', mau: '#f59e0b' },
  DA_DUYET: { nhan: 'Đã duyệt', mau: '#3b82f6' },
  HOAN_THANH: { nhan: 'Hoàn thành', mau: '#10b981' },
  TU_CHOI: { nhan: 'Từ chối', mau: '#ef4444' },
};
const LOAI_PHIEU = {
  XUAT_NVL: 'Xuất NVL', TRA_LAI_SX: 'Trả lại hàng lỗi', XUAT_DIEU_CHUYEN: 'Điều chuyển', XUAT_BAN: 'Xuất bán', NHAP_NVL: 'Nhập NVL',
};

const Nhan = ({ mau, children }) => (
  <span style={{ padding: '0.15rem 0.55rem', borderRadius: '99px', fontSize: '0.72rem', fontWeight: 600, color: mau, background: `${mau}22` }}>{children}</span>
);

const TheSo = ({ nhan, so, mau, icon, ghiChu }) => (
  <div className="glass-panel" style={{ padding: '1.25rem 1.5rem', borderRadius: '12px', borderLeft: `4px solid ${mau}` }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{nhan}</p>
        <p style={{ fontSize: '2rem', fontWeight: 'bold', lineHeight: 1, color: mau }}>{so}</p>
      </div>
      <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: `${mau}26`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>
    </div>
    {ghiChu && <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.6rem' }}>{ghiChu}</p>}
  </div>
);

// Thanh tiến độ hai màu: xanh = QC đã kết luận đạt, vàng = tổ đã làm nhưng chưa được QC kết luận đạt
const ThanhTienDo = ({ dat, daLam }) => (
  <div>
    <div style={{ display: 'flex', height: '8px', borderRadius: '99px', overflow: 'hidden', background: 'rgba(255,255,255,0.06)' }}>
      <div style={{ width: `${Math.min(dat, 100)}%`, background: '#10b981' }} />
      <div style={{ width: `${Math.max(0, Math.min(daLam, 100) - Math.min(dat, 100))}%`, background: '#f59e0b' }} />
    </div>
    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
      <span><span style={{ color: '#f59e0b' }}>■</span> Đã làm {daLam}%</span>
      <span><span style={{ color: '#10b981' }}>■</span> QC đạt {dat}%</span>
    </div>
  </div>
);

const goiApi = async (duong) => {
  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  let r;
  try {
    r = await fetch(`${API_BASE_URL}${duong}`, { headers: { Authorization: `Bearer ${userInfo?.token}` } });
  } catch {
    throw new Error('Lỗi kết nối server');
  }
  const json = await r.json();
  if (!r.ok) throw new Error(json.message || 'Không tải được dữ liệu');
  return json;
};
// Tổ trưởng không truyền tổ — máy chủ tự lấy tổ của tài khoản
const taiTienDo = (toId) => goiApi(`/api/dashboard/tien-do-to${toId ? `?toSanXuatId=${toId}` : ''}`);

const TienDoToPage = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const laToTruong = user?.vaiTro === 'TO_TRUONG';

  const [dsTo, setDsTo] = useState([]);
  const [toId, setToId] = useState('');
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const [loading, setLoading] = useState(true);

  // Mở trang: tổ trưởng → tải ngay; Quản trị / Quản đốc → nạp danh sách tổ đang dùng rồi tải tổ đầu tiên
  useEffect(() => {
    const ketQua = laToTruong
      ? taiTienDo()
      : goiApi('/api/tosanxuat').then((ds) => {
        const dangDung = ds.filter(t => t.trangThai);
        setDsTo(dangDung);
        if (!dangDung.length) return null;
        setToId(String(dangDung[0].id));
        return taiTienDo(dangDung[0].id);
      });
    ketQua.then(setData).catch(e => setLoi(e.message)).finally(() => setLoading(false));
  }, [laToTruong]);

  const doiTo = (id) => {
    setToId(id);
    setLoading(true);
    setLoi('');
    taiTienDo(id).then(setData).catch(e => { setData(null); setLoi(e.message); }).finally(() => setLoading(false));
  };

  const soLieu = data?.soLieu || {};
  const lenh = data?.lenhDangMo || [];
  const phieu = data?.phieuGanDay || [];

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={24} color="var(--accent-primary)" /> Tiến độ tổ {data?.to ? `— ${data.to.tenTo}` : ''}
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.4rem', fontSize: '0.9rem' }}>
            Lệnh sản xuất đang mở và phiếu đề nghị gần đây của tổ. Số "đã làm" do Quản đốc cập nhật, số "đạt" do QC kết luận.
          </p>
        </div>
        {!laToTruong && (
          <select className="form-input" value={toId} onChange={e => doiTo(e.target.value)} style={{ minWidth: '220px' }}>
            {dsTo.map(t => <option key={t.id} value={t.id}>{t.tenTo}</option>)}
          </select>
        )}
      </div>

      {loi && <div className="glass-panel" style={{ padding: '1rem 1.25rem', borderRadius: '10px', color: '#ef4444', marginBottom: '1.5rem' }}>{loi}</div>}
      {loading ? (
        <p style={{ color: 'var(--text-secondary)' }}>Đang tải dữ liệu...</p>
      ) : data && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
            <TheSo nhan="Lệnh đang làm" so={soLieu.lenhDangLam} mau="#3b82f6" icon={<Hammer size={20} color="#3b82f6" />} ghiChu="Gồm cả lệnh chưa bắt đầu" />
            <TheSo nhan="Lệnh chờ QC" so={soLieu.lenhChoQC} mau="#f59e0b" icon={<Clock size={20} color="#f59e0b" />} ghiChu="Đã làm đủ, chờ QC kết luận" />
            <TheSo nhan="Hoàn thành tháng này" so={soLieu.lenhHoanThanhThang} mau="#10b981" icon={<CheckCircle size={20} color="#10b981" />} />
            <TheSo nhan="Phiếu chờ duyệt" so={soLieu.phieuChoDuyet} mau="#a855f7" icon={<FileText size={20} color="#a855f7" />} ghiChu="Phiếu đề nghị của tổ chờ Thủ kho duyệt" />
          </div>

          <h3 style={{ fontSize: '1.05rem', margin: '0 0 0.9rem' }}>Lệnh sản xuất đang mở ({lenh.length})</h3>
          {lenh.length === 0 && <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>Tổ không có lệnh nào đang mở.</p>}
          <div style={{ display: 'grid', gap: '1rem', marginBottom: '2rem' }}>
            {lenh.map(l => {
              const tt = TRANG_THAI_LENH[l.trangThai] || { nhan: l.trangThai, mau: '#94a3b8' };
              return (
                <div key={l.id} className="glass-panel" style={{ padding: '1.1rem 1.25rem', borderRadius: '12px', border: l.quaHan ? '1px solid rgba(239,68,68,0.45)' : undefined }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <strong>{l.maLenh}</strong>
                      <Nhan mau={tt.mau}>{tt.nhan}</Nhan>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{l.keHoach ? `Kế hoạch ${l.keHoach.maKeHoach}` : 'Đơn gấp'}</span>
                    </div>
                    <span style={{ fontSize: '0.82rem', color: l.quaHan ? '#ef4444' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      {l.quaHan && <AlertTriangle size={14} />} Hạn: {ngayVN(l.ngayYeuCau)}{l.quaHan ? ' (quá hạn)' : ''}
                    </span>
                  </div>
                  <ThanhTienDo dat={l.phanTramDat} daLam={l.phanTramDaLam} />
                  <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-secondary)', textAlign: 'right' }}>
                          <th style={{ textAlign: 'left', padding: '0.35rem 0.5rem', fontWeight: 500 }}>Sản phẩm</th>
                          <th style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>Yêu cầu</th>
                          <th style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>Đã làm</th>
                          <th style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>QC đạt</th>
                          <th style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>Huỷ</th>
                          <th style={{ padding: '0.35rem 0.5rem', fontWeight: 500 }}>Đang sửa lại</th>
                        </tr>
                      </thead>
                      <tbody>
                        {l.danhSachSanPham.map((d, i) => (
                          <tr key={i} style={{ borderTop: '1px solid var(--glass-border)', textAlign: 'right' }}>
                            <td style={{ textAlign: 'left', padding: '0.4rem 0.5rem' }}>[{d.sanPham?.maHangHoa}] {d.sanPham?.tenHangHoa}</td>
                            <td style={{ padding: '0.4rem 0.5rem' }}>{fmt(d.soLuongYeuCau)}</td>
                            <td style={{ padding: '0.4rem 0.5rem' }}>{fmt(d.soLuongDaLam)}</td>
                            <td style={{ padding: '0.4rem 0.5rem', color: '#10b981' }}>{fmt(d.soLuongDat)}</td>
                            <td style={{ padding: '0.4rem 0.5rem', color: d.soLuongHuy ? '#ef4444' : undefined }}>{fmt(d.soLuongHuy)}</td>
                            <td style={{ padding: '0.4rem 0.5rem', color: d.soLuongSuaLai ? '#f59e0b' : undefined }}>{fmt(d.soLuongSuaLai)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>

          <h3 style={{ fontSize: '1.05rem', margin: '0 0 0.9rem' }}>Phiếu đề nghị gần đây</h3>
          <div className="glass-panel" style={{ borderRadius: '12px', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ color: 'var(--text-secondary)', textAlign: 'left', borderBottom: '1px solid var(--glass-border)' }}>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>Mã phiếu</th>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>Loại</th>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>Ngày</th>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>Trạng thái</th>
                  <th style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>Hàng trả lại chờ QC</th>
                </tr>
              </thead>
              <tbody>
                {phieu.length === 0 && (
                  <tr><td colSpan={5} style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Chưa có phiếu đề nghị nào.</td></tr>
                )}
                {phieu.map(p => {
                  const tt = TRANG_THAI_PHIEU[p.trangThai] || { nhan: p.trangThai, mau: '#94a3b8' };
                  return (
                    <tr key={p.id} className="table-row-hover" style={{ borderBottom: '1px solid var(--glass-border)', cursor: 'pointer' }}
                      onClick={() => navigate(`/phieudenghi?ma=${encodeURIComponent(p.maPhieu)}`)} title="Mở ở trang Phiếu đề nghị">
                      <td style={{ padding: '0.7rem 1rem', fontWeight: 600, color: 'var(--accent-primary)' }}>{p.maPhieu}</td>
                      <td style={{ padding: '0.7rem 1rem' }}>{LOAI_PHIEU[p.loaiPhieu] || p.loaiPhieu}</td>
                      <td style={{ padding: '0.7rem 1rem' }}>{ngayVN(p.ngay)}</td>
                      <td style={{ padding: '0.7rem 1rem' }}><Nhan mau={tt.mau}>{tt.nhan}</Nhan></td>
                      <td style={{ padding: '0.7rem 1rem', color: p.choQC ? '#f97316' : 'var(--text-secondary)' }}>
                        {p.choQC === null ? '—' : p.choQC > 0 ? `còn ${fmt(p.choQC)} chờ QC` : 'QC đã xử lý hết'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default TienDoToPage;
