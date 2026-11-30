import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FileText, Plus, Eye, Printer, Search, ChevronLeft, ChevronRight,
  X, Save, Check, XCircle, Trash2, RotateCcw, AlertTriangle,
} from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const PAGE_SIZE = 20;

const LOAI_OPTIONS = [
  { value: 'XUAT_NVL',         label: 'Xuất NVL / BTP sản xuất' },
  { value: 'XUAT_DIEU_CHUYEN', label: 'Xuất điều chuyển nội bộ' },
  { value: 'XUAT_BAN',         label: 'Xuất hàng bán' },
  { value: 'NHAP_NVL',         label: 'Nhập NVL / BTP / TP' },
  { value: 'TRA_LAI_SX',       label: 'Trả lại hàng lỗi từ SX' },
];

// Loại phiếu làm TĂNG tồn (nhập)
const LOAI_NHAP = ['NHAP_NVL', 'TRA_LAI_SX'];
// Loại phiếu bắt buộc chọn tổ (bộ phận) — CSDL: CK_PDN_toBatBuoc. Cũng là 2 loại TỔ TRƯỞNG được lập (Q3)
const LOAI_CAN_TO = ['XUAT_NVL', 'TRA_LAI_SX'];

const TRANG_THAI_MAP = {
  CHO_DUYET:  { label: 'Chờ duyệt',  color: '#d97706', bg: 'rgba(245,158,11,0.15)' },
  DA_DUYET:   { label: 'Đã duyệt',   color: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
  HOAN_THANH: { label: 'Hoàn thành', color: '#059669', bg: 'rgba(16,185,129,0.15)' },
  TU_CHOI:    { label: 'Từ chối',    color: '#ef4444', bg: 'rgba(239,68,68,0.15)'  },
};

const LOAI_PHIEU_KHO = {
  XUAT_SAN_XUAT: 'xuất sản xuất', NHAP_TRA_LAI: 'nhập cách ly', GIAI_PHONG_CACH_LY: 'về tồn thường', XUAT_TRA_NCC: 'trả NCC', XUAT_HUY: 'xuất huỷ',
};

const KET_QUA_QC = {
  DAT: 'Đạt', KHONG_DAT: 'Không đạt', DUYET_MOT_PHAN: 'Đạt một phần', CHO_KIEM_TRA: 'Chờ kiểm',
};

const StatusBadge = ({ s }) => {
  const m = TRANG_THAI_MAP[s] || { label: s, color: '#64748b', bg: 'rgba(100,116,139,0.15)' };
  return (
    <span style={{ padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600, color: m.color, background: m.bg }}>
      {m.label}
    </span>
  );
};

const emptyForm = () => ({
  loaiPhieu: 'XUAT_NVL',
  ngay: new Date().toISOString().split('T')[0],
  nguoiDeNghi: '',
  toSanXuatId: '',    // S4 — khoá ngoại (chuỗi cho ô chọn)
  khoXuatId: '',      // kho NHẬN với phiếu nhập
  khoNhapId: '',      // XUAT_DIEU_CHUYEN
  lyDo: '',
  phuongTienVC: '',
  benChiuPhiVC: '',
  maSoThue: '',
  soDienThoai: '',
  phieuXuatGoc: '',   // TRA_LAI_SX
  phieuTraLai: '',    // XUAT_NVL xuất bù
  danhSachHang: [emptyRow()],
  ghiChu: '',
});

function emptyRow() {
  return { _uid: Date.now() + Math.random(), hangHoaId: '', maHang: '', tenHang: '', dvt: '', slCan: 0, thucXuat: 0, donGia: 0, ghiChu: '' };
}

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');

// S4 — tổ / kho là khoá ngoại nên KHÔNG còn ô "Khác..." gõ tay (bản cũ gõ tay → chuỗi tự do, đếm "đang dùng" lệch).
// Ô chọn: mục đang dùng + mục đang gắn với phiếu (dù đã ngừng) để sửa phiếu cũ không mất giá trị.
const tuyChon = (ds, dangChon) => ds.filter(x => x.trangThai !== false || String(x.id) === String(dangChon));
const chuoiId = (id) => (id ? String(id) : '');

const maCua = (ref) => (ref && typeof ref === 'object' ? ref.maPhieu : '') || '';

// ─── Print template ──────────────────────────────────────────────────────────
const PrintView = ({ phieu, congTy }) => {
  if (!phieu) return null;
  const ct = congTy || {};
  const isTraLai = phieu.loaiPhieu === 'TRA_LAI_SX';
  const isNhap = LOAI_NHAP.includes(phieu.loaiPhieu);
  const isDieuChuyen = phieu.loaiPhieu === 'XUAT_DIEU_CHUYEN';
  const isXuatBan = phieu.loaiPhieu === 'XUAT_BAN';
  const isXuatBu = phieu.loaiPhieu === 'XUAT_NVL' && !!phieu.phieuTraLai;

  const rows = phieu.danhSachHang || [];
  // Pad to at least 10 rows
  const padded = [...rows, ...Array(Math.max(0, 10 - rows.length)).fill(null)];

  const title = isTraLai
    ? 'PHIẾU TRẢ LẠI HÀNG LỖI'
    : isNhap ? 'PHIẾU ĐỀ NGHỊ NHẬP KHO'
    : 'PHIẾU ĐỀ NGHỊ XUẤT KHO';
  const subtitle = isTraLai
    ? `(Hàng sản xuất trả lại – theo phiếu xuất ${maCua(phieu.phieuXuatGoc)})`
    : isNhap       ? '(V.v Nhập NVL-BTP-TP sản xuất)'
    : isDieuChuyen ? '(V.v Xuất hàng điều chuyển nội bộ)'
    : isXuatBan    ? '(V.v Xuất hàng bán)'
    : isXuatBu     ? `(V.v Xuất bù hàng lỗi – theo phiếu trả lại ${maCua(phieu.phieuTraLai)})`
    :                '(V.v Xuất NVL-BTP sản xuất)';

  const s = {
    page:   { fontFamily: 'Times New Roman, serif', fontSize: '12pt', color: '#000', padding: '20mm 15mm', background: '#fff', minHeight: '297mm', width: '210mm', margin: '0 auto', boxSizing: 'border-box' },
    h1:     { textAlign: 'center', fontSize: '14pt', fontWeight: 'bold', margin: '6pt 0 2pt' },
    sub:    { textAlign: 'center', fontSize: '11pt', margin: '0 0 10pt' },
    label:  { display: 'inline-block', marginRight: '4pt' },
    line:   { marginBottom: '5pt', fontSize: '11pt' },
    table:  { width: '100%', borderCollapse: 'collapse', marginTop: '8pt' },
    th:     { border: '1px solid #000', padding: '4pt 3pt', textAlign: 'center', fontWeight: 'bold', fontSize: '10pt', background: '#f5f5f5' },
    td:     { border: '1px solid #000', padding: '3pt', fontSize: '10pt', minHeight: '18pt' },
    tdNum:  { border: '1px solid #000', padding: '3pt', fontSize: '10pt', textAlign: 'center' },
    sig:    { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8pt', marginTop: '30pt', textAlign: 'center' },
    sigBox: { textAlign: 'center' },
  };

  const sigLabels = isTraLai
    ? ['Người trả hàng', 'Quản lý sản xuất', 'Bộ Phận Kho', 'QC xác nhận']
    : isNhap
    ? ['Người lập phiếu', 'Trưởng bộ phận', 'Bộ Phận Kho', 'Người nhận vật tư']
    : isDieuChuyen
    ? ['Người lập phiếu', 'Phòng ban', 'Bộ Phận Kho', 'Người nhận hàng']
    : isXuatBan
    ? ['Người đề nghị', 'Người giao hàng', 'Bộ Phận Kho', 'Người nhận hàng']
    : ['Người lập phiếu', 'Quản lý sản xuất', 'Bộ Phận Kho', 'Người nhận vật tư'];

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4pt', alignItems: 'flex-start' }}>
        <div style={{ fontSize: '10pt', display: 'flex', gap: '8pt', alignItems: 'flex-start' }}>
          {ct.logo && <img src={ct.logo} alt="logo" style={{ maxHeight: '48pt', maxWidth: '90pt', objectFit: 'contain' }} />}
          <div>
            <strong style={{ textTransform: 'uppercase' }}>{ct.tenCongTy || 'CÔNG TY TNHH GIA THÁI'}</strong>
            {ct.diaChi && <div style={{ fontSize: '9pt' }}>Địa chỉ: {ct.diaChi}</div>}
            {(ct.maSoThue || ct.soDienThoai) && (
              <div style={{ fontSize: '9pt' }}>
                {ct.maSoThue && <>MST: {ct.maSoThue}</>}
                {ct.maSoThue && ct.soDienThoai && <>&nbsp;&nbsp;|&nbsp;&nbsp;</>}
                {ct.soDienThoai && <>ĐT: {ct.soDienThoai}</>}
              </div>
            )}
          </div>
        </div>
        <div style={{ fontSize: '10pt', textAlign: 'right' }}>
          <div>Mã số: BM03-QTXK-GTDL</div>
          <div>Số phiếu: <strong>{phieu.maPhieu}</strong></div>
        </div>
      </div>
      <hr style={{ borderTop: '1px solid #000', margin: '4pt 0' }} />

      <div style={s.h1}>{title}</div>
      <div style={s.sub}>{subtitle}</div>

      {/* Thông tin chung */}
      <div style={s.line}>
        <span style={s.label}>Ngày {isNhap ? 'nhập' : 'xuất'} kho:</span>
        <strong>{phieu.ngay ? new Date(phieu.ngay).toLocaleDateString('vi-VN') : '…………'}</strong>
        &nbsp;&nbsp;&nbsp;
        <span style={s.label}>Mã phiếu:</span>
        <strong>{phieu.maPhieu}</strong>
      </div>
      <div style={s.line}>
        <span style={s.label}>{isTraLai ? 'Người trả hàng:' : `Người đề nghị ${isNhap ? 'nhập' : 'xuất'} hàng:`}</span>
        <strong>{phieu.nguoiDeNghi || '……………………………………'}</strong>
        &nbsp;&nbsp;&nbsp;
        <span style={s.label}>Bộ phận:</span>
        <strong>{phieu.toSanXuat?.tenTo || '………………'}</strong>
      </div>
      <div style={s.line}>
        <span style={s.label}>Kho {isNhap ? 'nhập' : 'xuất'} hàng:</span>
        <strong>{phieu.khoXuat?.tenKho || '……………………………………'}</strong>
        {isTraLai && <>&nbsp;&nbsp;<em>(khu cách ly – chờ QC xử lý)</em></>}
      </div>
      {isTraLai && (
        <div style={s.line}>
          <span style={s.label}>Lý do trả lại / mô tả lỗi:</span>
          <strong>{phieu.lyDo || '…………………………………………………………'}</strong>
        </div>
      )}

      {isDieuChuyen && (
        <>
          <div style={s.line}>
            <span style={s.label}>Kho nhập hàng:</span>
            <strong>{phieu.khoNhap?.tenKho || '……………………'}</strong>
            &nbsp;&nbsp;&nbsp;
            <span style={s.label}>Phương tiện VC:</span>
            <strong>{phieu.phuongTienVC || '………………'}</strong>
          </div>
          <div style={s.line}>
            <span style={s.label}>Lý do xuất:</span>
            <strong>{phieu.lyDo || '…………………………'}</strong>
            &nbsp;&nbsp;&nbsp;
            <span style={s.label}>Bên chịu phí VC:</span>
            <strong>{phieu.benChiuPhiVC || '………………'}</strong>
          </div>
        </>
      )}
      {isXuatBan && (
        <>
          <div style={s.line}>
            <span style={s.label}>Mã số thuế:</span>
            <strong>{phieu.maSoThue || '……………………'}</strong>
            &nbsp;&nbsp;&nbsp;
            <span style={s.label}>Số điện thoại:</span>
            <strong>{phieu.soDienThoai || '………………'}</strong>
          </div>
          <div style={s.line}>
            <span style={s.label}>Lý do xuất:</span>
            <strong>{phieu.lyDo || '…………………………………………………………'}</strong>
          </div>
        </>
      )}

      {/* Bảng hàng */}
      <table style={s.table}>
        <thead>
          <tr>
            <th style={{ ...s.th, width: '5%' }}>STT</th>
            <th style={{ ...s.th, width: '12%' }}>Mã hàng</th>
            <th style={{ ...s.th, width: '35%' }}>Tên hàng / Vật tư</th>
            <th style={{ ...s.th, width: '8%' }}>ĐVT</th>
            <th style={{ ...s.th, width: '10%' }}>{isTraLai ? 'SL Trả' : 'SL Cần'}</th>
            <th style={{ ...s.th, width: '12%' }}>Thực {isNhap ? 'Nhập' : 'Xuất'}</th>
            <th style={{ ...s.th, width: '18%' }}>Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {padded.map((row, i) => (
            <tr key={i}>
              <td style={s.tdNum}>{i + 1}</td>
              <td style={s.td}>{row?.maHang || ''}</td>
              <td style={s.td}>{row?.tenHang || ''}</td>
              <td style={s.tdNum}>{row?.dvt || ''}</td>
              <td style={s.tdNum}>{row?.slCan > 0 ? row.slCan : ''}</td>
              <td style={s.tdNum}>{row?.thucXuat > 0 ? row.thucXuat : ''}</td>
              <td style={s.td}>{row?.ghiChu || ''}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 'bold', background: '#f9f9f9' }}>
            <td colSpan={4} style={{ ...s.td, textAlign: 'center' }}>TỔNG CỘNG</td>
            <td style={s.tdNum}>{rows.reduce((s, r) => s + (r.slCan || 0), 0) || ''}</td>
            <td style={s.tdNum}>{rows.reduce((s, r) => s + (r.thucXuat || 0), 0) || ''}</td>
            <td style={s.td}></td>
          </tr>
        </tbody>
      </table>

      {phieu.ghiChu && (
        <div style={{ ...s.line, marginTop: '8pt' }}>
          <span style={s.label}>Ghi chú:</span> {phieu.ghiChu}
        </div>
      )}

      {/* Ký tên */}
      <div style={s.sig}>
        {sigLabels.map((lbl, i) => (
          <div key={i} style={s.sigBox}>
            <div style={{ fontWeight: 'bold', fontSize: '10pt' }}>{lbl}</div>
            <div style={{ fontSize: '9pt', color: '#555', marginTop: '2pt' }}>(Ký, ghi rõ họ tên)</div>
            <div style={{ marginTop: '40pt', borderTop: '1px dotted #999', paddingTop: '4pt', fontSize: '10pt' }}></div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Main page ────────────────────────────────────────────────────────────────
const PhieuDeNghiPage = () => {
  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const isKho = ['ADMIN', 'THU_KHO'].includes(userInfo?.vaiTro);
  // Xoá phiếu chờ duyệt: chỉ người lập hoặc Quản trị (US-QD-06 AC7–AC9) — máy chủ kiểm lại
  const xoaDuoc = (p) => p.trangThai === 'CHO_DUYET'
    && (userInfo?.vaiTro === 'ADMIN' || (p.nguoiTao?.id ?? p.nguoiTaoId) === userInfo?.id);
  // Q3 (v6): tổ trưởng chỉ lập xuất NVL / trả lại cho TỔ MÌNH — máy chủ cũng chặn, ở đây chỉ để form không cho chọn sai
  const laToTruong = userInfo?.vaiTro === 'TO_TRUONG';
  const toCuaToi = laToTruong ? chuoiId(userInfo.toSanXuatId) : '';
  const loaiDuocLap = laToTruong ? LOAI_OPTIONS.filter(o => LOAI_CAN_TO.includes(o.value)) : LOAI_OPTIONS;
  const hdrs = { 'Authorization': `Bearer ${userInfo?.token}` };

  const [list, setList]         = useState([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading]   = useState(false);

  const [filterLoai, setFilterLoai]       = useState('');
  const [filterTrang, setFilterTrang]     = useState('');
  const [filterFrom, setFilterFrom]       = useState('');
  const [filterTo, setFilterTo]           = useState('');
  const [keyword, setKeyword]             = useState('');

  const [hangHoaList, setHangHoaList]     = useState([]);
  const [toSanXuatList, setToSanXuatList] = useState([]);
  const [khoList, setKhoList]             = useState([]);
  const [congTy, setCongTy]               = useState(null);
  const [showForm, setShowForm]           = useState(false);
  const [showDetail, setShowDetail]       = useState(false);
  const [showPrint, setShowPrint]         = useState(false);
  const [editingPhieu, setEditingPhieu]   = useState(null); // null = create new
  const [detailPhieu, setDetailPhieu]     = useState(null);
  const [formData, setFormData]           = useState(emptyForm());
  const [submitting, setSubmitting]       = useState(false);
  const printRef = useRef();

  // Vòng hàng lỗi: nguồn để chọn phiếu liên kết + truy vết của phiếu đang xem
  const [dsNguonXuat, setDsNguonXuat]     = useState([]); // XUAT_NVL đã hoàn tất → trả lại được
  const [dsNguonTraLai, setDsNguonTraLai] = useState([]); // TRA_LAI_SX đã hoàn tất → xuất bù được
  const [theoDoi, setTheoDoi]             = useState(null);
  // Thủ kho ghi khi DUYỆT (F5.3): { [chỉ số dòng]: { thucXuat, donGia } } — trước đây ghi trong form sửa, nhưng sửa chỉ dành cho phiếu chờ duyệt
  const [nhapDuyet, setNhapDuyet]         = useState({});

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    fetchHangHoa();
    // Nếu vào trang qua link "?ma=PDNX-xxxx" (từ trang Quản Lý Kho), tự lọc theo mã đó
    const maParam = searchParams.get('ma');
    if (maParam) {
      setKeyword(maParam);
      fetchList(1, '', '', '', '', maParam);
      // dọn query string sau khi đã lọc để không dính lần sau
      setSearchParams({}, { replace: true });
    } else {
      fetchList(1);
    }
  }, []);

  const fetchList = async (p = page, loai = filterLoai, tt = filterTrang, fd = filterFrom, td = filterTo, kw = keyword) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: p, limit: PAGE_SIZE });
      if (loai) params.append('loaiPhieu', loai);
      if (tt)   params.append('trangThai', tt);
      if (fd)   params.append('fromDate', fd);
      if (td)   params.append('toDate', td);
      if (kw.trim()) params.append('keyword', kw.trim());
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi?${params}`, { headers: hdrs });
      if (res.ok) {
        const json = await res.json();
        setList(json.data || []);
        setTotal(json.total || 0);
        setPage(json.page || p);
        setTotalPages(json.pages || 1);
      }
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setLoading(false); }
  };

  const fetchHangHoa = async () => {
    try {
      const [resHH, resTo, resKho, resCT] = await Promise.all([
        fetch(`${API_BASE_URL}/api/hanghoa`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/tosanxuat`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/kho`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/cauhinh`, { headers: hdrs }),
      ]);
      if (resHH.ok)  setHangHoaList(await resHH.json());
      if (resTo.ok)  setToSanXuatList(await resTo.json());
      if (resKho.ok) setKhoList(await resKho.json());
      if (resCT.ok)  setCongTy(await resCT.json());
    } catch { toast.error('Không tải được danh mục hàng hoá / tổ / kho'); }
  };

  const fetchNguonLienKet = async () => {
    try {
      const [resX, resT] = await Promise.all([
        fetch(`${API_BASE_URL}/api/phieudenghi?loaiPhieu=XUAT_NVL&trangThai=HOAN_THANH&limit=100`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/phieudenghi?loaiPhieu=TRA_LAI_SX&trangThai=HOAN_THANH&limit=100`, { headers: hdrs }),
      ]);
      if (resX.ok) setDsNguonXuat((await resX.json()).data || []);
      if (resT.ok) setDsNguonTraLai((await resT.json()).data || []);
    } catch {
      // im lặng: chỉ là nguồn cho ô chọn phiếu liên kết, không chặn việc lập phiếu
    }
  };

  const handleFilter = () => fetchList(1, filterLoai, filterTrang, filterFrom, filterTo, keyword);

  // ── Form helpers ──────────────────────────────────────────────────────────
  // Kho mặc định cho phiếu mới: kho đang dùng đầu tiên (S5 — xưởng dùng một kho chung)
  const khoMacDinh = () => chuoiId(khoList.find(k => k.trangThai !== false)?.id);

  const openCreate = () => {
    setEditingPhieu(null);
    setFormData({ ...emptyForm(), khoXuatId: khoMacDinh(), toSanXuatId: toCuaToi });
    fetchNguonLienKet();
    setShowForm(true);
  };

  const openEdit = (phieu) => {
    setEditingPhieu(phieu);
    setFormData({
      loaiPhieu:    phieu.loaiPhieu,
      ngay:         phieu.ngay ? new Date(phieu.ngay).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      nguoiDeNghi:  phieu.nguoiDeNghi || '',
      toSanXuatId:  chuoiId(phieu.toSanXuatId),
      khoXuatId:    chuoiId(phieu.khoXuatId),
      khoNhapId:    chuoiId(phieu.khoNhapId),
      lyDo:         phieu.lyDo || '',
      phuongTienVC: phieu.phuongTienVC || '',
      benChiuPhiVC: phieu.benChiuPhiVC || '',
      maSoThue:     phieu.maSoThue || '',
      soDienThoai:  phieu.soDienThoai || '',
      phieuXuatGoc: phieu.phieuXuatGocId || '',
      phieuTraLai:  phieu.phieuTraLaiId || '',
      danhSachHang: phieu.danhSachHang?.map(r => ({ ...r, _uid: Math.random() })) || [emptyRow()],
      ghiChu:       phieu.ghiChu || '',
    });
    setShowDetail(false);
    setShowForm(true);
  };

  // Chọn phiếu liên kết → nạp danh sách hàng + hạn mức từ API theo dõi.
  //   TRA_LAI_SX: nguồn là phiếu Xuất NVL, hạn mức = số còn trả được
  //   XUAT_NVL  : nguồn là phiếu Trả lại, hạn mức = số còn xuất bù được
  const napLienKet = async (loai, id, nguon) => {
    const laTraLai = loai === 'TRA_LAI_SX';
    if (!id) {
      setFormData(p => ({ ...p, phieuXuatGoc: '', phieuTraLai: '', danhSachHang: [emptyRow()] }));
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${id}/theo-doi`, { headers: hdrs });
      const td = await res.json();
      if (!res.ok) { toast.error(td.message || 'Không tải được phiếu liên kết'); return; }

      const truong = laTraLai ? 'conTraDuoc' : 'conXuatBu';
      const rows = (td.theoHang || []).filter(t => t[truong] > 0).map(t => ({
        _uid: Math.random(),
        hangHoaId: t.hangHoaId, maHang: t.maHang, tenHang: t.tenHang, dvt: t.dvt,
        slCan: laTraLai ? 0 : t[truong],   // trả lại: SX tự điền số lỗi; xuất bù: mặc định bù đủ
        thucXuat: 0, ghiChu: '',
        _max: t[truong],
      }));
      if (!rows.length) toast(laTraLai ? 'Phiếu này đã trả lại hết số đã xuất' : 'Phiếu trả lại này đã được xuất bù đủ');

      setFormData(p => ({
        ...p,
        phieuXuatGoc: laTraLai ? id : '',
        phieuTraLai:  laTraLai ? '' : id,
        // Trả lại / xuất bù mặc định cùng tổ, cùng kho với phiếu nguồn
        toSanXuatId: p.toSanXuatId || chuoiId(nguon?.toSanXuatId),
        khoXuatId:   p.khoXuatId   || chuoiId(nguon?.khoXuatId),
        ghiChu:  p.ghiChu  || (!laTraLai && nguon?.maPhieu ? `Xuất bù hàng lỗi theo phiếu trả lại ${nguon.maPhieu}` : ''),
        danhSachHang: rows.length ? rows : [emptyRow()],
      }));
    } catch { toast.error('Lỗi kết nối server'); }
  };

  // Lối tắt từ màn chi tiết: "Trả lại hàng lỗi" / "Xuất bù"
  const taoTuPhieu = (loai, nguon) => {
    setEditingPhieu(null);
    setFormData({ ...emptyForm(), loaiPhieu: loai, khoXuatId: khoMacDinh(), toSanXuatId: toCuaToi });
    fetchNguonLienKet();
    setShowDetail(false);
    setShowForm(true);
    napLienKet(loai, nguon.id, nguon);
  };

  const doiLoaiPhieu = (loai) => setFormData(p => {
    const coLienKet = p.phieuXuatGoc || p.phieuTraLai;
    return {
      ...p,
      loaiPhieu: loai,
      phieuXuatGoc: '',
      phieuTraLai: '',
      danhSachHang: coLienKet ? [emptyRow()] : p.danhSachHang,
    };
  });

  const addRow = () => setFormData(p => ({ ...p, danhSachHang: [...p.danhSachHang, emptyRow()] }));
  const removeRow = (uid) => setFormData(p => ({ ...p, danhSachHang: p.danhSachHang.filter(r => r._uid !== uid) }));
  const updateRow = (uid, field, value) => setFormData(p => ({
    ...p,
    danhSachHang: p.danhSachHang.map(r =>
      r._uid === uid ? { ...r, [field]: ['slCan','thucXuat'].includes(field) ? Number(value) : value } : r
    ),
  }));

  const selectHangHoa = (uid, hhId) => {
    const hh = hangHoaList.find(h => h.id === Number(hhId));
    if (!hh) return;
    setFormData(p => ({
      ...p,
      danhSachHang: p.danhSachHang.map(r =>
        r._uid === uid ? { ...r, hangHoaId: hh.id, maHang: hh.maHangHoa, tenHang: hh.tenHangHoa, dvt: hh.donViTinh } : r
      ),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const coLienKet = formData.loaiPhieu === 'TRA_LAI_SX' || !!formData.phieuTraLai;

    if (formData.loaiPhieu === 'TRA_LAI_SX') {
      if (!formData.phieuXuatGoc) { toast.error('Chọn phiếu xuất NVL gốc của hàng bị lỗi'); return; }
      if (!formData.lyDo.trim())  { toast.error('Ghi lý do trả lại / mô tả lỗi'); return; }
    }
    if (LOAI_CAN_TO.includes(formData.loaiPhieu) && !formData.toSanXuatId) { toast.error('Chọn bộ phận (tổ sản xuất)'); return; }
    if (!formData.khoXuatId) { toast.error('Chọn kho'); return; }
    if (formData.loaiPhieu === 'XUAT_DIEU_CHUYEN') {
      if (!formData.khoNhapId) { toast.error('Chọn kho nhập'); return; }
      if (formData.khoNhapId === formData.khoXuatId) { toast.error('Kho nhập phải khác kho xuất'); return; }
    }

    // Phiếu liên kết: bỏ dòng số lượng 0 (không trả / không bù mã đó)
    const validRows = coLienKet
      ? formData.danhSachHang.filter(r => r.hangHoaId && Number(r.slCan) > 0)
      : formData.danhSachHang.filter(r => r.hangHoaId || r.tenHang || r.maHang);
    if (!validRows.length) {
      toast.error(coLienKet ? 'Nhập số lượng cho ít nhất một mã hàng' : 'Cần ít nhất một dòng hàng hoá');
      return;
    }
    const vuot = validRows.find(r => r._max !== undefined && Number(r.slCan) > r._max);
    if (vuot) { toast.error(`[${vuot.maHang}] vượt số tối đa ${vuot._max}`); return; }
    // Mỗi dòng phải là hàng hoá trong danh mục (bản cũ cho gõ tay → tới lúc hoàn tất mới báo lỗi, phiếu kẹt ở Đã duyệt)
    const chuaChon = validRows.find(r => !r.hangHoaId);
    if (chuaChon) { toast.error(`Dòng "${chuaChon.tenHang || chuaChon.maHang}" chưa chọn hàng hoá trong danh mục`); return; }

    setSubmitting(true);
    try {
      const url    = editingPhieu ? `${API_BASE_URL}/api/phieudenghi/${editingPhieu.id}` : `${API_BASE_URL}/api/phieudenghi`;
      const method = editingPhieu ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { ...hdrs, 'Content-Type': 'application/json' },
        // Tên trường theo đặc tả F5.2 (…Id); mã / tên / ĐVT do máy chủ chụp từ danh mục, không gửi
        body: JSON.stringify({
          ...Object.fromEntries(Object.entries(formData).filter(([k]) => !['phieuXuatGoc', 'phieuTraLai', 'danhSachHang', 'toSanXuatId', 'khoXuatId', 'khoNhapId'].includes(k))),
          toSanXuatId: formData.toSanXuatId ? Number(formData.toSanXuatId) : null,
          khoXuatId:   Number(formData.khoXuatId),
          khoNhapId:   formData.loaiPhieu === 'XUAT_DIEU_CHUYEN' ? Number(formData.khoNhapId) : null,
          phieuXuatGocId: formData.phieuXuatGoc ? Number(formData.phieuXuatGoc) : null,
          phieuTraLaiId:  formData.phieuTraLai ? Number(formData.phieuTraLai) : null,
          danhSachHang: validRows.map(r => ({ hangHoaId: Number(r.hangHoaId), slCan: Number(r.slCan), ghiChu: r.ghiChu || '' })),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        toast.success(editingPhieu ? 'Đã cập nhật phiếu' : 'Đã tạo phiếu đề nghị');
        setShowForm(false);
        fetchList(1);
      } else {
        toast.error(json.message || 'Lỗi lưu phiếu');
      }
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setSubmitting(false); }
  };

  // ── Detail ────────────────────────────────────────────────────────────────
  const moChiTiet = async (p) => {
    setDetailPhieu(p);
    setShowDetail(true);
    setShowPrint(false);
    setTheoDoi(null);
    setNhapDuyet({});
    if (!['XUAT_NVL', 'TRA_LAI_SX'].includes(p.loaiPhieu)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${p.id}/theo-doi`, { headers: hdrs });
      if (res.ok) setTheoDoi({ ...(await res.json()), id: p.id });
    } catch {
      // im lặng: phần theo dõi là thông tin thêm, chi tiết phiếu vẫn xem được
    }
  };

  // ── Approve / Reject ──────────────────────────────────────────────────────
  const handleDuyet = async (phieu) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${phieu.id}/duyet`, {
        method: 'PUT',
        headers: { ...hdrs, 'Content-Type': 'application/json' },
        // Theo thứ tự dòng của phiếu: thực xuất (0 = dùng số đề nghị) + đơn giá (bắt buộc với phiếu nhập NVL)
        body: JSON.stringify({ danhSachHang: phieu.danhSachHang.map((r, i) => ({
          thucXuat: Number(nhapDuyet[i]?.thucXuat ?? r.thucXuat) || 0,
          donGia: Number(nhapDuyet[i]?.donGia ?? r.donGia) || 0,
        })) }),
      });
      if (res.ok) { toast.success('Đã duyệt phiếu'); setShowDetail(false); fetchList(page); }
      else { const j = await res.json(); toast.error(j.message); }
    } catch { toast.error('Lỗi kết nối'); }
  };

  const handleXoa = async (phieu) => {
    if (!window.confirm(`Xoá phiếu ${phieu.maPhieu}? Phiếu chưa duyệt nên chưa động tới kho; xoá rồi không khôi phục được.`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${phieu.id}`, { method: 'DELETE', headers: hdrs });
      const j = await res.json();
      if (res.ok) { toast.success(j.message); setShowDetail(false); fetchList(page); }
      else toast.error(j.message || 'Không xoá được phiếu');
    } catch { toast.error('Lỗi kết nối'); }
  };

  const handleTuChoi = async (phieu) => {
    const lyDo = window.prompt('Lý do từ chối phiếu:'); // US-TK-03 AC2 — ghi lý do
    if (lyDo === null) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${phieu.id}/tuchoi`, {
        method: 'PUT', headers: { ...hdrs, 'Content-Type': 'application/json' }, body: JSON.stringify({ lyDo }),
      });
      if (res.ok) { toast.success('Đã từ chối phiếu'); setShowDetail(false); fetchList(page); }
      else { const j = await res.json(); toast.error(j.message); }
    } catch { toast.error('Lỗi kết nối'); }
  };

  const handleHoanTat = async (phieu) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${phieu.id}/hoantat`, {
        method: 'PUT', headers: hdrs,
      });
      if (res.ok) {
        const { phieuKho } = await res.json();
        toast.success(phieu.loaiPhieu === 'TRA_LAI_SX'
          ? `Đã nhập hàng trả lại vào khu cách ly (${phieuKho?.maPhieu}) — chờ QC xử lý`
          : `Đã hoàn tất phiếu — sinh phiếu kho ${phieuKho?.maPhieu}`);
        setShowDetail(false);
        fetchList(page);
      } else {
        const j = await res.json();
        toast.error(j.message || 'Không hoàn tất được phiếu');
      }
    } catch { toast.error('Lỗi kết nối'); }
  };

  const handlePrint = () => {
    const content = printRef.current?.innerHTML;
    if (!content) return;
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>In phiếu</title>
      <style>
        body { margin: 0; padding: 0; }
        @page { size: A4; margin: 0; }
        @media print { body { -webkit-print-color-adjust: exact; } }
      </style>
      </head><body>${content}</body></html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => { w.print(); w.close(); }, 300);
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  const inputCls = { width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', background: 'rgba(15,23,42,0.07)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box', fontSize: '0.88rem' };
  const labelCls = { display: 'block', marginBottom: '0.35rem', fontSize: '0.82rem', color: 'var(--text-secondary)' };
  const chip = (color) => ({ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600, color, background: 'rgba(15,23,42,0.05)', border: `1px solid ${color}40` });

  const FormModal = () => {
    const laTraLai = formData.loaiPhieu === 'TRA_LAI_SX';
    const laNhap = LOAI_NHAP.includes(formData.loaiPhieu);
    const coLienKet = laTraLai || !!formData.phieuTraLai;
    const chuaChonGoc = laTraLai && !formData.phieuXuatGoc;

    return createPortal(
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 9999, padding: '1.5rem', overflowY: 'auto' }}>
      <div style={{ width: '100%', maxWidth: '860px', borderRadius: '14px', background: 'var(--glass-bg)', backdropFilter: 'blur(12px)', border: '1px solid var(--glass-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', marginBottom: '2rem' }}>
        {/* Header */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontWeight: 700 }}>{editingPhieu ? 'Sửa Phiếu Đề Nghị' : 'Tạo Phiếu Đề Nghị Mới'}</h3>
          <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Loại phiếu + Ngày */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={labelCls}>Loại phiếu <span style={{ color: 'red' }}>*</span></label>
              <select value={formData.loaiPhieu} onChange={e => doiLoaiPhieu(e.target.value)} style={inputCls} disabled={!!editingPhieu}>
                {(editingPhieu ? LOAI_OPTIONS : loaiDuocLap).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label style={labelCls}>Ngày</label>
              <input type="date" value={formData.ngay} onChange={e => setFormData(p => ({ ...p, ngay: e.target.value }))} style={inputCls} />
            </div>
          </div>

          {/* Liên kết vòng hàng lỗi */}
          {laTraLai && (
            <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.3)' }}>
              <label style={labelCls}>Phiếu xuất NVL gốc (hàng bị lỗi) <span style={{ color: 'red' }}>*</span></label>
              <select value={formData.phieuXuatGoc} disabled={!!editingPhieu} style={inputCls}
                onChange={e => napLienKet('TRA_LAI_SX', e.target.value, dsNguonXuat.find(x => x.id === Number(e.target.value)))}>
                <option value="">-- Chọn phiếu xuất đã hoàn tất --</option>
                {editingPhieu && formData.phieuXuatGoc && !dsNguonXuat.some(x => x.id === Number(formData.phieuXuatGoc)) && (
                  <option value={formData.phieuXuatGoc}>{maCua(editingPhieu.phieuXuatGoc)}</option>
                )}
                {dsNguonXuat.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.maPhieu} — {x.toSanXuat?.tenTo || 'không rõ bộ phận'} — {x.ngay ? new Date(x.ngay).toLocaleDateString('vi-VN') : ''}
                  </option>
                ))}
              </select>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.45rem', lineHeight: 1.5 }}>
                Hàng trả lại vào <strong style={{ color: '#f97316' }}>khu cách ly</strong>: không xuất được, không tính vào tồn khả dụng.
                QC sẽ kết luận từng cái: đạt (về tồn thường), sửa lại, trả nhà cung cấp hoặc huỷ.
                Sau khi hoàn tất phiếu này có thể lập phiếu <strong>xuất bù</strong> ngay, không cần chờ QC.
              </div>
            </div>
          )}
          {formData.loaiPhieu === 'XUAT_NVL' && (
            <div>
              <label style={labelCls}>Xuất bù cho phiếu trả lại (bỏ trống nếu là phiếu xuất thường)</label>
              <select value={formData.phieuTraLai} disabled={!!editingPhieu} style={inputCls}
                onChange={e => napLienKet('XUAT_NVL', e.target.value, dsNguonTraLai.find(x => x.id === Number(e.target.value)))}>
                <option value="">-- Không phải xuất bù --</option>
                {editingPhieu && formData.phieuTraLai && !dsNguonTraLai.some(x => x.id === Number(formData.phieuTraLai)) && (
                  <option value={formData.phieuTraLai}>{maCua(editingPhieu.phieuTraLai)}</option>
                )}
                {dsNguonTraLai.map(x => (
                  <option key={x.id} value={x.id}>
                    {x.maPhieu} — trả lại từ {maCua(x.phieuXuatGoc)} — {x.toSanXuat?.tenTo || ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Người đề nghị + Bộ phận */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={labelCls}>{laTraLai ? 'Người trả hàng' : 'Người đề nghị'}</label>
              <input value={formData.nguoiDeNghi} onChange={e => setFormData(p => ({ ...p, nguoiDeNghi: e.target.value }))} style={inputCls} placeholder="Họ tên..." />
            </div>
            <div>
              <label style={labelCls}>
                Bộ phận (tổ sản xuất){LOAI_CAN_TO.includes(formData.loaiPhieu) && <span style={{ color: 'red' }}> *</span>}
              </label>
              <select value={formData.toSanXuatId} onChange={e => setFormData(p => ({ ...p, toSanXuatId: e.target.value }))} style={inputCls}
                disabled={laToTruong} title={laToTruong ? 'Tổ trưởng chỉ lập phiếu cho tổ của mình' : undefined}>
                <option value="">-- Chọn tổ --</option>
                {tuyChon(toSanXuatList, formData.toSanXuatId).map(t => (
                  <option key={t.id} value={t.id}>{t.tenTo}{t.trangThai === false ? ' (ngừng sử dụng)' : ''}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Kho */}
          <div style={{ display: 'grid', gridTemplateColumns: formData.loaiPhieu === 'XUAT_DIEU_CHUYEN' ? '1fr 1fr' : '1fr', gap: '1rem' }}>
            <div>
              <label style={labelCls}>Kho {laNhap ? 'nhập' : 'xuất'}{laTraLai ? ' (khu cách ly)' : ''} <span style={{ color: 'red' }}>*</span></label>
              <select value={formData.khoXuatId} onChange={e => setFormData(p => ({ ...p, khoXuatId: e.target.value }))} style={inputCls}>
                <option value="">-- Chọn kho --</option>
                {tuyChon(khoList, formData.khoXuatId).map(k => (
                  <option key={k.id} value={k.id}>{k.tenKho}{k.trangThai === false ? ' (ngừng sử dụng)' : ''}</option>
                ))}
              </select>
              {!khoList.length && (
                <div style={{ fontSize: '0.75rem', color: '#d97706', marginTop: '0.35rem' }}>Chưa có kho nào — Quản trị thêm kho ở Cài đặt → Quản lý kho.</div>
              )}
            </div>
            {formData.loaiPhieu === 'XUAT_DIEU_CHUYEN' && (
              <div>
                <label style={labelCls}>Kho nhập <span style={{ color: 'red' }}>*</span></label>
                <select value={formData.khoNhapId} onChange={e => setFormData(p => ({ ...p, khoNhapId: e.target.value }))} style={inputCls}>
                  <option value="">-- Chọn kho đích --</option>
                  {tuyChon(khoList, formData.khoNhapId).filter(k => String(k.id) !== formData.khoXuatId).map(k => (
                    <option key={k.id} value={k.id}>{k.tenKho}{k.trangThai === false ? ' (ngừng sử dụng)' : ''}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {laTraLai && (
            <div>
              <label style={labelCls}>Lý do trả lại / mô tả lỗi <span style={{ color: 'red' }}>*</span></label>
              <input value={formData.lyDo} onChange={e => setFormData(p => ({ ...p, lyDo: e.target.value }))} style={inputCls} placeholder="VD: vải bị loang màu, rách mép..." />
            </div>
          )}

          {/* Conditional fields */}
          {formData.loaiPhieu === 'XUAT_DIEU_CHUYEN' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelCls}>Lý do xuất</label>
                <input value={formData.lyDo} onChange={e => setFormData(p => ({ ...p, lyDo: e.target.value }))} style={inputCls} />
              </div>
              <div>
                <label style={labelCls}>Phương tiện VC</label>
                <input value={formData.phuongTienVC} onChange={e => setFormData(p => ({ ...p, phuongTienVC: e.target.value }))} style={inputCls} />
              </div>
              <div>
                <label style={labelCls}>Bên chịu phí VC</label>
                <input value={formData.benChiuPhiVC} onChange={e => setFormData(p => ({ ...p, benChiuPhiVC: e.target.value }))} style={inputCls} />
              </div>
            </div>
          )}
          {formData.loaiPhieu === 'XUAT_BAN' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelCls}>Mã số thuế</label>
                <input value={formData.maSoThue} onChange={e => setFormData(p => ({ ...p, maSoThue: e.target.value }))} style={inputCls} />
              </div>
              <div>
                <label style={labelCls}>Số điện thoại</label>
                <input value={formData.soDienThoai} onChange={e => setFormData(p => ({ ...p, soDienThoai: e.target.value }))} style={inputCls} />
              </div>
              <div>
                <label style={labelCls}>Lý do xuất</label>
                <input value={formData.lyDo} onChange={e => setFormData(p => ({ ...p, lyDo: e.target.value }))} style={inputCls} />
              </div>
            </div>
          )}

          {/* Bảng hàng */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Danh sách hàng hoá</label>
              {!coLienKet && (
                <button type="button" onClick={addRow} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', color: '#3b82f6', borderRadius: '6px', padding: '0.3rem 0.6rem', cursor: 'pointer' }}>
                  <Plus size={14} /> Thêm dòng
                </button>
              )}
            </div>
            {chuaChonGoc ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem', border: '1px dashed var(--glass-border)', borderRadius: '8px' }}>
                Chọn phiếu xuất gốc để nạp danh sách hàng đã xuất
              </div>
            ) : (
            <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
                <thead>
                  <tr style={{ background: 'rgba(15,23,42,0.05)', borderBottom: '1px solid var(--glass-border)' }}>
                    {['Hàng hoá', 'Mã hàng', 'Tên hàng', 'ĐVT', laTraLai ? 'SL Trả' : 'SL Cần', 'Ghi chú', ''].map((h, i) => (
                      <th key={i} style={{ padding: '0.5rem 0.6rem', fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {formData.danhSachHang.map(row => (
                    <tr key={row._uid} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '180px' }}>
                        <select
                          value={row.hangHoaId || ''}
                          onChange={e => selectHangHoa(row._uid, e.target.value)}
                          style={{ ...inputCls, fontSize: '0.78rem', opacity: coLienKet ? 0.6 : 1 }}
                          disabled={coLienKet}
                        >
                          <option value="">-- Chọn --</option>
                          {hangHoaList.map(hh => (
                            <option key={hh.id} value={hh.id}>{hh.maHangHoa} - {hh.tenHangHoa}</option>
                          ))}
                        </select>
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '90px' }}>
                        <input value={row.maHang} readOnly style={{ ...inputCls, fontSize: '0.78rem', opacity: 0.75 }} placeholder="Mã..." />
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '160px' }}>
                        <input value={row.tenHang} readOnly style={{ ...inputCls, fontSize: '0.78rem', opacity: 0.75 }} placeholder="Tên hàng..." />
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '70px' }}>
                        <input value={row.dvt} readOnly style={{ ...inputCls, fontSize: '0.78rem', textAlign: 'center', opacity: 0.75 }} />
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '80px' }}>
                        <input type="number" min="0" max={row._max} step="any" value={row.slCan} onChange={e => updateRow(row._uid, 'slCan', e.target.value)} style={{ ...inputCls, fontSize: '0.78rem', textAlign: 'right', borderColor: row._max !== undefined && row.slCan > row._max ? '#ef4444' : undefined }} />
                        {row._max !== undefined && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem', textAlign: 'right' }}>tối đa {fmt(row._max)}</div>
                        )}
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', minWidth: '120px' }}>
                        <input value={row.ghiChu} onChange={e => updateRow(row._uid, 'ghiChu', e.target.value)} style={{ ...inputCls, fontSize: '0.78rem' }} />
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem' }}>
                        <button type="button" onClick={() => removeRow(row._uid)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>

          {/* Ghi chú */}
          <div>
            <label style={labelCls}>Ghi chú</label>
            <textarea value={formData.ghiChu} onChange={e => setFormData(p => ({ ...p, ghiChu: e.target.value }))} style={{ ...inputCls, height: '60px', resize: 'vertical' }} />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', background: 'transparent', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', cursor: 'pointer' }}>Hủy</button>
            <button type="submit" disabled={submitting} style={{ padding: '0.6rem 1.4rem', borderRadius: '8px', background: 'var(--accent-primary)', color: 'white', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600 }}>
              <Save size={16} /> {submitting ? 'Đang lưu...' : 'Lưu phiếu'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
    );
  };

  // Bảng truy vết vòng hàng lỗi trong màn chi tiết
  const TruyVet = ({ p }) => {
    if (!['XUAT_NVL', 'TRA_LAI_SX'].includes(p.loaiPhieu) || p.trangThai !== 'HOAN_THANH') return null;
    if (!theoDoi || theoDoi.id !== p.id) {
      return <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Đang tải truy vết...</div>;
    }
    const laXuat = p.loaiPhieu === 'XUAT_NVL';
    const th = { padding: '0.45rem 0.6rem', fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600, textAlign: 'right', whiteSpace: 'nowrap' };
    const td = { padding: '0.45rem 0.6rem', fontSize: '0.8rem', textAlign: 'right' };
    const cot = laXuat
      ? [['daXuat', 'Đã xuất'], ['daTra', 'Đã trả lại', '#f97316'], ['dangTra', 'Đang chờ trả', '#f59e0b']]
      : [['daTra', 'Đã trả'], ['daXuatBu', 'Đã xuất bù', '#3b82f6'], ['qcDat', 'QC đạt', '#10b981'],
         ['qcTraNCC', 'Trả NCC', '#a855f7'], ['qcHuy', 'Huỷ', '#ef4444'], ['choQC', 'Chờ QC / đang sửa', '#f59e0b']];

    const qcXacSuat = laXuat && (theoDoi.phieuQC || []).some(q => q.hinhThucKiem === 'XAC_SUAT');
    const coTraLai = laXuat && (theoDoi.phieuTraLai || []).some(t => t.trangThai !== 'TU_CHOI');

    return (
      <div style={{ borderRadius: '10px', border: '1px solid rgba(249,115,22,0.3)', background: 'rgba(249,115,22,0.05)', padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <RotateCcw size={15} color="#f97316" /> Truy vết hàng lỗi
        </div>

        {qcXacSuat && coTraLai && (
          <div style={{ fontSize: '0.78rem', color: '#d97706', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <AlertTriangle size={14} /> Lô này đã qua QC kiểm xác suất nhưng sản xuất vẫn trả lại hàng lỗi
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <th style={{ ...th, textAlign: 'left' }}>Mã hàng</th>
                <th style={{ ...th, textAlign: 'left' }}>Tên hàng</th>
                {cot.map(([k, lbl, color]) => <th key={k} style={{ ...th, color: color || th.color }}>{lbl}</th>)}
              </tr>
            </thead>
            <tbody>
              {(theoDoi.theoHang || []).map(t => (
                <tr key={t.hangHoaId} style={{ borderBottom: '1px solid rgba(15,23,42,0.04)' }}>
                  <td style={{ ...td, textAlign: 'left', fontWeight: 600 }}>{t.maHang}</td>
                  <td style={{ ...td, textAlign: 'left' }}>{t.tenHang}</td>
                  {cot.map(([k, , color]) => (
                    <td key={k} style={{ ...td, color: t[k] > 0 ? (color || 'white') : 'var(--text-secondary)', fontWeight: t[k] > 0 ? 600 : 400 }}>
                      {t[k] > 0 ? fmt(t[k]) : '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          {laXuat && (theoDoi.phieuQC || []).map(q => {
            const mau = q.tongMau || 0;
            const lo = q.tongLo || mau;
            return (
              <span key={q.id} style={chip('#06b6d4')}>
                {q.maKiemTra} · {q.hinhThucKiem === 'XAC_SUAT' ? `xác suất ${fmt(mau)}/${fmt(lo)}` : `kiểm toàn bộ ${fmt(mau)}`} · {KET_QUA_QC[q.ketQua]}
              </span>
            );
          })}
          {laXuat && (theoDoi.phieuTraLai || []).map(t => (
            <span key={t.id} style={chip('#f97316')}>↩ {t.maPhieu} · {fmt(t.tongSoLuong)} · {TRANG_THAI_MAP[t.trangThai]?.label}</span>
          ))}
          {!laXuat && (theoDoi.phieuXuatBu || []).map(x => (
            <span key={x.id} style={chip('#3b82f6')}>Xuất bù {x.maPhieu} · {fmt(x.tongSoLuong)} · {TRANG_THAI_MAP[x.trangThai]?.label}</span>
          ))}
          {!laXuat && (theoDoi.phieuQC || []).map(q => (
            <span key={q.id} style={chip(q.daGhiKho ? '#10b981' : '#64748b')}>
              {q.maKiemTra} · {KET_QUA_QC[q.ketQua]}
              {(q.phieuKhoSinhRa || []).length > 0 && <> → {(q.phieuKhoSinhRa || []).map(k => k.maPhieu).join(', ')}</>}
            </span>
          ))}
          {(theoDoi.phieuKho || []).map(k => (
            <span key={k.id} style={chip('#10b981')}>Phiếu kho {k.maPhieu} · {LOAI_PHIEU_KHO[k.loaiPhieu] || k.loaiPhieu}</span>
          ))}
          {laXuat && !(theoDoi.phieuQC || []).length && !(theoDoi.phieuTraLai || []).length && (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Chưa có phiếu QC hay phiếu trả lại nào</span>
          )}
          {!laXuat && !(theoDoi.phieuQC || []).length && (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>QC chưa xử lý — vào trang QA/QC, lập phiếu "Xử lý hàng SX trả lại"</span>
          )}
        </div>
      </div>
    );
  };

  const DetailModal = () => {
    if (!detailPhieu) return null;
    const p = detailPhieu;
    const laNhap = LOAI_NHAP.includes(p.loaiPhieu);
    const tdHienTai = theoDoi && theoDoi.id === p.id ? theoDoi : null;
    const ghiKhiDuyet = p.trangThai === 'CHO_DUYET' && isKho;
    const coDonGia = p.loaiPhieu === 'NHAP_NVL';
    const oSo = { width: '90px', padding: '0.3rem 0.45rem', borderRadius: '6px', background: '#fff', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', textAlign: 'right', fontSize: '0.8rem' };
    const doiNhap = (i, truong, v) => setNhapDuyet(prev => ({ ...prev, [i]: { ...prev[i], [truong]: v } }));
    const conTraDuoc = p.loaiPhieu === 'XUAT_NVL' && tdHienTai?.theoHang?.some(t => t.conTraDuoc > 0);
    const conXuatBu = p.loaiPhieu === 'TRA_LAI_SX' && tdHienTai?.theoHang?.some(t => t.conXuatBu > 0);

    return createPortal(
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 9999, padding: '1.5rem', overflowY: 'auto' }}>
        <div style={{ width: '100%', maxWidth: '860px', borderRadius: '14px', background: 'var(--glass-bg)', backdropFilter: 'blur(12px)', border: '1px solid var(--glass-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', marginBottom: '2rem' }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontWeight: 700, fontSize: '1.05rem' }}>{p.maPhieu}</span>
              <StatusBadge s={p.trangThai} />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {p.trangThai === 'CHO_DUYET' && isKho && (
                <>
                  <button onClick={() => handleDuyet(p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)', color: '#059669', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
                    <Check size={15} /> Duyệt
                  </button>
                  <button onClick={() => handleTuChoi(p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', cursor: 'pointer', fontSize: '0.85rem' }}>
                    <XCircle size={15} /> Từ chối
                  </button>
                </>
              )}
              {p.trangThai === 'DA_DUYET' && isKho && (
                <button onClick={() => handleHoanTat(p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.4)', color: '#3b82f6', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
                  <Check size={15} /> Hoàn tất
                </button>
              )}
              {conTraDuoc && (
                <button onClick={() => taoTuPhieu('TRA_LAI_SX', p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(249,115,22,0.12)', border: '1px solid rgba(249,115,22,0.4)', color: '#f97316', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
                  <RotateCcw size={15} /> Trả lại hàng lỗi
                </button>
              )}
              {conXuatBu && (
                <button onClick={() => taoTuPhieu('XUAT_NVL', p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.4)', color: '#3b82f6', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
                  <Plus size={15} /> Tạo phiếu xuất bù
                </button>
              )}
              {p.trangThai === 'CHO_DUYET' && (!laToTruong || LOAI_CAN_TO.includes(p.loaiPhieu)) && (
                <button onClick={() => openEdit(p)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(15,23,42,0.07)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.85rem' }}>
                  Sửa
                </button>
              )}
              {xoaDuoc(p) && (
                <button onClick={() => handleXoa(p)} title="Xoá phiếu chưa duyệt" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', cursor: 'pointer', fontSize: '0.85rem' }}>
                  <Trash2 size={15} /> Xoá
                </button>
              )}
              <button onClick={() => { setShowPrint(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.9rem', borderRadius: '8px', background: 'rgba(15,23,42,0.07)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.85rem' }}>
                <Printer size={15} /> In
              </button>
              <button onClick={() => setShowDetail(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
            </div>
          </div>

          <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Info grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', background: 'rgba(15,23,42,0.03)', borderRadius: '10px', padding: '1rem' }}>
              {[
                ['Loại phiếu', LOAI_OPTIONS.find(o => o.value === p.loaiPhieu)?.label + (p.phieuTraLai ? ' (xuất bù)' : '')],
                ['Ngày', p.ngay ? new Date(p.ngay).toLocaleDateString('vi-VN') : '—'],
                ['Người đề nghị', p.nguoiDeNghi || '—'],
                ['Bộ phận', p.toSanXuat?.tenTo || '—'],
                [laNhap ? 'Kho nhập' : 'Kho xuất', (p.khoXuat?.tenKho || '—') + (p.loaiPhieu === 'TRA_LAI_SX' ? ' (cách ly)' : '')],
                ['Người tạo', p.nguoiTao?.hoTen || '—'],
                ...(p.phieuXuatGoc ? [['Phiếu xuất gốc', maCua(p.phieuXuatGoc)]] : []),
                ...(p.phieuTraLai  ? [['Xuất bù cho phiếu', maCua(p.phieuTraLai)]] : []),
                ...(p.khoNhap    ? [['Kho nhập', p.khoNhap.tenKho]] : []),
                ...(p.lyDo      ? [[p.loaiPhieu === 'TRA_LAI_SX' ? 'Mô tả lỗi' : 'Lý do', p.lyDo]] : []),
                ...(p.nguoiDuyet ? [['Người duyệt', p.nguoiDuyet?.hoTen]] : []),
              ].map(([lbl, val]) => (
                <div key={lbl}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>{lbl}</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Items table */}
            <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'rgba(15,23,42,0.05)', borderBottom: '1px solid var(--glass-border)' }}>
                    {['STT','Mã hàng','Tên hàng / Vật tư','ĐVT', p.loaiPhieu === 'TRA_LAI_SX' ? 'SL Trả' : 'SL Cần', laNhap ? 'Thực Nhập' : 'Thực Xuất', ...(coDonGia ? ['Đơn giá'] : []), 'Ghi chú'].map((h, i) => (
                      <th key={i} style={{ padding: '0.6rem 0.75rem', fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600, textAlign: i >= 4 && h !== 'Ghi chú' ? 'right' : 'left' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(p.danhSachHang || []).map((row, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', color: 'var(--text-secondary)', textAlign: 'center' }}>{i + 1}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', fontWeight: 600 }}>{row.maHang}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem' }}>{row.tenHang}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', textAlign: 'center' }}>{row.dvt}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', textAlign: 'right', fontWeight: 600 }}>{row.slCan}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', textAlign: 'right', color: row.thucXuat > 0 ? '#059669' : 'var(--text-secondary)', fontWeight: row.thucXuat > 0 ? 700 : 400 }}>
                        {ghiKhiDuyet
                          ? <input type="number" min="0" step="any" placeholder={String(row.slCan)} title="Bỏ trống = dùng số đề nghị"
                              value={nhapDuyet[i]?.thucXuat ?? ''} onChange={e => doiNhap(i, 'thucXuat', e.target.value)} style={oSo} />
                          : (row.thucXuat || '—')}
                      </td>
                      {coDonGia && (
                        <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', textAlign: 'right' }}>
                          {ghiKhiDuyet
                            ? <input type="number" min="0" step="any" placeholder="Bắt buộc" value={nhapDuyet[i]?.donGia ?? ''}
                                onChange={e => doiNhap(i, 'donGia', e.target.value)} style={oSo} />
                            : (row.donGia > 0 ? fmt(row.donGia) : '—')}
                        </td>
                      )}
                      <td style={{ padding: '0.55rem 0.75rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{row.ghiChu}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {p.ghiChu && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ghi chú: <span style={{ color: 'var(--text-primary)' }}>{p.ghiChu}</span></div>}

            {TruyVet({ p })}
          </div>
        </div>

        {/* Hidden print area */}
        <div ref={printRef} style={{ display: 'none' }}>
          <PrintView phieu={p} congTy={congTy} />
        </div>
      </div>,
      document.body
    );
  };

  const PrintModal = () => {
    if (!detailPhieu || !showPrint) return null;
    return createPortal(
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 10000, overflowY: 'auto', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', alignSelf: 'flex-end', marginRight: '1rem' }}>
          <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.1rem', borderRadius: '8px', background: 'var(--accent-primary)', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
            <Printer size={16} /> In ngay
          </button>
          <button onClick={() => setShowPrint(false)} style={{ padding: '0.55rem 1.1rem', borderRadius: '8px', background: 'rgba(15,23,42,0.1)', border: '1px solid rgba(15,23,42,0.2)', color: 'var(--text-primary)', cursor: 'pointer' }}>Đóng</button>
        </div>
        <div ref={printRef} style={{ background: 'white', boxShadow: '0 4px 20px rgba(0,0,0,0.5)', borderRadius: '4px' }}>
          <PrintView phieu={detailPhieu} congTy={congTy} />
        </div>
      </div>,
      document.body
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText size={22} color="var(--accent-primary)" /> Phiếu Đề Nghị Xuất / Nhập Kho
          </h2>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Quản lý phiếu đề nghị xuất kho, nhập kho, điều chuyển nội bộ và trả lại hàng lỗi</p>
        </div>
        <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 1.2rem', borderRadius: '10px', background: 'var(--accent-primary)', color: 'white', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}>
          <Plus size={18} /> Tạo phiếu mới
        </button>
      </div>

      {/* Filter bar */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', borderRadius: '12px', marginBottom: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 180px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Loại phiếu</label>
          <select value={filterLoai} onChange={e => setFilterLoai(e.target.value)} style={{ ...inputCls }}>
            <option value="">Tất cả</option>
            {LOAI_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Trạng thái</label>
          <select value={filterTrang} onChange={e => setFilterTrang(e.target.value)} style={{ ...inputCls }}>
            <option value="">Tất cả</option>
            {Object.entries(TRANG_THAI_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div style={{ flex: '1 1 130px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Từ ngày</label>
          <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} style={inputCls} />
        </div>
        <div style={{ flex: '1 1 130px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Đến ngày</label>
          <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} style={inputCls} />
        </div>
        <div style={{ flex: '2 1 200px', position: 'relative' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>Tìm kiếm</label>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
            <input value={keyword} onChange={e => setKeyword(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleFilter()} placeholder="Mã phiếu, người đề nghị..." style={{ ...inputCls, paddingLeft: '2rem' }} />
          </div>
        </div>
        <button onClick={handleFilter} style={{ padding: '0.6rem 1rem', borderRadius: '8px', background: 'var(--accent-primary)', color: 'white', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.85rem', fontWeight: 600 }}>
          Lọc
        </button>
      </div>

      {/* List table */}
      <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
                {['Mã phiếu','Loại phiếu','Ngày','Người đề nghị','Bộ phận','Số dòng','Trạng thái',''].map((h, i) => (
                  <th key={i} style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</td></tr>
              ) : list.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <FileText size={36} style={{ opacity: 0.2, display: 'block', margin: '0 auto 0.5rem' }} />
                  Chưa có phiếu đề nghị nào
                </td></tr>
              ) : list.map(p => (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--glass-border)', cursor: 'pointer' }}
                  className="table-row-hover"
                  onClick={() => moChiTiet(p)}
                >
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 700, fontSize: '0.88rem', color: 'var(--accent-primary)' }}>{p.maPhieu}</td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem' }}>
                    <span style={{ color: p.loaiPhieu === 'TRA_LAI_SX' ? '#f97316' : undefined }}>
                      {LOAI_OPTIONS.find(o => o.value === p.loaiPhieu)?.label}
                    </span>
                    {p.phieuXuatGoc && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>từ {maCua(p.phieuXuatGoc)}</div>}
                    {p.phieuTraLai && <div style={{ fontSize: '0.72rem', color: '#3b82f6' }}>xuất bù cho {maCua(p.phieuTraLai)}</div>}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{p.ngay ? new Date(p.ngay).toLocaleDateString('vi-VN') : '—'}</td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem' }}>{p.nguoiDeNghi || '—'}</td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{p.toSanXuat?.tenTo || '—'}</td>
                  <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', textAlign: 'center' }}>{p.danhSachHang?.length || 0}</td>
                  <td style={{ padding: '0.85rem 1rem' }}><StatusBadge s={p.trangThai} /></td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <button onClick={e => { e.stopPropagation(); moChiTiet(p); }}
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--glass-border)' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Hiển thị {list.length} / {total} phiếu</span>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <button onClick={() => fetchList(page - 1)} disabled={page <= 1} style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', background: 'rgba(15,23,42,0.07)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', cursor: page <= 1 ? 'not-allowed' : 'pointer', opacity: page <= 1 ? 0.4 : 1 }}>
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontSize: '0.82rem', minWidth: '80px', textAlign: 'center' }}>Trang {page}/{totalPages}</span>
              <button onClick={() => fetchList(page + 1)} disabled={page >= totalPages} style={{ padding: '0.35rem 0.6rem', borderRadius: '6px', background: 'rgba(15,23,42,0.07)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', cursor: page >= totalPages ? 'not-allowed' : 'pointer', opacity: page >= totalPages ? 0.4 : 1 }}>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Gọi như HÀM, không dùng <FormModal /> — các khối này khai báo bên trong trang, dùng như component thì mỗi lần state đổi
          React coi là component mới, gỡ và dựng lại cả form: gõ một ký tự là ô nhập mất con trỏ (lỗi có sẵn của bản gốc) */}
      {showForm && FormModal()}
      {showDetail && DetailModal()}
      {showPrint && PrintModal()}
    </div>
  );
};

export default PhieuDeNghiPage;
