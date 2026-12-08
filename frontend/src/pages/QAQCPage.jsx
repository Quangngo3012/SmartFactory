import React, { useState, useEffect, useContext } from 'react';
import { createPortal } from 'react-dom';
import { AuthContext } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  Plus, XCircle, Save, X,
  Eye, ChevronLeft, ChevronRight, Filter, RefreshCw, Pencil, Trash2,
} from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const BADGE = {
  DAT:           { label: 'Đạt',            bg: 'rgba(16,185,129,0.15)',  color: '#059669' },
  KHONG_DAT:     { label: 'Không Đạt',      bg: 'rgba(239,68,68,0.15)',   color: '#ef4444' },
  DUYET_MOT_PHAN:{ label: 'Duyệt một phần', bg: 'rgba(245,158,11,0.15)',  color: '#d97706' },
  CHO_KIEM_TRA:  { label: 'Chờ kiểm tra',   bg: 'rgba(148,163,184,0.15)', color: '#64748b' },
};

const LOAI_KD = {
  DAU_VAO:      { label: 'Đầu vào',      full: 'Đầu vào (Vật tư nhập kho)',          color: '#3b82f6' },
  XUAT_KHO:     { label: 'Xuất kho',     full: 'Hàng xuất kho cho sản xuất',         color: '#0e7490' },
  HANG_TRA_LAI: { label: 'Hàng trả lại', full: 'Xử lý hàng SX trả lại (cách ly)',    color: '#c2410c' },
  DAU_RA:       { label: 'Đầu ra',       full: 'Đầu ra (Thành phẩm)',                color: '#8b5cf6' },
};

const LOAI_PHIEU_KHO = {
  GIAI_PHONG_CACH_LY: 'về tồn thường',
  XUAT_HUY: 'xuất huỷ',
  XUAT_TRA_NCC: 'trả NCC',
};

const StatusBadge = ({ status }) => {
  const s = BADGE[status] || BADGE.CHO_KIEM_TRA;
  return (
    <span style={{ background: s.bg, color: s.color, padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
      {s.label}
    </span>
  );
};

const LoaiBadge = ({ loai }) => {
  const m = LOAI_KD[loai] || { label: loai, color: '#64748b' };
  return (
    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', background: `${m.color}26`, color: m.color, fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
      {m.label}
    </span>
  );
};

const emptyRow = () => ({
  id: Date.now() + Math.random(), hangHoa: '', soLuongLo: 1, soLuongKiemTra: 1, soLuongDat: 1,
  soLuongSuaLai: 0, soLuongHuy: 0, soLuongTraNCC: 0, loaiLoi: '',
});

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
// Làm tròn 4 số lẻ (như máy chủ): hàng trả lại ghi số lẻ, 6,5 − 4,1 − 2,3 cộng trừ trong máy ra 0,0999…
const r4 = (n) => Math.round(n * 10000) / 10000;

const SO_DONG = ['soLuongLo', 'soLuongKiemTra', 'soLuongDat', 'soLuongSuaLai', 'soLuongHuy', 'soLuongTraNCC'];
const soCuaDong = (d) => Object.fromEntries(SO_DONG.map(k => [k, Number(d[k]) || 0]));

// Phiếu đã ghi kho chỉ sửa được ghi chú (US-QC-04 AC5): gửi lại NGUYÊN số liệu cũ — máy chủ so từng trường, khác là chặn
const thanGiuNguyen = (p, ghiChu) => ({
  loaiKiemDinh: p.loaiKiemDinh, hinhThucKiem: p.hinhThucKiem, ketQua: p.ketQua, phieuThamChieu: p.phieuThamChieu, ghiChu,
  lenhSanXuatId: p.lenhSanXuatId || null, phieuDeNghiId: p.phieuDeNghiId || null, nhaCungCapId: p.nhaCungCapId || null,
  danhSachKiemTra: p.danhSachKiemTra.map(d => ({ hangHoaId: d.hangHoaId, loaiLoi: d.loaiLoi || '', ...soCuaDong(d) })),
});

// Lệnh đã đóng thì kết quả QC của nó khoá (máy chủ chặn) → không hiện nút Sửa cho đỡ bấm nhầm
const suaDuoc = (p) => !(p.lenhSanXuat && ['HOAN_THANH', 'DA_HUY'].includes(p.lenhSanXuat.trangThai));

// Khung modal — PHẢI khai báo ngoài QAQCPage. Khai báo bên trong thì mỗi lần state đổi là một component MỚI → React gỡ và
// dựng lại cả form: gõ một ký tự là ô nhập mất con trỏ (lỗi có sẵn ở bản gốc, phát hiện khi thử MOD-4)
const Overlay = ({ children }) => createPortal(
  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, backdropFilter: 'blur(4px)' }}>
    {children}
  </div>,
  document.body
);

const QAQCPage = () => {
  const { user } = useContext(AuthContext);
  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const headers = { 'Authorization': `Bearer ${userInfo?.token}` };

  // ── List state ─────────────────────────────────────────────────────────────
  const [qaqcList, setQaqcList]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [page, setPage]           = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]         = useState(0);

  // ── Filters ────────────────────────────────────────────────────────────────
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const [filterLoai, setFilterLoai]       = useState('');
  const [filterKetQua, setFilterKetQua]   = useState('');
  const [filterFrom, setFilterFrom]       = useState(firstDay.toISOString().split('T')[0]);
  const [filterTo, setFilterTo]           = useState(today.toISOString().split('T')[0]);

  // ── Catalog ────────────────────────────────────────────────────────────────
  const [hangHoaList, setHangHoaList] = useState([]);

  // ── Create modal ───────────────────────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [loaiKiemDinh, setLoaiKiemDinh] = useState('DAU_VAO');
  const [hinhThucKiem, setHinhThucKiem] = useState('TOAN_BO');
  const [phieuThamChieu, setPhieuThamChieu] = useState('');
  const [lenhSXList, setLenhSXList] = useState([]);   // lệnh đang chờ QC
  const [lenhSanXuat, setLenhSanXuat] = useState(''); // lệnh được gắn với phiếu này
  const [dsPhieuXuat, setDsPhieuXuat] = useState([]);     // XUAT_NVL đã duyệt / hoàn tất
  const [dsPhieuTraLai, setDsPhieuTraLai] = useState([]); // TRA_LAI_SX đã hoàn tất
  const [choQCTheoPhieu, setChoQCTheoPhieu] = useState({}); // id phiếu trả lại → tổng số còn chờ QC
  const [dsNCC, setDsNCC] = useState([]);
  const [phieuDeNghi, setPhieuDeNghi] = useState('');
  const [nhaCungCap, setNhaCungCap] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [danhSachKiemTra, setDanhSachKiemTra] = useState([emptyRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [dangSua, setDangSua] = useState(null); // phiếu đang sửa (null = lập mới) — US-QC-05

  // ── Detail modal ───────────────────────────────────────────────────────────
  const [selectedDetail, setSelectedDetail] = useState(null);

  // ── Fetch list ─────────────────────────────────────────────────────────────
  const fetchList = async (p = 1) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: p, limit: 15 });
      if (filterLoai) params.append('loaiKiemDinh', filterLoai);
      if (filterKetQua) params.append('ketQua', filterKetQua);
      if (filterFrom) params.append('fromDate', filterFrom);
      if (filterTo) params.append('toDate', filterTo);

      const res = await fetch(`${API_BASE_URL}/api/qaqc?${params}`, { headers });
      const json = await res.json();
      if (res.ok) {
        setQaqcList(json.data ?? json);
        setTotal(json.total ?? (json.data ?? json).length);
        setTotalPages(json.pages ?? 1);
        setPage(p);
      } else {
        toast.error(json.message || 'Lỗi khi tải dữ liệu');
      }
    } catch {
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const fetchHangHoa = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/hanghoa`, { headers });
      if (res.ok) setHangHoaList(await res.json());
    } catch {
      toast.error('Lỗi khi tải danh mục hàng hoá');
    }
  };

  // Chỉ lấy lệnh chưa đóng — lệnh đã HOÀN THÀNH / ĐÃ HUỶ thì không nghiệm thu nữa
  const fetchLenhSX = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/lenhsx`, { headers });
      if (!res.ok) return; // vai trò không có quyền đọc thì bỏ qua, không báo lỗi ồn ào
      const data = await res.json();
      const ds = Array.isArray(data) ? data : (data.data || []);
      setLenhSXList(ds.filter(l => ['CHO_QC', 'DANG_THUC_HIEN'].includes(l.trangThai)));
    } catch {
      // im lặng: ô chọn lệnh là tuỳ chọn, không chặn việc lập phiếu
    }
  };

  // Nguồn liên kết cho phiếu kiểm hàng xuất kho / hàng trả lại + danh sách nhà cung cấp
  const fetchNguonLienKet = async () => {
    try {
      const [resX, resT, resNCC] = await Promise.all([
        fetch(`${API_BASE_URL}/api/phieudenghi?loaiPhieu=XUAT_NVL&limit=100`, { headers }),
        fetch(`${API_BASE_URL}/api/phieudenghi?loaiPhieu=TRA_LAI_SX&trangThai=HOAN_THANH&limit=100`, { headers }),
        fetch(`${API_BASE_URL}/api/doitac`, { headers }),
      ]);
      if (resX.ok) setDsPhieuXuat(((await resX.json()).data || []).filter(p => ['DA_DUYET', 'HOAN_THANH'].includes(p.trangThai)));
      if (resT.ok) {
        const dsT = (await resT.json()).data || [];
        setDsPhieuTraLai(dsT);
        demChoQC(dsT); // không chờ: ô chọn hiện ngay, phiếu đã xử lý hết được ẩn khi đếm xong
      }
      if (resNCC.ok) {
        const d = await resNCC.json();
        const ds = Array.isArray(d) ? d : (d.data || []);
        setDsNCC(ds.filter(x => x.loaiDoiTac === 'NCC' && x.trangThai !== false));
      }
    } catch {
      // im lặng: chỉ là nguồn cho ô chọn phiếu liên kết / nhà cung cấp
    }
  };

  // Số còn chờ QC của từng phiếu trả lại — lấy từ API theo dõi (cùng cách tính máy chủ dùng để chặn khi lưu),
  // để ẩn phiếu đã xử lý hết khỏi ô chọn. Phiếu nào lỗi thì không có số → vẫn hiện; máy chủ vẫn chặn khi lưu.
  const demChoQC = async (ds) => {
    const kq = await Promise.all(ds.map(async (p) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${p.id}/theo-doi`, { headers });
        if (!res.ok) return null;
        const td = await res.json();
        return [p.id, (td.theoHang || []).reduce((s, t) => s + (Number(t.choQC) || 0), 0)];
      } catch { return null; }
    }));
    setChoQCTheoPhieu(Object.fromEntries(kq.filter(Boolean)));
  };

  useEffect(() => { fetchList(1); fetchHangHoa(); fetchLenhSX(); }, []);

  const handleFilter = () => fetchList(1);

  // ── Create form helpers ────────────────────────────────────────────────────
  const resetCreateForm = () => {
    setLoaiKiemDinh('DAU_VAO');
    setHinhThucKiem('TOAN_BO');
    setPhieuThamChieu('');
    setGhiChu('');
    setDanhSachKiemTra([emptyRow()]);
    setLenhSanXuat('');
    setPhieuDeNghi('');
    setNhaCungCap('');
    setDangSua(null);
  };

  const openCreate = () => {
    fetchNguonLienKet();
    setShowCreate(true);
  };

  // US-QC-05 — nạp phiếu vào cùng form lập phiếu
  const openEdit = (p) => {
    fetchNguonLienKet();
    setDangSua(p);
    setLoaiKiemDinh(p.loaiKiemDinh);
    setHinhThucKiem(p.hinhThucKiem || 'TOAN_BO');
    setPhieuThamChieu(p.phieuThamChieu || '');
    setGhiChu(p.ghiChu || '');
    setLenhSanXuat(p.lenhSanXuatId ? String(p.lenhSanXuatId) : '');
    setPhieuDeNghi(p.phieuDeNghiId ? String(p.phieuDeNghiId) : '');
    setNhaCungCap(p.nhaCungCapId ? String(p.nhaCungCapId) : '');
    setDanhSachKiemTra((p.danhSachKiemTra || []).map(d => ({ ...emptyRow(), hangHoa: d.hangHoaId, loaiLoi: d.loaiLoi || '', ...soCuaDong(d) })));
    setShowCreate(true);
  };

  const handleXoa = async (p) => {
    if (!window.confirm(`Xoá phiếu nháp ${p.maKiemTra}? Không khôi phục được.`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/qaqc/${p.id}`, { method: 'DELETE', headers });
      const data = await res.json();
      if (res.ok) { toast.success(data.message); fetchList(page); }
      else toast.error(data.message || 'Không xoá được phiếu');
    } catch { toast.error('Lỗi kết nối server'); }
  };

  const doiLoaiKiemDinh = (loai) => {
    setLoaiKiemDinh(loai);
    setPhieuDeNghi('');
    setNhaCungCap('');
    setLenhSanXuat('');
    setDanhSachKiemTra([emptyRow()]);
    if (loai === 'HANG_TRA_LAI') setHinhThucKiem('TOAN_BO');
  };

  const doiHinhThuc = (ht) => {
    setHinhThucKiem(ht);
    setDanhSachKiemTra(prev => prev.map(r => {
      if (ht === 'XAC_SUAT') return { ...r, soLuongLo: Math.max(r.soLuongLo || 0, r.soLuongKiemTra) };
      // Kiểm toàn bộ: số kiểm = cỡ lô
      const kiem = Math.max(1, r.soLuongLo || r.soLuongKiemTra);
      const loi = (r.soLuongSuaLai || 0) + (r.soLuongHuy || 0) + (r.soLuongTraNCC || 0);
      return { ...r, soLuongKiemTra: kiem, soLuongDat: Math.max(0, kiem - loi) };
    }));
  };

  // Chọn phiếu đề nghị → nạp dòng kiểm từ API theo dõi
  const chonPhieuDeNghi = async (id) => {
    setPhieuDeNghi(id);
    if (!id) { setDanhSachKiemTra([emptyRow()]); setPhieuThamChieu(''); return; }
    const nguon = [...dsPhieuXuat, ...dsPhieuTraLai].find(p => p.id === Number(id));
    setPhieuThamChieu(nguon?.maPhieu || '');
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieudenghi/${id}/theo-doi`, { headers });
      const td = await res.json();
      if (!res.ok) { toast.error(td.message || 'Không tải được phiếu'); return; }

      if (loaiKiemDinh === 'XUAT_KHO') {
        // Validator QC chỉ nhận số nguyên → làm tròn lượng xuất (ĐVT đo lường như Met)
        setDanhSachKiemTra((td.theoHang || []).map(t => {
          const lo = Math.max(1, Math.round(t.daXuat));
          const kiem = hinhThucKiem === 'XAC_SUAT' ? Math.min(lo, Math.max(1, Math.ceil(lo * 0.1))) : lo;
          return { ...emptyRow(), hangHoa: t.hangHoaId, soLuongLo: lo, soLuongKiemTra: kiem, soLuongDat: kiem };
        }));
      } else {
        // Hàng trả lại: mặc định dồn hết vào "sửa lại" (không động kho) — QC tự phân loại từng phần.
        // Giữ nguyên số lẻ (0,65 m2…): máy chủ nhận số lẻ ở phiếu hàng trả lại; làm tròn lên 1 sẽ bị chặn "vượt số đang chờ xử lý"
        const rows = (td.theoHang || []).filter(t => t.choQC > 0).map(t => {
          const sl = r4(t.choQC);
          return { ...emptyRow(), hangHoa: t.hangHoaId, soLuongLo: sl, soLuongKiemTra: sl, soLuongDat: 0, soLuongSuaLai: sl, _max: sl };
        });
        if (!rows.length) toast('Phiếu trả lại này đã được QC xử lý hết');
        setDanhSachKiemTra(rows.length ? rows : [emptyRow()]);
      }
    } catch { toast.error('Lỗi kết nối server'); }
  };

  const addRow = () => setDanhSachKiemTra(prev => [...prev, emptyRow()]);

  const removeRow = (id) => setDanhSachKiemTra(prev => prev.filter(r => r.id !== id));

  const updateRow = (id, field, value) => {
    setDanhSachKiemTra(prev => prev.map(item => {
      if (item.id !== id) return item;
      const numFields = ['soLuongLo', 'soLuongKiemTra', 'soLuongDat', 'soLuongSuaLai', 'soLuongHuy', 'soLuongTraNCC'];
      let val = numFields.includes(field) ? Math.max(0, Number(value)) : value;
      if (field === 'soLuongKiemTra' && item._max !== undefined) val = Math.min(val, item._max);
      const next = { ...item, [field]: val };
      if (hinhThucKiem === 'TOAN_BO' && field === 'soLuongKiemTra') next.soLuongLo = val;

      // Ràng buộc: đạt + sửa lại + huỷ + trả NCC = số kiểm tra. Sửa ô lỗi nào thì ô "đạt" tự bù lại.
      if (['soLuongSuaLai', 'soLuongHuy', 'soLuongTraNCC', 'soLuongKiemTra'].includes(field)) {
        const loi = (next.soLuongSuaLai || 0) + (next.soLuongHuy || 0) + (next.soLuongTraNCC || 0);
        next.soLuongDat = Math.max(0, r4(next.soLuongKiemTra - loi));
      }
      if (field === 'soLuongDat') {
        // Phần còn lại dồn vào "sửa lại" (đường xử lý mặc định), giữ số huỷ / trả NCC nếu còn chỗ
        next.soLuongDat = Math.min(val, next.soLuongKiemTra);
        const conLai = Math.max(0, r4(next.soLuongKiemTra - next.soLuongDat));
        next.soLuongHuy = Math.min(next.soLuongHuy || 0, conLai);
        next.soLuongTraNCC = Math.min(next.soLuongTraNCC || 0, r4(conLai - next.soLuongHuy));
        next.soLuongSuaLai = r4(conLai - next.soLuongHuy - next.soLuongTraNCC);
      }
      next.soLuongLoi = r4((next.soLuongSuaLai || 0) + (next.soLuongHuy || 0) + (next.soLuongTraNCC || 0));
      return next;
    }));
  };

  // nhap = true → lưu nháp (Chờ kiểm tra): chưa cộng vào lệnh, chưa ghi kho, sửa / xoá được sau (US-QC-05)
  const guiPhieu = async (nhap) => {
    const chiGhiChu = !!dangSua?.daGhiKho;
    const validItems = danhSachKiemTra.filter(i => i.hangHoa);
    if (!validItems.length) { toast.error('Vui lòng chọn ít nhất 1 hàng hoá'); return; }
    if (['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh) && !phieuDeNghi) {
      toast.error(loaiKiemDinh === 'XUAT_KHO' ? 'Chọn phiếu xuất NVL được kiểm' : 'Chọn phiếu trả lại cần xử lý');
      return;
    }
    if (hinhThucKiem === 'XAC_SUAT' && validItems.some(i => i.soLuongLo < i.soLuongKiemTra)) {
      toast.error('Cỡ lô phải lớn hơn hoặc bằng số mẫu kiểm');
      return;
    }

    const sum = (f) => validItems.reduce((s, i) => s + (Number(i[f]) || 0), 0);
    const totalDat = sum('soLuongDat');
    const tongTraNCC = sum('soLuongTraNCC');
    const totalLoi = sum('soLuongSuaLai') + sum('soLuongHuy') + tongTraNCC;

    if (tongTraNCC > 0 && !nhaCungCap) { toast.error('Có hàng trả nhà cung cấp — chọn nhà cung cấp'); return; }

    // Xác định kết quả chính xác
    let ketQua;
    if (nhap)                 ketQua = 'CHO_KIEM_TRA';
    else if (totalLoi === 0)  ketQua = 'DAT';
    else if (totalDat === 0)  ketQua = 'KHONG_DAT';
    else                      ketQua = 'DUYET_MOT_PHAN';

    if (loaiKiemDinh === 'HANG_TRA_LAI' && !nhap && !chiGhiChu) {
      const ok = window.confirm(
        'Lưu phiếu sẽ GHI KHO NGAY và không sửa được nữa:\n\n' +
        `• Đạt → về tồn thường: ${fmt(totalDat)}\n` +
        `• Trả nhà cung cấp: ${fmt(tongTraNCC)}\n` +
        `• Huỷ: ${fmt(sum('soLuongHuy'))}\n` +
        `• Sửa lại (vẫn nằm cách ly, kiểm lại sau): ${fmt(sum('soLuongSuaLai'))}\n\nTiếp tục?`
      );
      if (!ok) return;
    }

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE_URL}/api/qaqc${dangSua ? `/${dangSua.id}` : ''}`, {
        method: dangSua ? 'PUT' : 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(chiGhiChu ? thanGiuNguyen(dangSua, ghiChu) : {
        loaiKiemDinh,
        hinhThucKiem,
        phieuThamChieu,
        ghiChu,
        ketQua,
        // Tên trường theo đặc tả F4.4 (…Id); select trả chuỗi → đổi sang số
        lenhSanXuatId: loaiKiemDinh === 'DAU_RA' && lenhSanXuat ? Number(lenhSanXuat) : null,
        phieuDeNghiId: ['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh) && phieuDeNghi ? Number(phieuDeNghi) : null,
        nhaCungCapId: loaiKiemDinh === 'HANG_TRA_LAI' && nhaCungCap ? Number(nhaCungCap) : null,
        danhSachKiemTra: validItems.map(({ id, _max, hangHoa, ...r }) => ({
          ...r,
          hangHoaId: Number(hangHoa),
          ...Object.fromEntries(['soLuongLo', 'soLuongKiemTra', 'soLuongDat', 'soLuongSuaLai', 'soLuongHuy', 'soLuongTraNCC']
            .map(k => [k, Number(r[k]) || 0])),
        })),
      }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(nhap ? `Đã lưu nháp ${data.maKiemTra}`
          : loaiKiemDinh === 'HANG_TRA_LAI' && !chiGhiChu && data.phieuKhoSinhRa?.length
            ? `Đã lưu phiếu và sinh ${data.phieuKhoSinhRa.length} phiếu kho`
            : dangSua ? `Đã cập nhật phiếu ${data.maKiemTra}` : 'Đã lưu phiếu kiểm định');
        setShowCreate(false);
        resetCreateForm();
        fetchList(1);
      } else {
        toast.error(data.message || 'Lỗi khi tạo phiếu');
      }
    } catch {
      toast.error('Lỗi kết nối server');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => { e.preventDefault(); guiPhieu(false); };

  const laTraLai = loaiKiemDinh === 'HANG_TRA_LAI';
  const chiGhiChu = !!dangSua?.daGhiKho;
  const xacSuat = hinhThucKiem === 'XAC_SUAT';
  // Hàng trả lại gõ được số lẻ (m, m2, kg); loại khác đếm số nguyên — bước 1 mặc định làm trình duyệt chặn 0,65
  const buocSo = laTraLai ? 'any' : 1;
  const khoaHangHoa = ['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh) && !!phieuDeNghi;
  // Đã chọn lệnh → chỉ cho chọn sản phẩm của lệnh đó (máy chủ cũng từ chối mặt hàng không thuộc lệnh)
  const lenhDangChon = loaiKiemDinh === 'DAU_RA' && lenhSanXuat ? lenhSXList.find(l => l.id === Number(lenhSanXuat)) : null;
  const hangHoaChon = lenhDangChon
    ? hangHoaList.filter(hh => lenhDangChon.danhSachSanPham.some(d => d.sanPhamId === hh.id))
    : hangHoaList;
  const coTraNCC = danhSachKiemTra.some(r => r.soLuongTraNCC > 0);
  // Ẩn phiếu trả lại đã QC xử lý hết (chờ QC = 0); phiếu đang gắn với phiếu QC đang sửa thì luôn giữ
  const dsTraLaiHienThi = dsPhieuTraLai.filter(p => choQCTheoPhieu[p.id] !== 0 || String(p.id) === String(phieuDeNghi));
  const lblStyle = { fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem', whiteSpace: 'nowrap' };
  const cotDong = ['2fr', ...(xacSuat ? ['0.8fr'] : []), '0.8fr', '0.8fr', '0.8fr', '0.8fr', ...(laTraLai ? ['0.8fr'] : []), '1.2fr', 'auto'].join(' ');

  const createModal = showCreate && (
    <Overlay>
      <div style={{ width: '980px', maxWidth: '95vw', maxHeight: '92vh', overflowY: 'auto', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '2rem' }} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>
            {dangSua ? `Sửa phiếu ${dangSua.maKiemTra}${dangSua.ketQua === 'CHO_KIEM_TRA' ? ' (nháp)' : ''}` : 'Lập Phiếu Kiểm Định Mới'}
          </h3>
          <button type="button" onClick={() => { setShowCreate(false); resetCreateForm(); }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          {chiGhiChu && (
            <div style={{ marginBottom: '1rem', padding: '0.65rem 0.9rem', borderRadius: '8px', fontSize: '0.82rem', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#d97706' }}>
              Phiếu đã ghi kho (đã sinh phiếu nhập / xuất) — chỉ sửa được ghi chú. Sai số lượng thì lập phiếu kho điều chỉnh.
            </div>
          )}
          {/* Phiếu đã ghi kho: khoá mọi ô số liệu, chỉ để ngỏ ghi chú chung */}
          <fieldset disabled={chiGhiChu} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Loại Kiểm Định</label>
              <select className="form-input" value={loaiKiemDinh} onChange={e => doiLoaiKiemDinh(e.target.value)}>
                {Object.entries(LOAI_KD).map(([k, v]) => <option key={k} value={k}>{v.full}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Hình thức kiểm</label>
              <select className="form-input" value={hinhThucKiem} onChange={e => doiHinhThuc(e.target.value)} disabled={laTraLai}>
                <option value="TOAN_BO">Kiểm toàn bộ (100%)</option>
                <option value="XAC_SUAT">Kiểm xác suất (lấy mẫu)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Mã tham chiếu</label>
              <input type="text" className="form-input" placeholder="VD: PN-0001, LS-0002..." value={phieuThamChieu} onChange={e => setPhieuThamChieu(e.target.value)} />
            </div>

            {loaiKiemDinh === 'DAU_RA' && (
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Lệnh sản xuất cần nghiệm thu
                </label>
                <select className="form-input" value={lenhSanXuat} onChange={e => setLenhSanXuat(e.target.value)}>
                  <option value="">-- Không gắn với lệnh nào --</option>
                  {lenhSXList.map(l => (
                    <option key={l.id} value={l.id}>
                      [{l.maLenh}] {l.toSanXuat?.tenTo} — {l.trangThai === 'CHO_QC' ? 'chờ QC' : 'đang thực hiện'}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                  Gắn lệnh vào đây thì kết quả kiểm sẽ quyết định lệnh có được đóng hay không.
                  Lệnh chỉ HOÀN THÀNH khi mọi sản phẩm đã có kết luận (đạt hoặc huỷ).
                </div>
              </div>
            )}

            {loaiKiemDinh === 'XUAT_KHO' && (
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Phiếu xuất NVL được kiểm *</label>
                <select className="form-input" value={phieuDeNghi} onChange={e => chonPhieuDeNghi(e.target.value)}>
                  <option value="">-- Chọn phiếu xuất đã duyệt --</option>
                  {dsPhieuXuat.map(p => (
                    <option key={p.id} value={p.id}>{p.maPhieu} — {p.toSanXuat?.tenTo || 'không rõ bộ phận'} — {p.trangThai === 'HOAN_THANH' ? 'đã xuất' : 'đã duyệt'}</option>
                  ))}
                </select>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                  Phiếu này chỉ ghi nhận kết quả, không động vào kho. Nếu kiểm xác suất mà sản xuất vẫn phát hiện lỗi,
                  phiếu trả lại sẽ hiện cảnh báo "lỗi lọt qua kiểm xác suất" ở phần truy vết.
                </div>
              </div>
            )}

            {laTraLai && (
              <>
                <div style={{ gridColumn: '1 / 3' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Phiếu trả lại cần xử lý *</label>
                  <select className="form-input" value={phieuDeNghi} onChange={e => chonPhieuDeNghi(e.target.value)}>
                    <option value="">{dsTraLaiHienThi.length ? '-- Chọn phiếu trả lại (PDTL) --' : '-- Không có phiếu trả lại nào đang chờ QC --'}</option>
                    {dsTraLaiHienThi.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.maPhieu}{choQCTheoPhieu[p.id] > 0 ? ` (chờ QC ${fmt(choQCTheoPhieu[p.id])})` : ''} — từ {p.phieuXuatGoc?.maPhieu || '?'} — {p.lyDo || ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: coTraNCC ? '#a855f7' : 'var(--text-secondary)', marginBottom: '0.4rem' }}>Nhà cung cấp {coTraNCC ? '*' : '(khi trả NCC)'}</label>
                  <select className="form-input" value={nhaCungCap} onChange={e => setNhaCungCap(e.target.value)}>
                    <option value="">-- Chọn NCC --</option>
                    {dsNCC.map(n => <option key={n.id} value={n.id}>[{n.maDoiTac}] {n.tenDoiTac}</option>)}
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1', fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.6, padding: '0.6rem 0.8rem', borderRadius: '8px', background: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.25)' }}>
                  Mỗi dòng phải chia hết số xử lý vào 4 hướng. Lưu là <strong style={{ color: '#c2410c' }}>ghi kho ngay</strong>:
                  <span style={{ color: '#059669' }}> Đạt</span> → chuyển về tồn thường ·
                  <span style={{ color: '#d97706' }}> Sửa lại</span> → vẫn nằm cách ly, sửa xong lập phiếu kiểm lại ·
                  <span style={{ color: '#a855f7' }}> Trả NCC</span> → xuất trả nhà cung cấp ·
                  <span style={{ color: '#ef4444' }}> Huỷ</span> → xuất huỷ.
                </div>
              </>
            )}
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px solid var(--glass-border)' }}>Chi tiết hàng hoá kiểm tra</h4>
            {danhSachKiemTra.map((item) => (
              <div key={item.id} style={{ display: 'grid', gridTemplateColumns: cotDong, gap: '0.5rem', alignItems: 'flex-end', marginBottom: '0.75rem', padding: '0.75rem', background: '#fff', borderRadius: '8px' }}>
                <div>
                  <label style={lblStyle}>Hàng Hoá</label>
                  <select className="form-input" value={item.hangHoa} onChange={e => updateRow(item.id, 'hangHoa', e.target.value)} required disabled={khoaHangHoa}>
                    <option value="">-- Chọn hàng hoá --</option>
                    {hangHoaChon.map(hh => (
                      <option key={hh.id} value={hh.id}>[{hh.maHangHoa}] {hh.tenHangHoa}</option>
                    ))}
                  </select>
                </div>
                {xacSuat && (
                  <div>
                    <label style={lblStyle} title="Tổng số lượng của lô hàng">Cỡ lô</label>
                    <input type="number" step={buocSo} className="form-input" min="1" value={item.soLuongLo} onChange={e => updateRow(item.id, 'soLuongLo', e.target.value)} />
                  </div>
                )}
                <div>
                  <label style={lblStyle}>{xacSuat ? 'SL Mẫu' : laTraLai ? 'SL Xử lý' : 'SL Kiểm'}</label>
                  <input type="number" step={buocSo} className="form-input" min={laTraLai ? 0 : 1} max={item._max} value={item.soLuongKiemTra} onChange={e => updateRow(item.id, 'soLuongKiemTra', e.target.value)} />
                  {item._max !== undefined && <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>chờ xử lý {fmt(item._max)}</div>}
                </div>
                <div>
                  <label style={{ ...lblStyle, color: '#059669' }} title={laTraLai ? 'Không lỗi — chuyển về tồn thường' : ''}>SL Đạt</label>
                  <input type="number" step={buocSo} className="form-input" min="0" max={item.soLuongKiemTra} value={item.soLuongDat} onChange={e => updateRow(item.id, 'soLuongDat', e.target.value)} />
                </div>
                <div>
                  <label style={{ ...lblStyle, color: '#d97706' }} title={laTraLai ? 'Vẫn nằm cách ly — sửa xong lập phiếu kiểm lại' : 'Lỗi nhưng sửa được — trả về tổ SX làm lại, sau đó kiểm lần nữa'}>SL Sửa Lại</label>
                  <input type="number" step={buocSo} className="form-input" min="0" max={item.soLuongKiemTra} value={item.soLuongSuaLai} onChange={e => updateRow(item.id, 'soLuongSuaLai', e.target.value)} />
                </div>
                <div>
                  <label style={{ ...lblStyle, color: '#ef4444' }} title="Lỗi bỏ hẳn, không làm lại">SL Huỷ</label>
                  <input type="number" step={buocSo} className="form-input" min="0" max={item.soLuongKiemTra} value={item.soLuongHuy} onChange={e => updateRow(item.id, 'soLuongHuy', e.target.value)} />
                </div>
                {laTraLai && (
                  <div>
                    <label style={{ ...lblStyle, color: '#a855f7' }} title="Lỗi do nhà cung cấp — xuất trả NCC">SL Trả NCC</label>
                    <input type="number" step={buocSo} className="form-input" min="0" max={item.soLuongKiemTra} value={item.soLuongTraNCC} onChange={e => updateRow(item.id, 'soLuongTraNCC', e.target.value)} />
                  </div>
                )}
                <div>
                  <label style={lblStyle}>Loại lỗi</label>
                  <input type="text" className="form-input" placeholder="Mô tả lỗi..." value={item.loaiLoi} onChange={e => updateRow(item.id, 'loaiLoi', e.target.value)} />
                </div>
                <div>
                  <button type="button" onClick={() => removeRow(item.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem', marginTop: '18px' }}>
                    <XCircle size={18} />
                  </button>
                </div>
              </div>
            ))}
            {!khoaHangHoa && (
              <button type="button" className="btn btn-secondary" onClick={addRow} style={{ fontSize: '0.85rem' }}>+ Thêm dòng</button>
            )}
          </div>
          </fieldset>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Ghi chú chung</label>
            <textarea className="form-input" rows="3" value={ghiChu} onChange={e => setGhiChu(e.target.value)} placeholder="Ghi chú thêm nếu có..." />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid var(--glass-border)', paddingTop: '1.25rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => { setShowCreate(false); resetCreateForm(); }}>Hủy</button>
            {!chiGhiChu && (
              <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => guiPhieu(true)}
                title="Lưu tạm, chưa kết luận: chưa cộng vào lệnh, chưa ghi kho — sửa / xoá được sau">
                Lưu nháp
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Save size={16} /> {submitting ? 'Đang lưu...' : chiGhiChu ? 'Lưu ghi chú' : laTraLai ? 'Lưu & Ghi Kho' : 'Lưu Phiếu'}
            </button>
          </div>
        </form>
      </div>
    </Overlay>
  );

  const detailModal = selectedDetail && (() => {
    const d = selectedDetail;
    const dXacSuat = d.hinhThucKiem === 'XAC_SUAT';
    const dTraLai = d.loaiKiemDinh === 'HANG_TRA_LAI';
    const cot = ['Mã Hàng', 'Tên Hàng Hóa', 'ĐVT', ...(dXacSuat ? ['Cỡ lô'] : []), dXacSuat ? 'SL Mẫu' : 'SL Kiểm',
      'Đạt', 'Sửa lại', 'Huỷ', ...(dTraLai ? ['Trả NCC'] : []), '% Đạt', 'Loại Lỗi'];
    const canhPhai = (h) => !['Mã Hàng', 'Tên Hàng Hóa', 'ĐVT', 'Loại Lỗi'].includes(h);
    const td = { padding: '0.75rem 1rem', textAlign: 'right' };

    return (
    <Overlay>
      <div style={{ width: '960px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '2rem' }} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>Chi tiết phiếu kiểm định</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--accent-primary)' }}>{d.maKiemTra}</span>
          </div>
          <button type="button" onClick={() => setSelectedDetail(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
        </div>

        {/* Info header */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', background: '#fff', borderRadius: '10px' }}>
          {[
            ['Loại kiểm định', LOAI_KD[d.loaiKiemDinh]?.full || d.loaiKiemDinh],
            ['Hình thức', dXacSuat ? 'Kiểm xác suất' : 'Kiểm toàn bộ'],
            ['Tham chiếu', d.phieuDeNghi?.maPhieu || d.lenhSanXuat?.maLenh || d.phieuThamChieu || '—'],
            ...(d.nhaCungCap ? [['Nhà cung cấp', d.nhaCungCap.tenDoiTac]] : []),
            ['Người kiểm', d.nguoiKiem?.hoTen || '—'],
            ['Ngày lập', new Date(d.createdAt).toLocaleDateString('vi-VN')],
          ].map(([label, value]) => (
            <div key={label}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>{label}</div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{value}</div>
            </div>
          ))}
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>Kết quả</div>
            <StatusBadge status={d.ketQua} />
          </div>
        </div>

        {dTraLai && (d.phieuKhoSinhRa || []).length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '1rem', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Phiếu kho đã sinh:</span>
            {d.phieuKhoSinhRa.map(k => (
              <span key={k.id} style={{ padding: '0.2rem 0.55rem', borderRadius: '6px', background: 'rgba(16,185,129,0.12)', color: '#059669', fontWeight: 600, fontSize: '0.78rem' }}>
                {k.maPhieu} · {LOAI_PHIEU_KHO[k.loaiPhieu] || k.loaiPhieu}
              </span>
            ))}
          </div>
        )}

        {/* Chi tiết bảng */}
        <div className="glass-panel" style={{ borderRadius: '10px', overflow: 'auto', marginBottom: '1rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(15,23,42,0.03)', borderBottom: '1px solid var(--glass-border)' }}>
                {cot.map(h => (
                  <th key={h} style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', textAlign: canhPhai(h) ? 'right' : 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(d.danhSachKiemTra || []).map((item, idx) => {
                const pct = item.soLuongKiemTra > 0 ? ((item.soLuongDat / item.soLuongKiemTra) * 100).toFixed(0) : 0;
                const so = (n, color) => <td style={{ ...td, color: n > 0 ? color : 'var(--text-secondary)', fontWeight: n > 0 ? 600 : 400 }}>{n > 0 ? fmt(n) : '—'}</td>;
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(15,23,42,0.04)' }} className="table-row-hover">
                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 600 }}>{item.hangHoa?.maHangHoa || '—'}</td>
                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem' }}>{item.hangHoa?.tenHangHoa || '—'}</td>
                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.hangHoa?.donViTinh || '—'}</td>
                    {dXacSuat && <td style={td}>{fmt(item.soLuongLo)}</td>}
                    <td style={td}>{fmt(item.soLuongKiemTra)}</td>
                    {so(item.soLuongDat, '#10b981')}
                    {so(item.soLuongSuaLai, '#f59e0b')}
                    {so(item.soLuongHuy, '#ef4444')}
                    {dTraLai && so(item.soLuongTraNCC, '#a855f7')}
                    <td style={{ ...td, color: Number(pct) >= 80 ? '#059669' : Number(pct) >= 50 ? '#d97706' : '#ef4444', fontWeight: 600 }}>{pct}%</td>
                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.loaiLoi || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {d.ghiChu && (
          <div style={{ padding: '1rem', background: 'rgba(0,0,0,0.15)', borderRadius: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>Ghi chú: </strong>{d.ghiChu}
          </div>
        )}
      </div>
    </Overlay>
    );
  })();

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold' }}>Kiểm Tra Chất Lượng (QA/QC)</h2>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={18} /> Lập Phiếu Mới
        </button>
      </div>

      {/* Filter bar */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '0 1 180px' }}>
          <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>Loại kiểm định</label>
          <select value={filterLoai} onChange={e => setFilterLoai(e.target.value)} style={{ width: '100%', padding: '0.55rem 0.75rem', background: '#fff', border: '1px solid var(--glass-border)', borderRadius: '6px', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
            <option value="">Tất cả</option>
            {Object.entries(LOAI_KD).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div style={{ flex: '0 1 160px' }}>
          <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>Kết quả</label>
          <select value={filterKetQua} onChange={e => setFilterKetQua(e.target.value)} style={{ width: '100%', padding: '0.55rem 0.75rem', background: '#fff', border: '1px solid var(--glass-border)', borderRadius: '6px', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
            <option value="">Tất cả</option>
            <option value="DAT">Đạt</option>
            <option value="KHONG_DAT">Không đạt</option>
            <option value="DUYET_MOT_PHAN">Duyệt một phần</option>
            <option value="CHO_KIEM_TRA">Chờ kiểm tra</option>
          </select>
        </div>
        <div style={{ flex: '0 1 148px' }}>
          <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>Từ ngày</label>
          <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} className="form-input" style={{ width: '100%', fontSize: '0.85rem' }} />
        </div>
        <div style={{ flex: '0 1 148px' }}>
          <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>Đến ngày</label>
          <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} className="form-input" style={{ width: '100%', fontSize: '0.85rem' }} />
        </div>
        <button className="btn btn-primary" onClick={handleFilter} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.6rem 1.2rem' }}>
          <Filter size={15} /> Lọc
        </button>
        <button type="button" onClick={() => fetchList(page)} style={{ background: 'none', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)', padding: '0.6rem 0.75rem', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Tải lại">
          <RefreshCw size={15} />
        </button>
        <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-secondary)', alignSelf: 'center' }}>
          {total} phiếu
        </span>
      </div>

      {/* Table */}
      <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Mã Phiếu</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Loại KĐ</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Tham chiếu</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'center' }}>Số SP</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Người kiểm</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Ngày lập</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'center' }}>Kết quả</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'center' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải dữ liệu...</td></tr>
              ) : qaqcList.length === 0 ? (
                <tr><td colSpan="8" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không có phiếu kiểm định nào.</td></tr>
              ) : (
                qaqcList.map(item => (
                  <tr key={item.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="table-row-hover">
                    <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: 'var(--accent-primary)', fontSize: '0.88rem' }}>{item.maKiemTra}</td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>
                      <LoaiBadge loai={item.loaiKiemDinh} />
                      {item.hinhThucKiem === 'XAC_SUAT' && <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>xác suất</div>}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{item.phieuDeNghi?.maPhieu || item.lenhSanXuat?.maLenh || item.phieuThamChieu || '—'}</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center', fontWeight: 600 }}>{item.danhSachKiemTra?.length || 0}</td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>{item.nguoiKiem?.hoTen || '—'}</td>
                    <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}><StatusBadge status={item.ketQua} /></td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <button type="button" onClick={() => setSelectedDetail(item)} style={{ background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)', color: 'var(--accent-primary)', padding: '0.35rem 0.65rem', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}>
                        <Eye size={14} /> Xem
                      </button>
                      {suaDuoc(item) && (
                        <button type="button" onClick={() => openEdit(item)} title={item.daGhiKho ? 'Phiếu đã ghi kho — chỉ sửa ghi chú' : 'Sửa phiếu'}
                          style={{ marginLeft: '0.35rem', background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.3)', color: '#0284c7', padding: '0.35rem 0.55rem', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}>
                          <Pencil size={13} /> Sửa
                        </button>
                      )}
                      {item.ketQua === 'CHO_KIEM_TRA' && (
                        <button type="button" onClick={() => handleXoa(item)} title="Xoá phiếu nháp"
                          style={{ marginLeft: '0.35rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', padding: '0.35rem 0.5rem', borderRadius: '6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', padding: '1rem', borderTop: '1px solid var(--glass-border)' }}>
            <button onClick={() => fetchList(page - 1)} disabled={page <= 1}
              style={{ background: 'none', border: '1px solid var(--glass-border)', color: page <= 1 ? 'var(--text-secondary)' : 'white', padding: '0.4rem 0.75rem', borderRadius: '6px', cursor: page <= 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <ChevronLeft size={16} /> Trước
            </button>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Trang <strong style={{ color: 'var(--text-primary)' }}>{page}</strong> / {totalPages}
            </span>
            <button onClick={() => fetchList(page + 1)} disabled={page >= totalPages}
              style={{ background: 'none', border: '1px solid var(--glass-border)', color: page >= totalPages ? 'var(--text-secondary)' : 'white', padding: '0.4rem 0.75rem', borderRadius: '6px', cursor: page >= totalPages ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              Tiếp <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {createModal}
      {detailModal}

      <style>{`
        .table-row-hover:hover { background: rgba(15,23,42,0.03); }
        select option { background: #fff; }
      `}</style>
    </div>
  );
};

export default QAQCPage;
