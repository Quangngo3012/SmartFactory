import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Archive, PlusCircle, ArrowDownToLine, ArrowUpFromLine, RefreshCw,
  Eye, Printer, X, Search, ArrowLeft, Truck, UserCheck,
  ChevronLeft, ChevronRight, Calendar, Filter, FileText, ChevronDown, Copy, XCircle,
} from 'lucide-react';
import { API_BASE_URL } from '../services/api';

const PAGE_SIZE = 20;
// Loại phiếu người dùng lập tay (F5.1) — chỉ những phiếu này mới huỷ được bằng phiếu đảo (US-AD-06)
const LOAI_LAP_TAY = ['NHAP_MUA', 'NHAP_SAN_XUAT', 'NHAP_KHAC', 'XUAT_SAN_XUAT', 'XUAT_BAN', 'XUAT_KHAC'];

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');

// Combobox chọn hàng hoá có TÌM KIẾM (gõ mã hoặc tên) — thay <select> 830 dòng khó tìm
const HangHoaSelect = ({ value, options, onChange, placeholder = '-- Chọn Hàng Hoá --' }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrapRef = useRef(null);
  const selected = options.find(o => o.id === value);

  useEffect(() => {
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const norm = (s) => (s || '').toString().toLowerCase();
  const nq = norm(q).trim();
  const filtered = (nq
    ? options.filter(o => norm(o.maHangHoa).includes(nq) || norm(o.tenHangHoa).includes(nq))
    : options
  ).slice(0, 60);

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <button type="button" className="form-input" onClick={() => { setOpen(o => !o); setQ(''); }}
        style={{ width: '100%', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: selected ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
          {selected ? `[${selected.maHangHoa}] ${selected.tenHangHoa}` : placeholder}
        </span>
        <ChevronDown size={15} style={{ flex: 'none', opacity: 0.6 }} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 50, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.45)', overflow: 'hidden' }}>
          <div style={{ padding: '0.5rem' }}>
            <input autoFocus className="form-input" placeholder="Gõ mã hoặc tên để tìm..." value={q} onChange={e => setQ(e.target.value)} style={{ width: '100%' }} />
          </div>
          <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Không tìm thấy mã/tên phù hợp</div>
            ) : filtered.map(o => (
              <button type="button" key={o.id} onClick={() => { onChange(o.id); setOpen(false); }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.5rem 0.75rem', background: o.id === value ? 'rgba(59,130,246,0.15)' : 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.85rem' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                onMouseLeave={e => e.currentTarget.style.background = (o.id === value ? 'rgba(59,130,246,0.15)' : 'transparent')}>
                <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>[{o.maHangHoa}]</span> {o.tenHangHoa}
              </button>
            ))}
            {!nq && options.length > 60 && (
              <div style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', fontSize: '0.75rem', borderTop: '1px solid var(--glass-border)' }}>… gõ để tìm trong {options.length} mã</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Nhận diện phiếu tham chiếu có nguồn gốc từ PhieuDeNghi (PDNX/PDDC/PDXB/PDNN-xxxx)
const PDN_PREFIX_RE = /^(PDNX|PDDC|PDXB|PDNN)-\d+/i;
const isPhieuDeNghiRef = (s) => typeof s === 'string' && PDN_PREFIX_RE.test(s.trim());

const WarehousePage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab]     = useState('LIST');
  const [filterType, setFilterType]   = useState('ALL');
  const [phieuList, setPhieuList]     = useState([]);
  const [phieuPage, setPhieuPage]     = useState(1);
  const [phieuTotalPages, setPhieuTotalPages] = useState(1);
  const [phieuTotal, setPhieuTotal]   = useState(0);
  const [hangHoaList, setHangHoaList] = useState([]);
  const [doiTacListGlobal, setDoiTacListGlobal]       = useState([]);
  const [toSanXuatListGlobal, setToSanXuatListGlobal] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [searchTerm, setSearchTerm]   = useState('');

  // Date filter for list
  const today    = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const [filterFrom, setFilterFrom] = useState(firstDay.toISOString().split('T')[0]);
  const [filterTo,   setFilterTo]   = useState(today.toISOString().split('T')[0]);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const hasCreatePermission = ['ADMIN', 'THU_KHO'].includes(userInfo?.vaiTro);

  // ── Form states ─────────────────────────────────────────────────────────────
  const [loaiPhieu, setLoaiPhieu]             = useState('NHAP_MUA');
  const [phieuThamChieu, setPhieuThamChieu]   = useState('');
  const [ghiChu, setGhiChu]                   = useState('');
  const [doiTac, setDoiTac]                   = useState('');
  const [danhSachHang, setDanhSachHang]       = useState([]);
  const [selectedPhieu, setSelectedPhieu]     = useState(null);
  const [toSanXuatIdPhieu, setToSanXuatIdPhieu] = useState(''); // S4 — id tổ
  const [ngayThucHien, setNgayThucHien]       = useState(today.toISOString().split('T')[0]);
  const [errorMsg, setErrorMsg]               = useState('');

  // ── Init ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    fetchPhieuList(1, filterType, searchTerm, filterFrom, filterTo);
    fetchHangHoaList();
    fetchCatalogs();
  }, []);

  useEffect(() => {
    fetchPhieuList(1, filterType, searchTerm, filterFrom, filterTo);
  }, [filterType]);

  // ── API ─────────────────────────────────────────────────────────────────────
  const fetchCatalogs = async () => {
    try {
      const hdrs = { 'Authorization': `Bearer ${userInfo?.token}` };
      const [resDoiTac, resTo] = await Promise.all([
        fetch(`${API_BASE_URL}/api/doitac`,    { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/tosanxuat`, { headers: hdrs }),
      ]);
      if (resDoiTac.ok) setDoiTacListGlobal((await resDoiTac.json()).filter(d => d.trangThai));
      if (resTo.ok)     setToSanXuatListGlobal((await resTo.json()).filter(t => t.trangThai));
    } catch { toast.error('Lỗi khi tải danh mục'); }
  };

  const fetchPhieuList = async (
    p   = phieuPage,
    ft  = filterType,
    kw  = searchTerm,
    fd  = filterFrom,
    td  = filterTo,
  ) => {
    try {
      const params = new URLSearchParams({ page: p, limit: PAGE_SIZE });
      if (ft !== 'ALL') params.append('loaiPhieu', ft);
      if (kw.trim())    params.append('keyword', kw.trim());
      if (fd)           params.append('fromDate', fd);
      if (td)           params.append('toDate', td);

      const res = await fetch(`${API_BASE_URL}/api/phieunhapxuat?${params}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setPhieuList(json.data ?? json);
        if (json.pages !== undefined) {
          setPhieuTotalPages(json.pages);
          setPhieuTotal(json.total);
          setPhieuPage(json.page);
        }
      }
    } catch { toast.error('Lỗi kết nối server'); }
  };

  const fetchHangHoaList = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/hanghoa`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` },
      });
      if (res.ok) setHangHoaList(await res.json());
    } catch { toast.error('Lỗi khi tải danh sách hàng hoá'); }
  };

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const tongTienPhieu = (phieu) =>
    (phieu.danhSachHang || []).reduce((s, i) => s + (i.soLuong || 0) * (i.donGia || 0), 0);

  const tongTienForm = () =>
    danhSachHang.reduce((s, r) => s + (r.soLuong || 0) * (r.donGia || 0), 0);

  const getHH = (id) => hangHoaList.find(h => h.id === id);
  // Dòng hàng có quy đổi đơn vị mua? (chỉ áp dụng khi nhập mua)
  const isConvRow = (row) => {
    const hh = getHH(row.hangHoa);
    return loaiPhieu === 'NHAP_MUA' && hh && hh.kieuQuyDoi && hh.kieuQuyDoi !== 'KHONG';
  };

  const addHangHoaRow = () =>
    setDanhSachHang(prev => [...prev, { id: Date.now(), hangHoa: '', soLuong: 1, donGia: 0 }]);

  const removeHangHoaRow = (id) =>
    setDanhSachHang(prev => prev.filter(r => r.id !== id));

  // Thêm một LÔ mới cùng mã hàng (giữ cấu hình quy đổi), trống lượng/giá/lô để nhập nhanh
  const addLotRow = (sourceRow) => {
    const hh = getHH(sourceRow.hangHoa);
    const conv = loaiPhieu === 'NHAP_MUA' && hh && hh.kieuQuyDoi && hh.kieuQuyDoi !== 'KHONG';
    const newRow = { id: Date.now() + Math.random(), hangHoa: sourceRow.hangHoa, soLuong: conv ? 0 : 1, donGia: 0 };
    if (conv) {
      newRow.soLuongMua = 1;
      newRow.donGiaMua = 0;
      newRow.donViMua = sourceRow.donViMua || hh.donViMua || '';
      newRow.soLuong = hh.kieuQuyDoi === 'CO_DINH' ? (Number(hh.heSoQuyDoi) || 0) : 0;
      newRow.quyCachLo = '';
    }
    setDanhSachHang(prev => {
      const idx = prev.findIndex(r => r.id === sourceRow.id);
      const copy = [...prev];
      copy.splice(idx < 0 ? prev.length : idx + 1, 0, newRow);
      return copy;
    });
  };

  const updateHangHoaRow = (id, field, value) =>
    setDanhSachHang(prev => prev.map(r => {
      if (r.id !== id) return r;
      const numeric = ['soLuong', 'donGia', 'soLuongMua', 'donGiaMua'].includes(field);
      const next = { ...r, [field]: numeric ? Number(value) : value };

      // Đổi hàng hoá → khởi tạo trường quy đổi theo cấu hình mặt hàng
      if (field === 'hangHoa') {
        const hh = getHH(value);
        const conv = loaiPhieu === 'NHAP_MUA' && hh && hh.kieuQuyDoi && hh.kieuQuyDoi !== 'KHONG';
        if (conv) {
          next.soLuongMua = 1;
          next.donGiaMua = 0;
          next.donViMua = hh.donViMua || '';
          next.soLuong = hh.kieuQuyDoi === 'CO_DINH' ? (Number(hh.heSoQuyDoi) || 0) : 0;
          next.donGia = 0;
        } else {
          delete next.soLuongMua; delete next.donGiaMua; delete next.donViMua;
        }
      }

      const hh = getHH(next.hangHoa);
      const conv = loaiPhieu === 'NHAP_MUA' && hh && hh.kieuQuyDoi && hh.kieuQuyDoi !== 'KHONG';
      if (conv) {
        // CO_DINH: đổi số lượng mua → gợi ý lại lượng cơ sở (vẫn cho sửa tay)
        if (field === 'soLuongMua' && hh.kieuQuyDoi === 'CO_DINH') {
          next.soLuong = (Number(next.soLuongMua) || 0) * (Number(hh.heSoQuyDoi) || 0);
        }
        // Đơn giá cơ sở = tổng tiền mua / lượng thực đo
        const sl = Number(next.soLuong) || 0;
        const tong = (Number(next.soLuongMua) || 0) * (Number(next.donGiaMua) || 0);
        next.donGia = sl > 0 ? Math.round((tong / sl) * 10000) / 10000 : 0;
      }
      return next;
    }));

  const handleOpenCreate = (mode) => {
    setActiveTab(mode);
    setLoaiPhieu(mode === 'CREATE_NHAP' ? 'NHAP_MUA' : 'XUAT_SAN_XUAT');
    setPhieuThamChieu('');
    setGhiChu('');
    setDoiTac('');
    setDanhSachHang([]);
    setToSanXuatIdPhieu('');
    setNgayThucHien(new Date().toISOString().split('T')[0]);
    setErrorMsg('');
    closeViewDetails();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const validItems = danhSachHang.filter(h => h.hangHoa && h.soLuong > 0);
    if (!validItems.length) { setErrorMsg('Vui lòng thêm ít nhất một hàng hoá hợp lệ (đã đo/nhập số lượng).'); return; }

    // Dòng có quy đổi: bắt buộc số lượng mua & đơn giá mua; biến thiên phải có lượng thực đo
    for (const h of danhSachHang.filter(x => x.hangHoa)) {
      if (isConvRow(h)) {
        const hh = getHH(h.hangHoa);
        if (!(Number(h.soLuongMua) > 0) || !(Number(h.donGiaMua) > 0)) {
          setErrorMsg(`[${hh.maHangHoa}] Nhập mua theo ${h.donViMua || 'đơn vị mua'}: cần Số lượng mua và Đơn giá mua (> 0).`);
          return;
        }
        if (!(Number(h.soLuong) > 0)) {
          setErrorMsg(`[${hh.maHangHoa}] Cần nhập Lượng thực đo theo ${hh.donViTinh} (đã cân/đo).`);
          return;
        }
      }
    }

    // Nhập mua bắt buộc có đơn giá cơ sở — thiếu giá thì không tính được giá vốn/giá thành
    if (loaiPhieu === 'NHAP_MUA' && validItems.some(h => !(Number(h.donGia) > 0))) {
      setErrorMsg('Phiếu nhập mua bắt buộc có Đơn Giá (> 0) cho mọi dòng hàng.');
      return;
    }

    // Chuẩn hoá payload — chỉ gửi trường quy đổi cho dòng thực sự có quy đổi
    const payloadItems = validItems.map(h => {
      const base = { hangHoaId: h.hangHoa, soLuong: Number(h.soLuong), donGia: Number(h.donGia) || 0 };
      if (isConvRow(h)) {
        base.soLuongMua = Number(h.soLuongMua);
        base.donGiaMua = Number(h.donGiaMua) || 0;
        base.donViMua = h.donViMua || getHH(h.hangHoa)?.donViMua || '';
        if (h.quyCachLo) base.quyCachLo = h.quyCachLo;
      }
      return base;
    });

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieunhapxuat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({
          loaiPhieu,
          phieuThamChieu,
          ghiChu,
          doiTac,
          ngayThucHien,
          toSanXuatId: loaiPhieu.includes('SAN_XUAT') && toSanXuatIdPhieu ? Number(toSanXuatIdPhieu) : null,
          danhSachHang: payloadItems,
        }),
      });

      if (res.ok) {
        toast.success(`Tạo phiếu ${loaiPhieu.includes('NHAP') ? 'Nhập' : 'Xuất'} thành công!`);
        setActiveTab('LIST');
        fetchPhieuList(1, filterType, searchTerm, filterFrom, filterTo);
      } else {
        const data = await res.json();
        setErrorMsg(data.message || 'Lỗi khi tạo phiếu');
      }
    } catch { setErrorMsg('Lỗi kết nối server'); }
    finally { setLoading(false); }
  };

  const openViewDetails  = (phieu) => setSelectedPhieu(phieu);
  const closeViewDetails = () => setSelectedPhieu(null);

  // US-AD-06 — huỷ phiếu lập sai bằng phiếu đảo: chỉ Quản trị, chỉ phiếu lập tay, chưa huỷ, không sinh từ phiếu đề nghị
  // (máy chủ kiểm lại đủ, kể cả điều kiện "chưa có phiếu xuất sau phiếu nhập")
  const huyDuoc = (p) => userInfo?.vaiTro === 'ADMIN' && LOAI_LAP_TAY.includes(p.loaiPhieu) && !p.phieuDao
    && !isPhieuDeNghiRef(p.phieuThamChieu || '');
  const handleHuyPhieu = async (p) => {
    const lyDo = window.prompt(`Huỷ phiếu ${p.maPhieu}?\nHệ thống sẽ lập một phiếu ${p.loaiPhieu.startsWith('NHAP') ? 'xuất' : 'nhập'} đảo ngược lại đúng số lượng và đơn giá — phiếu gốc vẫn giữ trên sổ.\n\nLý do huỷ:`);
    if (lyDo === null) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/phieunhapxuat/${p.id}/huy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ lyDo }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Đã huỷ ${p.maPhieu} bằng phiếu ${data.maPhieu}`);
        setSelectedPhieu(null);
        fetchPhieuList(phieuPage, filterType, searchTerm, filterFrom, filterTo);
      } else toast.error(data.message || 'Không huỷ được phiếu');
    } catch { toast.error('Lỗi kết nối server'); }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchPhieuList(1, filterType, searchTerm, filterFrom, filterTo);
  };

  const handlePhieuPageChange = (newPage) => {
    if (newPage < 1 || newPage > phieuTotalPages) return;
    fetchPhieuList(newPage, filterType, searchTerm, filterFrom, filterTo);
  };

  // ── Badge ────────────────────────────────────────────────────────────────────
  const getLoaiPhieuBadge = (loai) => {
    const s = { display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', gap: '4px', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600 };
    const green = { ...s, background: 'rgba(16,185,129,0.15)', color: '#10b981' };
    const red   = { ...s, background: 'rgba(239,68,68,0.15)',  color: '#ef4444' };
    const gray  = { ...s, background: 'rgba(148,163,184,0.15)',color: '#94a3b8' };
    switch (loai) {
      case 'NHAP_MUA':       return <span style={green}><ArrowDownToLine size={13}/> Nhập mua</span>;
      case 'NHAP_SAN_XUAT':  return <span style={green}><ArrowDownToLine size={13}/> Nhập từ SX</span>;
      case 'XUAT_SAN_XUAT':  return <span style={red}><ArrowUpFromLine size={13}/> Xuất cho SX</span>;
      case 'XUAT_BAN':       return <span style={red}><ArrowUpFromLine size={13}/> Xuất bán</span>;
      // S5: tách KHAC — bản gốc chọn 'Nhập khác' mà máy vẫn trừ kho
      case 'NHAP_KHAC':      return <span style={green}><ArrowDownToLine size={13}/> Nhập khác</span>;
      case 'XUAT_KHAC':      return <span style={red}><ArrowUpFromLine size={13}/> Xuất khác</span>;
      // Vòng hàng lỗi SX trả lại — hệ thống tự sinh
      case 'NHAP_TRA_LAI':       return <span style={{ ...s, background: 'rgba(249,115,22,0.15)', color: '#f97316' }}><ArrowDownToLine size={13}/> SX trả lại (cách ly)</span>;
      case 'GIAI_PHONG_CACH_LY': return <span style={green}><ArrowDownToLine size={13}/> QC đạt → tồn thường</span>;
      case 'XUAT_HUY':           return <span style={red}><ArrowUpFromLine size={13}/> Xuất huỷ</span>;
      case 'XUAT_TRA_NCC':       return <span style={{ ...s, background: 'rgba(168,85,247,0.15)', color: '#a855f7' }}><ArrowUpFromLine size={13}/> Trả NCC</span>;
      // v7 — phiếu đảo khi huỷ phiếu lập sai (hệ thống sinh)
      case 'XUAT_DAO':           return <span style={gray}><ArrowUpFromLine size={13}/> Xuất đảo (huỷ phiếu nhập)</span>;
      case 'NHAP_DAO':           return <span style={gray}><ArrowDownToLine size={13}/> Nhập đảo (huỷ phiếu xuất)</span>;
      default:               return <span style={gray}>{loai}</span>;
    }
  };

  const isCreateTab = activeTab.startsWith('CREATE');
  const isNhapMode  = activeTab === 'CREATE_NHAP';

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Archive size={24} color="var(--accent-primary)" /> Quản Lý Kho
        </h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className={`btn ${activeTab === 'LIST' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setActiveTab('LIST'); closeViewDetails(); }}>
            Tất cả phiếu
          </button>
          {hasCreatePermission && (
            <>
              <button className={`btn ${activeTab === 'CREATE_NHAP' ? 'btn-green' : 'btn-green-outline'}`} onClick={() => handleOpenCreate('CREATE_NHAP')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ArrowDownToLine size={18} /> Tạo Phiếu Nhập
              </button>
              <button className={`btn ${activeTab === 'CREATE_XUAT' ? 'btn-red' : 'btn-red-outline'}`} onClick={() => handleOpenCreate('CREATE_XUAT')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ArrowUpFromLine size={18} /> Tạo Phiếu Xuất
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── LIST TAB ─────────────────────────────────────────────────────────── */}
      {activeTab === 'LIST' && !selectedPhieu && (
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
          {/* Filter bar */}
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {[['ALL','Tất cả'], ['NHAP','Nhập Kho'], ['XUAT','Xuất Kho']].map(([val, label]) => (
                <button key={val} onClick={() => setFilterType(val)}
                  className={`btn ${filterType === val ? (val === 'NHAP' ? 'btn-green' : val === 'XUAT' ? 'btn-red' : 'btn-secondary') : 'btn-ghost'}`}
                  style={{ fontSize: '0.85rem' }}>
                  {label}
                </button>
              ))}
            </div>

            <div style={{ flex: '0 1 140px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem' }}>Từ ngày</label>
              <input type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} className="form-input" style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem' }} />
            </div>
            <div style={{ flex: '0 1 140px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem' }}>Đến ngày</label>
              <input type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} className="form-input" style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem' }} />
            </div>
            <button className="btn btn-secondary" onClick={() => fetchPhieuList(1, filterType, searchTerm, filterFrom, filterTo)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
              <Filter size={15} /> Lọc
            </button>

            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.4rem', marginLeft: 'auto' }}>
              <div style={{ position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input type="text" className="form-input" placeholder="Tìm mã, tham chiếu, đối tác..." style={{ paddingLeft: '2.2rem', width: '260px', fontSize: '0.85rem' }} value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-secondary" style={{ padding: '0.5rem 0.75rem' }}><Search size={15} /></button>
            </form>
          </div>

          {/* Table */}
          <div className="table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Mã Phiếu</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Loại Phiếu</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'center' }}>Số dòng</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Nguồn / Đích</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Tổng tiền</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Ngày</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Người lập</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {phieuList.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không có phiếu nào.</td></tr>
                ) : phieuList.map(phieu => {
                  const tt = tongTienPhieu(phieu);
                  return (
                    <tr key={phieu.id} style={{ borderBottom: '1px solid var(--glass-border)' }} className="row-hover">
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <button onClick={() => openViewDetails(phieu)} className="link-btn">{phieu.maPhieu}</button>
                      </td>
                      <td style={{ padding: '0.85rem 1rem' }}>{getLoaiPhieuBadge(phieu.loaiPhieu)}</td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'center', fontWeight: 600 }}>{phieu.danhSachHang?.length || 0}</td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ fontWeight: 500, fontSize: '0.88rem' }}>
                          {phieu.doiTac || phieu.toSanXuat?.tenTo || '—'}
                        </div>
                        {phieu.phieuThamChieu && (
                          isPhieuDeNghiRef(phieu.phieuThamChieu) ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); navigate(`/phieudenghi?ma=${encodeURIComponent(phieu.phieuThamChieu)}`); }}
                              title="Mở phiếu đề nghị gốc"
                              style={{
                                marginTop: '4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                background: 'rgba(59,130,246,0.15)',
                                color: '#3b82f6',
                                border: '1px solid rgba(59,130,246,0.3)',
                                cursor: 'pointer',
                              }}
                            >
                              <FileText size={11} /> Từ phiếu đề nghị: {phieu.phieuThamChieu}
                            </button>
                          ) : (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>TC: {phieu.phieuThamChieu}</div>
                          )
                        )}
                        {phieu.phieuDao && (
                          <div style={{ marginTop: '4px', display: 'inline-block', padding: '1px 7px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, color: '#ef4444', border: '1px solid rgba(239,68,68,0.35)' }}>
                            Đã huỷ → {phieu.phieuDao.maPhieu}
                          </div>
                        )}
                        {phieu.phieuGoc && (
                          <div style={{ marginTop: '4px', display: 'inline-block', padding: '1px 7px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, color: '#94a3b8', border: '1px solid rgba(148,163,184,0.35)' }}>
                            Đảo của {phieu.phieuGoc.maPhieu}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: tt > 0 ? 600 : 400, color: tt > 0 ? 'var(--text-primary)' : 'var(--text-secondary)', fontSize: '0.88rem' }}>
                        {tt > 0 ? `${fmt(tt)} ₫` : '—'}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        {new Date(phieu.ngayThucHien).toLocaleDateString('vi-VN')}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>{phieu.nguoiThucHien?.hoTen}</td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                        <button onClick={() => openViewDetails(phieu)} className="btn btn-secondary" style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}><Eye size={14} /> Xem</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {phieuTotalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                Hiển thị {phieuList.length} / {phieuTotal} phiếu
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button onClick={() => handlePhieuPageChange(phieuPage - 1)} disabled={phieuPage <= 1} className="btn btn-ghost" style={{ padding: '0.4rem 0.75rem', opacity: phieuPage <= 1 ? 0.4 : 1 }}><ChevronLeft size={16} /></button>
                <span style={{ fontSize: '0.85rem', minWidth: '80px', textAlign: 'center' }}>Trang {phieuPage} / {phieuTotalPages}</span>
                <button onClick={() => handlePhieuPageChange(phieuPage + 1)} disabled={phieuPage >= phieuTotalPages} className="btn btn-ghost" style={{ padding: '0.4rem 0.75rem', opacity: phieuPage >= phieuTotalPages ? 0.4 : 1 }}><ChevronRight size={16} /></button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── CREATE TAB ───────────────────────────────────────────────────────── */}
      {isCreateTab && (
        <div className="glass-panel animate-slide-up" style={{ padding: '2rem', borderRadius: '12px', maxWidth: '900px', margin: '0 auto', borderTop: `4px solid ${isNhapMode ? '#10b981' : '#ef4444'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: isNhapMode ? '#10b981' : '#ef4444' }}>
                {isNhapMode ? 'TẠO PHIẾU NHẬP KHO' : 'TẠO PHIẾU XUẤT KHO'}
              </h3>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Điền đầy đủ thông tin hàng hóa {isNhapMode ? 'vào' : 'ra'} kho.</p>
            </div>
            <button className="btn btn-ghost" onClick={() => setActiveTab('LIST')}><X size={20} /></button>
          </div>

          {errorMsg && (
            <div style={{ padding: '0.85rem 1rem', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* Row 1: Loại + Ngày */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label className="form-label">Chọn Loại {isNhapMode ? 'Nhập' : 'Xuất'}</label>
                <select className="form-input" value={loaiPhieu} onChange={e => setLoaiPhieu(e.target.value)}>
                  {isNhapMode ? (
                    <>
                      <option value="NHAP_MUA">Nhập Mua Vật Tư (Từ NCC)</option>
                      <option value="NHAP_SAN_XUAT">Nhập Từ Tổ Sản Xuất (BTP)</option>
                      <option value="NHAP_KHAC">Nhập Khác (kiểm kê thừa, tồn đầu kỳ…)</option>
                    </>
                  ) : (
                    <>
                      <option value="XUAT_SAN_XUAT">Xuất Cho Sản Xuất (Cấp vật tư)</option>
                      <option value="XUAT_BAN">Xuất Bán Hàng (Cho khách hàng)</option>
                      <option value="XUAT_KHAC">Xuất Khác (hao hụt, điều chuyển…)</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="form-label">Ngày Thực Hiện</label>
                <div style={{ position: 'relative' }}>
                  <Calendar size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
                  <input type="date" className="form-input" style={{ paddingLeft: '2.25rem' }} value={ngayThucHien} onChange={e => setNgayThucHien(e.target.value)} required />
                </div>
              </div>
            </div>

            {/* Row 2: Đối tác + Mã tham chiếu */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label className="form-label">{isNhapMode ? 'Nhập Từ (Nguồn vật tư)' : 'Xuất Cho (Đơn vị nhận)'}</label>
                <div style={{ position: 'relative' }}>
                  {isNhapMode ? <Truck size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#10b981' }} /> : <UserCheck size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#ef4444' }} />}
                  <select className="form-input" style={{ paddingLeft: '2.25rem' }} value={doiTac} onChange={e => setDoiTac(e.target.value)} required>
                    <option value="">-- Chọn Đơn Vị --</option>
                    {isNhapMode ? (
                      <>
                        <optgroup label="Từ Nhà Cung Cấp">
                          {doiTacListGlobal.filter(d => d.loaiDoiTac === 'NCC').map(d => <option key={d.maDoiTac} value={d.tenDoiTac}>{d.tenDoiTac}</option>)}
                        </optgroup>
                        <optgroup label="Nội Bộ">
                          {toSanXuatListGlobal.map(t => <option key={t.maTo} value={t.tenTo}>{t.tenTo}</option>)}
                        </optgroup>
                      </>
                    ) : (
                      <>
                        <optgroup label="Đại Lý / Khách Hàng">
                          {doiTacListGlobal.filter(d => d.loaiDoiTac !== 'NCC').map(d => <option key={d.maDoiTac} value={d.tenDoiTac}>{d.tenDoiTac}</option>)}
                        </optgroup>
                        <optgroup label="Nội Bộ">
                          {toSanXuatListGlobal.map(t => <option key={t.maTo} value={t.tenTo}>{t.tenTo}</option>)}
                        </optgroup>
                      </>
                    )}
                    <option value="Khác">-- Đơn vị khác (ghi trong Ghi Chú) --</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="form-label">Mã Tham Chiếu / Số Chứng Từ</label>
                <input type="text" className="form-input" placeholder="Mã đơn, mã kế hoạch..." value={phieuThamChieu} onChange={e => setPhieuThamChieu(e.target.value)} />
              </div>
            </div>

            {/* Tổ SX */}
            {loaiPhieu.includes('SAN_XUAT') && (
              <div style={{ marginBottom: '1rem' }}>
                <label className="form-label">Tổ Sản Xuất Liên Quan</label>
                <select className="form-input" style={{ maxWidth: '340px' }} value={toSanXuatIdPhieu} onChange={e => setToSanXuatIdPhieu(e.target.value)}>
                  <option value="">-- Chọn Tổ SX --</option>
                  {toSanXuatListGlobal.map(t => <option key={t.id} value={t.id}>{t.tenTo}</option>)}
                </select>
              </div>
            )}

            {/* Danh sách hàng hoá */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <label className="form-label" style={{ margin: 0 }}>Danh sách Hàng hóa cần {isNhapMode ? 'Nhập' : 'Xuất'}</label>
                <button type="button" className="btn btn-secondary" onClick={addHangHoaRow} style={{ fontSize: '0.85rem' }}><PlusCircle size={15} /> Thêm dòng</button>
              </div>

              {/* Column headers */}
              {danhSachHang.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: '3fr 100px 130px 120px 60px', gap: '0.5rem', marginBottom: '0.4rem', padding: '0 0.25rem' }}>
                  {['Hàng Hoá', 'Số Lượng', loaiPhieu === 'NHAP_MUA' ? 'Đơn Giá (₫) *' : 'Đơn Giá (₫)', 'Thành Tiền', ''].map((h, i) => (
                    <div key={i} style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textAlign: i >= 1 && i <= 3 ? 'right' : 'left' }}>{h}</div>
                  ))}
                </div>
              )}

              {danhSachHang.map(row => {
                const thanhTien = (row.soLuong || 0) * (row.donGia || 0);
                const hh = getHH(row.hangHoa);
                const conv = isConvRow(row);

                // ── Dòng hàng CÓ quy đổi đơn vị mua (chỉ khi nhập mua) ──
                if (conv) {
                  const dvMua = row.donViMua || hh.donViMua || 'đơn vị mua';
                  const dvCoSo = hh.donViTinh || 'cơ sở';
                  const bienThien = hh.kieuQuyDoi === 'BIEN_THIEN';
                  const miniLabel = { fontSize: '0.68rem', color: 'var(--text-secondary)', marginBottom: '0.2rem', display: 'block' };
                  return (
                    <div key={row.id} style={{ border: '1px solid rgba(176,106,28,0.45)', borderRadius: '8px', padding: '0.65rem 0.7rem', marginBottom: '0.6rem', background: 'rgba(176,106,28,0.06)' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.55rem' }}>
                        <div style={{ flex: 1 }}>
                          <HangHoaSelect value={row.hangHoa} options={hangHoaList} onChange={id => updateHangHoaRow(row.id, 'hangHoa', id)} />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>ĐV mua</span>
                          <input type="text" className="form-input" style={{ width: '100px', textAlign: 'center' }} value={row.donViMua ?? ''} onChange={e => updateHangHoaRow(row.id, 'donViMua', e.target.value)} placeholder="Cuộn" />
                          <span style={{ whiteSpace: 'nowrap', fontSize: '0.68rem', fontWeight: 600, color: '#b06a1c', background: 'rgba(176,106,28,0.14)', border: '1px solid rgba(176,106,28,0.35)', padding: '3px 8px', borderRadius: '100px' }}>
                            {bienThien ? 'biến thiên' : `cố định ×${fmt(hh.heSoQuyDoi)}`}
                          </span>
                        </div>
                        {row.hangHoa && (
                          <button type="button" title="Thêm lô cùng mã hàng" onClick={() => addLotRow(row)} style={{ display: 'flex', alignItems: 'center', gap: '3px', background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', color: 'var(--accent-primary)', cursor: 'pointer', padding: '4px 9px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            <Copy size={13} /> Lô
                          </button>
                        )}
                        <button type="button" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }} onClick={() => removeHangHoaRow(row.id)}><X size={16} /></button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem', alignItems: 'start' }}>
                        <div>
                          <label style={miniLabel}>Số {dvMua}</label>
                          <input type="number" className="form-input" style={{ textAlign: 'right' }} min="0.001" step="any" value={row.soLuongMua ?? ''} onChange={e => updateHangHoaRow(row.id, 'soLuongMua', e.target.value)} required />
                        </div>
                        <div>
                          <label style={miniLabel}>Đơn giá/{dvMua} (₫)</label>
                          <input type="number" className="form-input" style={{ textAlign: 'right' }} min="0" step="any" value={row.donGiaMua ?? ''} onChange={e => updateHangHoaRow(row.id, 'donGiaMua', e.target.value)} required />
                        </div>
                        <div>
                          <label style={{ ...miniLabel, color: bienThien ? '#d97706' : 'var(--text-secondary)', fontWeight: bienThien ? 600 : 400 }}>
                            Lượng thực đo ({dvCoSo}){bienThien ? ' *' : ''}
                          </label>
                          <input type="number" className="form-input" style={{ textAlign: 'right' }} min="0.001" step="any" value={row.soLuong ?? ''} placeholder={bienThien ? 'Cân/đo' : ''} onChange={e => updateHangHoaRow(row.id, 'soLuong', e.target.value)} required />
                        </div>
                        <div>
                          <label style={miniLabel}>= Đơn giá cơ sở (₫/{dvCoSo})</label>
                          <div className="form-input" style={{ textAlign: 'right', background: 'rgba(255,255,255,0.03)', color: row.donGia > 0 ? 'var(--text-primary)' : 'var(--text-secondary)', cursor: 'default' }}>
                            {row.donGia > 0 ? fmt(row.donGia) : '—'}
                          </div>
                        </div>
                        <div>
                          <label style={miniLabel}>Thành tiền</label>
                          <div className="form-input" style={{ textAlign: 'right', fontWeight: 600, background: 'transparent', border: 'none', color: thanhTien > 0 ? 'var(--accent-primary)' : 'var(--text-secondary)', padding: '0.5rem 0' }}>
                            {thanhTien > 0 ? `${fmt(thanhTien)} ₫` : '—'}
                          </div>
                        </div>
                      </div>
                      <input type="text" className="form-input" style={{ marginTop: '0.5rem', fontSize: '0.8rem' }} value={row.quyCachLo ?? ''} onChange={e => updateHangHoaRow(row.id, 'quyCachLo', e.target.value)} placeholder="Quy cách lô / NCC (tùy chọn) — vd: cuộn 100m, NCC B" />
                    </div>
                  );
                }

                // ── Dòng hàng thường (không quy đổi) ──
                return (
                  <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '3fr 100px 130px 120px 60px', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                    <HangHoaSelect value={row.hangHoa} options={hangHoaList} onChange={id => updateHangHoaRow(row.id, 'hangHoa', id)} />
                    <input type="number" className="form-input" style={{ textAlign: 'right' }} placeholder="SL" min="0.001" step="any" value={row.soLuong} onChange={e => updateHangHoaRow(row.id, 'soLuong', e.target.value)} required />
                    <input type="number" className="form-input" style={{ textAlign: 'right' }} placeholder={loaiPhieu === 'NHAP_MUA' ? 'Bắt buộc' : '0'} min={loaiPhieu === 'NHAP_MUA' ? '0.001' : '0'} step="any" value={row.donGia} onChange={e => updateHangHoaRow(row.id, 'donGia', e.target.value)} required={loaiPhieu === 'NHAP_MUA'} />
                    <div style={{ textAlign: 'right', fontWeight: 600, fontSize: '0.88rem', color: thanhTien > 0 ? 'var(--accent-primary)' : 'var(--text-secondary)', padding: '0 0.25rem' }}>
                      {thanhTien > 0 ? `${fmt(thanhTien)} ₫` : '—'}
                    </div>
                    <div style={{ display: 'flex', gap: '2px', justifyContent: 'flex-end', alignItems: 'center' }}>
                      {row.hangHoa && (
                        <button type="button" title="Thêm lô cùng mã hàng" onClick={() => addLotRow(row)} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', padding: '0.2rem' }}><Copy size={15} /></button>
                      )}
                      <button type="button" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }} onClick={() => removeHangHoaRow(row.id)}><X size={16} /></button>
                    </div>
                  </div>
                );
              })}

              {danhSachHang.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem', border: '1px dashed var(--glass-border)', borderRadius: '8px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Nhấn "Thêm dòng" để bắt đầu thêm hàng hoá
                </div>
              )}

              {/* Total */}
              {danhSachHang.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '1rem', marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--glass-border)' }}>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>Tổng cộng:</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 700, color: isNhapMode ? '#10b981' : '#ef4444' }}>{fmt(tongTienForm())} ₫</span>
                </div>
              )}
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Ghi Chú Chi Tiết</label>
              <textarea className="form-input" rows="3" value={ghiChu} onChange={e => setGhiChu(e.target.value)} placeholder="Nhập lý do nhập/xuất, tình trạng hàng hóa..." />
            </div>

            <div style={{ textAlign: 'right', gap: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('LIST')}>Hủy bỏ</button>
              <button type="submit" className={`btn ${isNhapMode ? 'btn-green' : 'btn-red'}`} disabled={loading || danhSachHang.length === 0}>
                {loading ? <RefreshCw className="animate-spin" size={18} /> : (isNhapMode ? 'Xác nhận Nhập Kho' : 'Xác nhận Xuất Kho')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── DETAIL / PRINT VIEW ──────────────────────────────────────────────── */}
      {selectedPhieu && (
        <div className="detail-view">
          <div className="no-print view-controls">
            <button className="btn btn-secondary" onClick={closeViewDetails}><ArrowLeft size={18} /> Trở về</button>
            {selectedPhieu.phieuDao && (
              <span style={{ alignSelf: 'center', marginRight: 'auto', fontSize: '0.85rem', color: '#ef4444', fontWeight: 600 }}>
                Phiếu đã huỷ bằng phiếu đảo {selectedPhieu.phieuDao.maPhieu}
              </span>
            )}
            {selectedPhieu.phieuGoc && (
              <span style={{ alignSelf: 'center', marginRight: 'auto', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Phiếu đảo — huỷ phiếu {selectedPhieu.phieuGoc.maPhieu}
              </span>
            )}
            {huyDuoc(selectedPhieu) && (
              <button className="btn" onClick={() => handleHuyPhieu(selectedPhieu)} title="Lập phiếu đảo ngược lại — phiếu gốc vẫn giữ trên sổ"
                style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>
                <XCircle size={18} /> Huỷ phiếu
              </button>
            )}
            <button className="btn btn-primary" onClick={() => window.print()}><Printer size={18} /> In Phiếu</button>
          </div>
          <div className="glass-panel print-content" style={{ borderTop: `6px solid ${selectedPhieu.loaiPhieu.includes('NHAP') ? '#10b981' : '#ef4444'}` }}>
            <div className="print-header">
              <div>
                <h2>CÔNG TY TNHH GIA THÁI</h2>
                <p>Hệ thống Quản lý Sản xuất & Kho SmartFactory</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <h1 style={{ color: selectedPhieu.loaiPhieu.includes('NHAP') ? '#10b981' : '#ef4444' }}>
                  {selectedPhieu.loaiPhieu.includes('NHAP') ? 'PHIẾU NHẬP KHO' : 'PHIẾU XUẤT KHO'}
                </h1>
                <p><b>Số:</b> {selectedPhieu.maPhieu}</p>
                <p><b>Ngày:</b> {new Date(selectedPhieu.ngayThucHien).toLocaleDateString('vi-VN')}</p>
              </div>
            </div>

            <div className="info-grid">
              <div>
                <p><b>{selectedPhieu.loaiPhieu.includes('NHAP') ? 'Đơn vị giao / Nhà Cung Cấp:' : 'Khách hàng / Đơn vị nhận:'}</b>{' '}
                  {selectedPhieu.doiTac || selectedPhieu.toSanXuat?.tenTo || '................'}
                </p>
                <p><b>Loại phiếu:</b> {selectedPhieu.loaiPhieu.replace(/_/g,' ')}</p>
              </div>
              <div>
                <p>
                  <b>Mã tham chiếu:</b>{' '}
                  {selectedPhieu.phieuThamChieu ? (
                    isPhieuDeNghiRef(selectedPhieu.phieuThamChieu) ? (
                      <button
                        type="button"
                        className="no-print"
                        onClick={() => navigate(`/phieudenghi?ma=${encodeURIComponent(selectedPhieu.phieuThamChieu)}`)}
                        style={{
                          background: 'rgba(59,130,246,0.12)',
                          color: '#2563eb',
                          border: '1px solid rgba(59,130,246,0.3)',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        📄 {selectedPhieu.phieuThamChieu} (Phiếu đề nghị)
                      </button>
                    ) : (
                      selectedPhieu.phieuThamChieu
                    )
                  ) : '—'}
                </p>
                <p><b>Người lập:</b> {selectedPhieu.nguoiThucHien?.hoTen}</p>
              </div>
            </div>

            <table className="print-table">
              <thead>
                <tr>
                  <th style={{ width: '4%' }}>STT</th>
                  <th style={{ width: '12%' }}>Mã Hàng</th>
                  <th>Tên Hàng / Quy Cách</th>
                  <th style={{ width: '7%', textAlign: 'center' }}>ĐVT</th>
                  <th style={{ width: '10%', textAlign: 'right' }}>Số lượng</th>
                  <th style={{ width: '13%', textAlign: 'right' }}>Đơn giá (₫)</th>
                  <th style={{ width: '14%', textAlign: 'right' }}>Thành tiền (₫)</th>
                </tr>
              </thead>
              <tbody>
                {selectedPhieu.danhSachHang.map((it, i) => {
                  const tt = (it.soLuong || 0) * (it.donGia || 0);
                  return (
                    <tr key={i}>
                      <td style={{ textAlign: 'center' }}>{i + 1}</td>
                      <td>{it.hangHoa?.maHangHoa}</td>
                      <td><b>{it.hangHoa?.tenHangHoa}</b><br /><small style={{ color: '#666' }}>{it.hangHoa?.quyCach}</small>
                        {it.soLuongMua > 0 && (
                          <><br /><small style={{ color: '#b06a1c' }}>Mua {fmt(it.soLuongMua)} {it.donViMua} @ {fmt(it.donGiaMua)}₫ → {fmt(it.soLuong)} {it.hangHoa?.donViTinh}{it.quyCachLo ? ` · ${it.quyCachLo}` : ''}</small></>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>{it.hangHoa?.donViTinh}</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{fmt(it.soLuong)}</td>
                      <td style={{ textAlign: 'right' }}>{it.donGia > 0 ? fmt(it.donGia) : '—'}</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{tt > 0 ? fmt(tt) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: '#f5f5f5', fontWeight: 'bold' }}>
                  <td colSpan={6} style={{ textAlign: 'right', padding: '0.75rem', border: '1px solid #ddd' }}>TỔNG CỘNG</td>
                  <td style={{ textAlign: 'right', padding: '0.75rem', border: '1px solid #ddd', color: selectedPhieu.loaiPhieu.includes('NHAP') ? '#16a34a' : '#dc2626' }}>
                    {fmt(tongTienPhieu(selectedPhieu))} ₫
                  </td>
                </tr>
              </tfoot>
            </table>

            <div className="print-footer">
              <div className="note-area">Ghi chú: <i>{selectedPhieu.ghiChu || '...'}</i></div>
              <div className="signature-grid">
                <div><p>Người giao/nhận</p><span>(Ký, họ tên)</span></div>
                <div><p>Thủ kho</p><span>(Ký, họ tên)</span></div>
                <div><p>Kế toán / Người lập</p><span>(Ký, họ tên)</span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .btn-green { background: #10b981; color: white; border: none; }
        .btn-green:hover { background: #059669; }
        .btn-red { background: #ef4444; color: white; border: none; }
        .btn-red:hover { background: #dc2626; }
        .btn-green-outline { border: 1px solid #10b981; color: #10b981; background: transparent; }
        .btn-red-outline { border: 1px solid #ef4444; color: #ef4444; background: transparent; }
        .btn-ghost { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; }
        .link-btn { background: none; border: none; color: var(--accent-primary); font-weight: bold; cursor: pointer; text-decoration: underline; font-size: 0.9rem; }
        .row-hover:hover { background: rgba(255,255,255,0.03); }
        .view-controls { display: flex; justify-content: flex-end; gap: 1rem; margin-bottom: 1rem; }
        .print-content { padding: 3rem; background: white; color: black; border-radius: 4px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
        .print-header { display: flex; justify-content: space-between; margin-bottom: 2rem; border-bottom: 2px solid #eee; padding-bottom: 1rem; }
        .info-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 2rem; margin-bottom: 2rem; }
        .print-table { width: 100%; border-collapse: collapse; margin-bottom: 2rem; }
        .print-table th, .print-table td { border: 1px solid #ddd; padding: 0.6rem 0.75rem; text-align: left; }
        .print-table th { background: #f5f5f5; font-weight: bold; }
        .signature-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem; margin-top: 3rem; text-align: center; }
        .signature-grid p { font-weight: bold; margin-bottom: 5rem; }
        .signature-grid span { font-size: 0.8rem; font-style: italic; color: #666; }
        .note-area { margin-bottom: 2rem; border-bottom: 1px dashed #ccc; padding-bottom: 0.5rem; }
        @media print {
          .no-print, .sidebar, .header { display: none !important; }
          .main-content { margin: 0 !important; padding: 0 !important; }
          .print-content { box-shadow: none; border: none; padding: 0; margin: 0; width: 100%; }
          body { background: white !important; }
        }
      `}</style>
    </div>
  );
};

export default WarehousePage;
