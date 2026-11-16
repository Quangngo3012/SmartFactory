// Hộp thoại nạp file Excel dùng chung cho Hàng hoá, Định mức BOM, Kiểm kê tồn kho (US-AD-07, US-QD-07, US-TK-06).
// Đọc file .xlsx ngay trên trình duyệt → gửi JSON { items } lên API; máy chủ kiểm tra lại toàn bộ và trả danh sách dòng lỗi.
// Có dòng lỗi thì máy chủ KHÔNG ghi dòng nào → sửa file rồi nạp lại, không lo "nạp nửa chừng".
import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Upload, Download, X, CheckCircle, AlertCircle, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_BASE_URL, getAuthHeaders } from '../services/api';
import { bangThanhDong } from '../utils/docExcel';

// Thư viện Excel chỉ tải khi người dùng mở hộp thoại này (không làm nặng lần tải trang đầu)
const docFile = async (file) => (await import('read-excel-file/browser')).readSheet(file);
const ghiFile = async (bang, ten) => (await import('write-excel-file/browser')).default(bang).toFile(ten);

export default function ImportExcelModal({ tieuDe, moTa, cot, duongDan, tenFileMau, dongMau = [], canLyDo = false, onXong, onDong }) {
  const [xemTruoc, setXemTruoc] = useState(null);   // { items, loiFile, tenFile }
  const [ketQua, setKetQua] = useState(null);       // { ok, message, dongLoi }
  const [lyDo, setLyDo] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const oFile = useRef(null);

  const taiMau = () => ghiFile([
    cot.map((c) => ({ value: c.tieuDe + (c.batBuoc ? ' (*)' : ''), fontWeight: 'bold', backgroundColor: c.batBuoc ? '#FDE68A' : '#E5E7EB' })),
    ...dongMau.map((d) => cot.map((c) => d[c.khoa] ?? null)),
  ], tenFileMau).catch((e) => toast.error(`Không tạo được file mẫu: ${e.message}`));

  const chonFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';   // chọn lại đúng file đó vẫn chạy
    if (!file) return;
    setKetQua(null);
    if (!/\.xlsx$/i.test(file.name)) return setXemTruoc({ items: [], loiFile: 'Chỉ nhận file Excel .xlsx (file .xls cũ: mở bằng Excel rồi Lưu thành .xlsx)', tenFile: file.name });
    try {
      setXemTruoc({ ...bangThanhDong(await docFile(file), cot), tenFile: file.name });
    } catch (err) {
      setXemTruoc({ items: [], loiFile: `Không đọc được file: ${err.message}`, tenFile: file.name });
    }
  };

  const gui = async () => {
    if (canLyDo && !lyDo.trim()) return toast.error('Hãy ghi lý do điều chỉnh');
    setDangGui(true);
    try {
      const res = await fetch(`${API_BASE_URL}${duongDan}`, {
        method: 'POST', headers: getAuthHeaders(),
        body: JSON.stringify({ items: xemTruoc.items, ...(canLyDo && { ghiChu: lyDo.trim() }) }),
      });
      const than = await res.json().catch(() => ({}));
      setKetQua({ ok: res.ok, message: than.message || `Lỗi ${res.status}`, dongLoi: than.dongLoi || [] });
      if (res.ok) { toast.success(than.message); onXong?.(); }
    } catch {
      setKetQua({ ok: false, message: 'Không kết nối được máy chủ', dongLoi: [] });
    } finally {
      setDangGui(false);
    }
  };

  const o = { padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--glass-border)', textAlign: 'left', fontSize: '0.85rem' };
  const coDuLieu = xemTruoc && !xemTruoc.loiFile && xemTruoc.items.length > 0;

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="glass-panel" style={{ width: 'min(820px, 100%)', maxHeight: '90vh', overflowY: 'auto', borderRadius: '14px', padding: '1.5rem', background: 'var(--bg-secondary)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSpreadsheet size={20} color="#10b981" /> {tieuDe}
          </h3>
          <button className="btn btn-ghost" onClick={onDong} aria-label="Đóng"><X size={18} /></button>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: 0 }}>{moTa}</p>

        <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{cot.map((c) => <th key={c.khoa} style={{ ...o, color: c.batBuoc ? '#f59e0b' : 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{c.tieuDe}{c.batBuoc ? ' *' : ''}</th>)}</tr></thead>
            <tbody><tr>{cot.map((c) => <td key={c.khoa} style={{ ...o, color: 'var(--text-secondary)' }}>{c.ghiChu || ''}</td>)}</tr></tbody>
          </table>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <button className="btn btn-secondary" onClick={taiMau} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Download size={16} /> Tải file mẫu
          </button>
          <button className="btn btn-primary" onClick={() => oFile.current?.click()} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Upload size={16} /> Chọn file Excel
          </button>
          <input ref={oFile} type="file" accept=".xlsx" onChange={chonFile} style={{ display: 'none' }} data-testid="o-file-excel" />
        </div>

        {xemTruoc?.loiFile && (
          <div style={{ color: '#ef4444', display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
            <AlertCircle size={18} /> {xemTruoc.tenFile}: {xemTruoc.loiFile}
          </div>
        )}

        {coDuLieu && (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <strong>{xemTruoc.tenFile}</strong> — đọc được <strong>{xemTruoc.items.length.toLocaleString('vi-VN')}</strong> dòng dữ liệu
              {xemTruoc.items.length > 5 ? ' (xem trước 5 dòng đầu)' : ''}:
            </p>
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={o}>Dòng</th>{cot.map((c) => <th key={c.khoa} style={{ ...o, whiteSpace: 'nowrap' }}>{c.tieuDe}</th>)}</tr></thead>
                <tbody>
                  {xemTruoc.items.slice(0, 5).map((d) => (
                    <tr key={d.dong}><td style={o}>{d.dong}</td>{cot.map((c) => <td key={c.khoa} style={o}>{String(d[c.khoa] ?? '')}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {canLyDo && (
              <input className="form-input" placeholder="Lý do điều chỉnh (bắt buộc) — vd: Kiểm kê cuối tháng 11" value={lyDo}
                onChange={(e) => setLyDo(e.target.value)} maxLength={500} style={{ width: '100%', marginBottom: '1rem' }} />
            )}
          </>
        )}

        {ketQua && (
          <div style={{ marginBottom: '1rem' }}>
            <div style={{ color: ketQua.ok ? '#10b981' : '#ef4444', display: 'flex', gap: '0.5rem', alignItems: 'center', fontWeight: 600 }}>
              {ketQua.ok ? <CheckCircle size={18} /> : <AlertCircle size={18} />} {ketQua.message}
            </div>
            {ketQua.dongLoi.length > 0 && (
              <div style={{ maxHeight: '220px', overflowY: 'auto', marginTop: '0.5rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr><th style={o}>Dòng</th><th style={o}>Mã</th><th style={o}>Lý do</th></tr></thead>
                  <tbody>{ketQua.dongLoi.map((d, i) => <tr key={i}><td style={o}>{d.dong}</td><td style={o}>{d.ma}</td><td style={{ ...o, color: '#ef4444' }}>{d.lyDo}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={onDong}>Đóng</button>
          {coDuLieu && !ketQua?.ok && (
            <button className="btn btn-primary" onClick={gui} disabled={dangGui}>
              {dangGui ? 'Đang nạp...' : `Nạp ${xemTruoc.items.length.toLocaleString('vi-VN')} dòng vào hệ thống`}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
