import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { PackageSearch, AlertTriangle, PackageOpen, LayoutGrid, Search, Filter, Printer, FileDown, FileText, Calendar, History, ArrowDownCircle, ArrowUpCircle, ChevronLeft, ChevronRight, RefreshCw, Activity, Edit2, Trash2, Upload, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { API_BASE_URL, getAuthHeaders } from '../services/api';
import ImportExcelModal from '../components/ImportExcelModal';

// Cột file kiểm kê (US-TK-06) — tiêu đề phải khớp file mẫu
const COT_KIEM_KE = [
  { khoa: 'maHangHoa', tieuDe: 'Mã hàng', batBuoc: true, ghiChu: 'Mã đã có trong danh mục' },
  { khoa: 'soLuongThucTe', tieuDe: 'Số lượng thực tế', batBuoc: true, ghiChu: 'Số đếm được ở kho (≥ 0)' },
];

const TonKhoPage = () => {
  const [activeTab, setActiveTab] = useState('CURRENT'); // CURRENT, REPORT, THEKHO

  // States cho Thẻ Kho
  const [tkMaHang, setTkMaHang] = useState('');
  const [tkMaHangInput, setTkMaHangInput] = useState('');
  const [tkFromDate, setTkFromDate] = useState('');
  const [tkToDate, setTkToDate] = useState('');
  const [tkData, setTkData] = useState(null);
  const [tkLoading, setTkLoading] = useState(false);
  const [tkPage, setTkPage] = useState(1);

  // States cho Tồn kho hiện tại
  const [tonKhoList, setTonKhoList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [chiCachLy, setChiCachLy] = useState(false); // chỉ hiện hàng đang nằm ở tồn cách ly (hàng lỗi chờ QC)

  // States cho Báo cáo N-X-T
  const [reportData, setReportData] = useState([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportSearch, setReportSearch] = useState('');
  const [reportShowBienDong, setReportShowBienDong] = useState(false);
  
  // Mặc định từ đầu tháng đến hiện tại
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const [fromDate, setFromDate] = useState(firstDay.toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(today.toISOString().split('T')[0]);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  // Điều chỉnh tồn (US-TK-06): Quản trị + Thủ kho. Không sửa thẳng số tồn — máy chủ sinh phiếu nhập khác / xuất khác cho phần chênh lệch
  const duocDieuChinh = ['ADMIN', 'THU_KHO'].includes(userInfo?.vaiTro);
  const [moImport, setMoImport] = useState(false);
  const [dieuChinh, setDieuChinh] = useState(null);   // { item, soLuong, lyDo, veKhong }
  const [dangLuu, setDangLuu] = useState(false);

  const moDieuChinh = (item, veKhong = false) => setDieuChinh({ item, soLuong: veKhong ? '0' : String(item.soLuong), lyDo: '', veKhong });
  const luuDieuChinh = async () => {
    const so = Number(String(dieuChinh.soLuong).replace(',', '.'));
    if (String(dieuChinh.soLuong).trim() === '' || !Number.isFinite(so) || so < 0) return toast.error('Số lượng thực tế phải là số không âm');
    if (!dieuChinh.lyDo.trim()) return toast.error('Hãy ghi lý do điều chỉnh');
    setDangLuu(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/tonkho/kiem-ke`, {
        method: 'POST', headers: getAuthHeaders(),
        body: JSON.stringify({ ghiChu: dieuChinh.lyDo.trim(), items: [{ hangHoaId: dieuChinh.item.hangHoaId, soLuongThucTe: so }] }),
      });
      const data = await res.json();
      if (!res.ok) return toast.error(data.dongLoi?.[0]?.lyDo || data.message || 'Không điều chỉnh được');
      toast.success(data.message);
      setDieuChinh(null);
      fetchTonKho();
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setDangLuu(false); }
  };

  useEffect(() => {
    fetchTonKho();
  }, []);

  const fetchTheKho = async (ma = tkMaHangInput, p = tkPage) => {
    if (!ma.trim()) { toast.error('Nhập mã hàng hoá để tra cứu'); return; }
    try {
      setTkLoading(true);
      const params = new URLSearchParams({ maHangHoa: ma.trim(), page: p, limit: 25 });
      if (tkFromDate) params.append('fromDate', tkFromDate);
      if (tkToDate)   params.append('toDate', tkToDate);
      const res = await fetch(`${API_BASE_URL}/api/tonkho/lichsu?${params}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      if (res.ok) { setTkData(data); setTkMaHang(ma.trim()); setTkPage(p); }
      else toast.error(data.message || 'Không tìm thấy');
    } catch { toast.error('Lỗi kết nối server'); }
    finally { setTkLoading(false); }
  };

  const fetchTonKho = async () => {
    try {
      setLoading(true);
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/tonkho`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.message || 'Lỗi lấy dữ liệu tồn kho'); return; }
      setTonKhoList(data);
    } catch (error) {
      console.error('Lỗi lấy dữ liệu tồn kho:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReport = async () => {
    try {
      setLoadingReport(true);
      const res = await fetch(`${API_BASE_URL}/api/tonkho/baocao?fromDate=${fromDate}&toDate=${toDate}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.message || 'Lỗi khi tải báo cáo'); return; } // US-CH-03 AC4: "Khoảng thời gian không hợp lệ"
      setReportData(data);
    } catch (error) {
      toast.error('Lỗi khi tải báo cáo');
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'REPORT' && reportData.length === 0) {
      fetchReport();
    }
  }, [activeTab]);

  const handlePrint = () => {
    window.print();
  };

  const exportReport = () => {
    if (!reportData.length) { toast.error('Chưa có dữ liệu báo cáo để xuất'); return; }
    const rows = [];
    rows.push(['BÁO CÁO NHẬP XUẤT TỒN KHO']);
    rows.push([`Từ ngày: ${new Date(fromDate).toLocaleDateString('vi-VN')}`, '', `Đến ngày: ${new Date(toDate).toLocaleDateString('vi-VN')}`]);
    rows.push([]);

    const addSection = (title, dataList) => {
      if (!dataList.length) return;
      rows.push([title]);
      rows.push(['Mã Hàng', 'Tên Hàng Hóa', 'ĐVT', 'Tồn Đầu Kỳ', 'Nhập Trong Kỳ', 'Xuất Trong Kỳ', 'Tồn Cuối Kỳ']);
      dataList.forEach(i => rows.push([
        i.maHangHoa, i.tenHangHoa, i.donViTinh,
        i.tonDauKy || 0, i.nhapTrongKy || 0, i.xuatTrongKy || 0, i.tonCuoiKy || 0,
      ]));
      const tot = dataList.reduce((acc, i) => ({
        tonDauKy:    acc.tonDauKy    + (i.tonDauKy    || 0),
        nhapTrongKy: acc.nhapTrongKy + (i.nhapTrongKy || 0),
        xuatTrongKy: acc.xuatTrongKy + (i.xuatTrongKy || 0),
        tonCuoiKy:   acc.tonCuoiKy   + (i.tonCuoiKy   || 0),
      }), { tonDauKy: 0, nhapTrongKy: 0, xuatTrongKy: 0, tonCuoiKy: 0 });
      rows.push(['', 'TỔNG CỘNG', '', tot.tonDauKy, tot.nhapTrongKy, tot.xuatTrongKy, tot.tonCuoiKy]);
      rows.push([]);
    };

    addSection('1. THÀNH PHẨM', reportThanhPham);
    addSection('2. BÁN THÀNH PHẨM', reportBanThanhPham);
    addSection('3. VẬT TƯ', reportVatTu);

    const csv = '﻿' + rows.map(r =>
      r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')
    ).join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BaoCaoNXT_${fromDate}_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getLoaiHangBadge = (loai) => {
    switch(loai) {
      case 'VAT_TU': return <span style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6', padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>Vật Tư</span>;
      case 'BAN_THANH_PHAM': return <span style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#d97706', padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>Bán Thành Phẩm</span>;
      case 'THANH_PHAM': return <span style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#059669', padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>Thành Phẩm</span>;
      default: return null;
    }
  };

  const filteredList = tonKhoList.filter(item => {
    const tenHh = item.hangHoa?.tenHangHoa || '';
    const maHh = item.hangHoa?.maHangHoa || '';
    const loaiHh = item.hangHoa?.loaiHangHoa || '';
    
    const term = searchTerm.toLowerCase();
    const matchSearch = tenHh.toLowerCase().includes(term) || maHh.toLowerCase().includes(term);
    const matchType = filterType === 'ALL' || loaiHh === filterType;
    const matchCachLy = !chiCachLy || item.soLuongCachLy > 0;
    return matchSearch && matchType && matchCachLy;
  });
  const soMaCachLy = tonKhoList.filter(item => item.soLuongCachLy > 0).length;

  const applyReportFilters = (list) => {
    let result = list;
    if (reportSearch) {
      const kw = reportSearch.toLowerCase();
      result = result.filter(i =>
        i.maHangHoa.toLowerCase().includes(kw) ||
        i.tenHangHoa.toLowerCase().includes(kw)
      );
    }
    if (reportShowBienDong) {
      result = result.filter(i => i.nhapTrongKy > 0 || i.xuatTrongKy > 0);
    }
    return result;
  };

  // Phân loại báo cáo
  const reportVatTu = applyReportFilters(reportData.filter(i => i.loaiHangHoa === 'VAT_TU'));
  const reportBanThanhPham = applyReportFilters(reportData.filter(i => i.loaiHangHoa === 'BAN_THANH_PHAM'));
  const reportThanhPham = applyReportFilters(reportData.filter(i => i.loaiHangHoa === 'THANH_PHAM'));

  const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');

  const renderReportTable = (title, dataList, accentColor) => {
    const totals = dataList.reduce((acc, i) => ({
      tonDauKy: acc.tonDauKy + (i.tonDauKy || 0),
      nhapTrongKy: acc.nhapTrongKy + (i.nhapTrongKy || 0),
      xuatTrongKy: acc.xuatTrongKy + (i.xuatTrongKy || 0),
      tonCuoiKy: acc.tonCuoiKy + (i.tonCuoiKy || 0),
    }), { tonDauKy: 0, nhapTrongKy: 0, xuatTrongKy: 0, tonCuoiKy: 0 });

    return (
      <div style={{ marginBottom: '2.5rem' }}>
        <h3 style={{ fontSize: '1.05rem', marginBottom: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 1rem', background: 'rgba(15,23,42,0.05)', borderRadius: '8px' }}>
          {title}
          <span style={{ fontSize: '0.8rem', background: 'rgba(15,23,42,0.08)', padding: '0.1rem 0.5rem', borderRadius: '4px', color: 'var(--text-secondary)' }}>{dataList.length} mã</span>
        </h3>
        <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
          <div className="table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Mã Hàng</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Tên Hàng Hóa</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'center' }}>ĐVT</th>
                  <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Tồn Đầu Kỳ</th>
                  <th style={{ padding: '0.85rem 1rem', color: '#059669', fontSize: '0.82rem', textAlign: 'right' }}>Nhập Trong Kỳ</th>
                  <th style={{ padding: '0.85rem 1rem', color: '#ef4444', fontSize: '0.82rem', textAlign: 'right' }}>Xuất Trong Kỳ</th>
                  <th style={{ padding: '0.85rem 1rem', color: accentColor, fontSize: '0.82rem', textAlign: 'right' }}>Tồn Cuối Kỳ</th>
                </tr>
              </thead>
              <tbody>
                {dataList.length === 0 ? (
                  <tr><td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không có dữ liệu</td></tr>
                ) : (
                  dataList.map(item => {
                    const noBienDong = item.nhapTrongKy === 0 && item.xuatTrongKy === 0;
                    return (
                      <tr key={item.hangHoaId} style={{ borderBottom: '1px solid var(--glass-border)', opacity: noBienDong ? 0.65 : 1 }} className="table-row-hover">
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, fontSize: '0.88rem' }}>{item.maHangHoa}</td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.88rem' }}>{item.tenHangHoa}</td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{item.donViTinh}</td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 500 }}>{fmt(item.tonDauKy)}</td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right', color: item.nhapTrongKy > 0 ? '#059669' : 'var(--text-secondary)', fontWeight: item.nhapTrongKy > 0 ? 700 : 400 }}>
                          {item.nhapTrongKy > 0 ? `+${fmt(item.nhapTrongKy)}` : '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right', color: item.xuatTrongKy > 0 ? '#ef4444' : 'var(--text-secondary)', fontWeight: item.xuatTrongKy > 0 ? 700 : 400 }}>
                          {item.xuatTrongKy > 0 ? `-${fmt(item.xuatTrongKy)}` : '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right', color: accentColor, fontWeight: 700, fontSize: '0.95rem' }}>{fmt(item.tonCuoiKy)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {dataList.length > 0 && (
                <tfoot>
                  <tr style={{ borderTop: `2px solid ${accentColor}30`, background: `${accentColor}10` }}>
                    <td colSpan="3" style={{ padding: '0.85rem 1rem', fontWeight: 700, fontSize: '0.88rem', color: accentColor }}>TỔNG CỘNG</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700 }}>{fmt(totals.tonDauKy)}</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, color: '#059669' }}>+{fmt(totals.nhapTrongKy)}</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, color: '#ef4444' }}>-{fmt(totals.xuatTrongKy)}</td>
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'right', fontWeight: 700, color: accentColor, fontSize: '1rem' }}>{fmt(totals.tonCuoiKy)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <PackageSearch size={24} color="var(--accent-primary)" /> Quản Lý Tồn Kho
        </h2>
        
        <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--bg-secondary)', padding: '0.25rem', borderRadius: '8px' }} className="no-print">
          <button 
            className={`btn ${activeTab === 'CURRENT' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('CURRENT')}
          >
            <LayoutGrid size={18} style={{ marginRight: '0.5rem' }} /> Tồn Kho Hiện Tại
          </button>
          <button
            className={`btn ${activeTab === 'REPORT' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('REPORT')}
          >
            <FileText size={18} style={{ marginRight: '0.5rem' }} /> Báo Cáo N-X-T
          </button>
          <button
            className={`btn ${activeTab === 'THEKHO' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('THEKHO')}
          >
            <History size={18} style={{ marginRight: '0.5rem' }} /> Thẻ Kho
          </button>
        </div>
      </div>

      {activeTab === 'CURRENT' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }} className="no-print">
            {/* Lọc */}
             <div className="glass-panel" style={{ padding: '0.5rem', borderRadius: '8px', display: 'flex', gap: '1rem', alignItems: 'center', flex: 1, marginRight: '1rem' }}>
                <div style={{ flex: 1, position: 'relative' }}>
                  <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                  <input 
                    type="text" 
                    placeholder="Tìm mã/tên hàng hóa..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem 1rem 0.5rem 2.5rem', borderRadius: '6px', background: '#fff', border: '1px solid var(--glass-border)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fff', padding: '0.25rem', borderRadius: '6px', border: '1px solid var(--glass-border)' }}>
                  <Filter size={18} style={{ marginLeft: '0.5rem', color: 'var(--text-secondary)' }} />
                  <select 
                    value={filterType} 
                    onChange={(e) => setFilterType(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', padding: '0.5rem', outline: 'none' }}
                  >
                    <option value="ALL" style={{ background: '#fff' }}>Tất cả loại hàng</option>
                    <option value="VAT_TU" style={{ background: '#fff' }}>Chỉ Vật Tư</option>
                    <option value="BAN_THANH_PHAM" style={{ background: '#fff' }}>Chỉ Bán Thành Phẩm</option>
                    <option value="THANH_PHAM" style={{ background: '#fff' }}>Chỉ Thành Phẩm</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="btn"
                  aria-pressed={chiCachLy}
                  onClick={() => setChiCachLy(v => !v)}
                  title="Hàng SX trả lại đang cách ly chờ QC — không xuất được, không tính vào tồn khả dụng"
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap', fontWeight: 600,
                    color: chiCachLy ? '#fff' : '#c2410c',
                    background: chiCachLy ? '#ea580c' : 'rgba(249,115,22,0.12)',
                    border: '1px solid rgba(249,115,22,0.35)',
                  }}
                >
                  <AlertTriangle size={16} /> Hàng đang cách ly ({soMaCachLy})
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                {duocDieuChinh && (
                  <button className="btn" onClick={() => setMoImport(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(16,185,129,0.15)', color: '#059669', border: '1px solid rgba(16,185,129,0.3)' }}>
                    <Upload size={18} /> Import kiểm kê
                  </button>
                )}
                <button className="btn btn-primary" onClick={handlePrint}>
                  <Printer size={18} /> In Báo Cáo
                </button>
              </div>
          </div>

          <div className="print-only" style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ margin: 0 }}>{chiCachLy ? 'HÀNG ĐANG CÁCH LY CHỜ QC' : 'TỔNG KHO HIỆN TẠI'}</h1>
            <p>CÔNG TY TNHH GIA THÁI DOCTORLOAN</p>
            <p>Ngày in: {new Date().toLocaleDateString('vi-VN')} {new Date().toLocaleTimeString('vi-VN')}</p>
            <hr />
          </div>

          {/* Bảng dữ liệu Tồn Kho */}
          <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
            <div className="table-wrap">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
                    <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', width: '15%' }}>Mã Hàng</th>
                    <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', width: '35%' }}>Tên Hàng Hóa</th>
                    <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', width: '15%' }}>Loại</th>
                    <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', width: '15%' }}>Vị trí</th>
                    <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', textAlign: 'right', width: '20%' }}>Tồn kho hiện tại</th>
                    {duocDieuChinh && <th className="no-print" style={{ padding: '1rem', color: 'var(--text-secondary)', textAlign: 'center', width: '90px' }}>Điều chỉnh</th>}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải dữ liệu kho...</td></tr>
                  ) : filteredList.length === 0 ? (
                    <tr><td colSpan="6" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}><PackageOpen size={48} opacity={0.5} style={{ margin: '0 auto 1rem' }} />{chiCachLy && !soMaCachLy ? 'Không có hàng nào đang cách ly — hàng trả lại đã được QC xử lý hết.' : 'Không tìm thấy hàng hóa nào phù hợp.'}</td></tr>
                  ) : (
                    filteredList.map(item => {
                      const isLowStock = item.duoiToiThieu;
                      
                      return (
                        <tr key={item.hangHoaId} style={{ borderBottom: '1px solid var(--glass-border)' }} className="table-row-hover">
                          <td style={{ padding: '1rem 1.5rem', fontWeight: 500 }}>{item.hangHoa?.maHangHoa}</td>
                          <td style={{ padding: '1rem 1.5rem' }}>{item.hangHoa?.tenHangHoa}</td>
                          <td style={{ padding: '1rem 1.5rem' }}>{getLoaiHangBadge(item.hangHoa?.loaiHangHoa)}</td>
                          <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{item.viTri}</td>
                          <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                              {isLowStock && <AlertTriangle size={16} color="#ef4444" title={`Dưới tồn tối thiểu (${item.hangHoa?.tonToiThieu})`} />}
                              <span style={{ 
                                fontSize: '1.1rem', 
                                fontWeight: 'bold', 
                                color: isLowStock ? '#ef4444' : 'var(--accent-primary)',
                                background: isLowStock ? 'rgba(239, 68, 68, 0.1)' : 'rgba(139, 92, 246, 0.1)',
                                padding: '0.25rem 0.75rem',
                                borderRadius: '8px',
                                border: `1px solid ${isLowStock ? 'rgba(239, 68, 68, 0.2)' : 'rgba(139, 92, 246, 0.2)'}`
                              }}>
                                {item.soLuong.toLocaleString()} <span style={{ fontSize: '0.8rem', fontWeight: 'normal', color: 'var(--text-secondary)' }}>{item.hangHoa?.donViTinh}</span>
                              </span>
                              {item.soLuongCachLy > 0 && (
                                <span title="Hàng SX trả lại đang cách ly chờ QC — không xuất được, không tính vào tồn khả dụng" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#f97316', background: 'rgba(249,115,22,0.12)', border: '1px solid rgba(249,115,22,0.25)', padding: '0.2rem 0.5rem', borderRadius: '6px', whiteSpace: 'nowrap' }}>
                                  +{item.soLuongCachLy.toLocaleString()} cách ly
                                </span>
                              )}
                            </div>
                          </td>
                          {duocDieuChinh && (
                            <td className="no-print" style={{ padding: '0.5rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <button className="btn btn-ghost" title="Sửa số tồn (kiểm kê)" onClick={() => moDieuChinh(item)} style={{ padding: '0.35rem' }}><Edit2 size={16} color="#3b82f6" /></button>
                              <button className="btn btn-ghost" title="Xoá tồn (đưa về 0)" disabled={!(item.soLuong > 0)} onClick={() => moDieuChinh(item, true)} style={{ padding: '0.35rem', opacity: item.soLuong > 0 ? 1 : 0.3 }}><Trash2 size={16} color="#ef4444" /></button>
                            </td>
                          )}
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'REPORT' && (
        <>
          <div className="glass-panel no-print" style={{ padding: '1.5rem', borderRadius: '12px', marginBottom: '2rem', display: 'flex', gap: '2rem', alignItems: 'flex-end', zIndex: 10, position: 'relative' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '0.85rem' }}>Từ ngày</label>
              <div style={{ position: 'relative' }}>
                <Calendar size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
                <input 
                  type="date" 
                  value={fromDate}
                  onChange={e => setFromDate(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '2.5rem', width: '100%', cursor: 'pointer' }}
                />
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '0.85rem' }}>Đến ngày</label>
              <div style={{ position: 'relative' }}>
                <Calendar size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
                <input 
                  type="date" 
                  value={toDate}
                  onChange={e => setToDate(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '2.5rem', width: '100%', cursor: 'pointer' }}
                />
              </div>
            </div>
            <button className="btn btn-primary" onClick={fetchReport} disabled={loadingReport} style={{ padding: '0.85rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <RefreshCw size={16} style={{ animation: loadingReport ? 'spin 1s linear infinite' : 'none' }} />
              {loadingReport ? 'Đang tải...' : 'Lấy Báo Cáo'}
            </button>
            <button className="btn btn-secondary" onClick={exportReport} disabled={!reportData.length} style={{ padding: '0.85rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <FileDown size={18} /> Xuất CSV
            </button>
            <button className="btn btn-secondary" onClick={handlePrint} style={{ padding: '0.85rem 1.5rem' }}>
              <Printer size={18} /> In
            </button>
          </div>

          <div className="print-only" style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <h1 style={{ margin: 0 }}>BÁO CÁO NHẬP XUẤT TỒN KHO</h1>
            <p>Thời gian: Từ {new Date(fromDate).toLocaleDateString('vi-VN')} đến {new Date(toDate).toLocaleDateString('vi-VN')}</p>
            <hr />
          </div>

          {/* Filter bar */}
          <div className="no-print" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 220px' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Tìm mã / tên hàng trong báo cáo..."
                value={reportSearch}
                onChange={e => setReportSearch(e.target.value)}
                style={{ width: '100%', padding: '0.6rem 1rem 0.6rem 2.25rem', borderRadius: '8px', background: 'rgba(15,23,42,0.05)', border: '1px solid var(--glass-border)', color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <button
              type="button"
              onClick={() => setReportShowBienDong(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.6rem 1rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 500, whiteSpace: 'nowrap',
                border: `1px solid ${reportShowBienDong ? '#f59e0b' : 'var(--glass-border)'}`,
                background: reportShowBienDong ? 'rgba(245,158,11,0.15)' : 'rgba(15,23,42,0.05)',
                color: reportShowBienDong ? '#d97706' : 'var(--text-secondary)',
              }}
            >
              <Activity size={15} />
              Chỉ hiển thị có biến động
            </button>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: 'auto' }}>
              {reportThanhPham.length + reportBanThanhPham.length + reportVatTu.length} / {reportData.length} mã hàng
            </span>
          </div>

          {loadingReport ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>Đang tổng hợp báo cáo...</div>
          ) : (
            <>
              {renderReportTable('1. TỒN KHO THÀNH PHẨM', reportThanhPham, '#10b981')}
              {renderReportTable('2. TỒN KHO BÁN THÀNH PHẨM', reportBanThanhPham, '#f59e0b')}
              {renderReportTable('3. TỒN KHO VẬT TƯ', reportVatTu, '#3b82f6')}
            </>
          )}
        </>
      )}

      {activeTab === 'THEKHO' && (
        <>
          {/* Thanh tìm kiếm */}
          <div className="glass-panel" style={{ padding: '1.25rem 1.5rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 220px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Mã Hàng Hoá</label>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  placeholder="VD: GT01-10001"
                  value={tkMaHangInput}
                  onChange={e => setTkMaHangInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && fetchTheKho(tkMaHangInput, 1)}
                  className="input-field"
                  style={{ paddingLeft: '2.25rem', width: '100%' }}
                />
              </div>
            </div>
            <div style={{ flex: '1 1 160px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Từ ngày</label>
              <input type="date" value={tkFromDate} onChange={e => setTkFromDate(e.target.value)} className="input-field" style={{ width: '100%' }} />
            </div>
            <div style={{ flex: '1 1 160px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>Đến ngày</label>
              <input type="date" value={tkToDate} onChange={e => setTkToDate(e.target.value)} className="input-field" style={{ width: '100%' }} />
            </div>
            <button className="btn btn-primary" onClick={() => fetchTheKho(tkMaHangInput, 1)} disabled={tkLoading} style={{ alignSelf: 'flex-end', whiteSpace: 'nowrap' }}>
              {tkLoading ? 'Đang tải...' : 'Tra cứu'}
            </button>
          </div>

          {/* Kết quả */}
          {tkData && (
            <>
              {/* Header thông tin mặt hàng */}
              <div className="glass-panel" style={{ padding: '1rem 1.5rem', borderRadius: '12px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                    [{tkData.hangHoa?.maHangHoa}] {tkData.hangHoa?.tenHangHoa}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    ĐVT: {tkData.hangHoa?.donViTinh} &nbsp;·&nbsp; Tổng {tkData.total} giao dịch
                  </div>
                </div>
                {tkData.tonHienTai !== null && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Tồn kho hiện tại</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {tkData.tonHienTai} <span style={{ fontSize: '0.85rem', fontWeight: 400 }}>{tkData.hangHoa?.donViTinh}</span>
                    </div>
                    {tkData.tonCachLy > 0 && (
                      <div style={{ fontSize: '0.78rem', color: '#f97316' }} title="Hàng lỗi chờ QC — không xuất được">
                        + {tkData.tonCachLy} cách ly
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bảng giao dịch */}
              <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
                <div className="table-wrap">
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(15,23,42,0.02)' }}>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Ngày GD</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Loại</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Số Lượng</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Tồn Trước</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', textAlign: 'right' }}>Tồn Sau</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Phiếu</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Diễn giải</th>
                        <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>Người TH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tkData.transactions.length === 0 ? (
                        <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không có giao dịch nào trong khoảng thời gian này</td></tr>
                      ) : tkData.transactions.map(tx => (
                        <tr key={tx.id} style={{ borderBottom: '1px solid rgba(15,23,42,0.04)' }} className="table-row-hover">
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                            {new Date(tx.ngayGiaoDich).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            {tx.loaiGiaoDich === 'NHAP'
                              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#059669', background: 'rgba(16,185,129,0.12)', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600 }}><ArrowDownCircle size={13} /> Nhập</span>
                              : <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#ef4444', background: 'rgba(239,68,68,0.12)', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600 }}><ArrowUpCircle size={13} /> Xuất</span>
                            }
                            {/* Dòng của ô cách ly: tồn trước/sau là tồn cách ly, không phải tồn thường */}
                            {tx.loaiTon === 'CACH_LY' && (
                              <span title="Giao dịch trên tồn cách ly — tồn trước/sau là số cách ly" style={{ marginLeft: '0.3rem', color: '#f97316', background: 'rgba(249,115,22,0.12)', padding: '0.2rem 0.45rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 600 }}>Cách ly</span>
                            )}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: tx.loaiGiaoDich === 'NHAP' ? '#059669' : '#ef4444' }}>
                            {tx.loaiGiaoDich === 'NHAP' ? '+' : '-'}{tx.soLuongGiaoDich}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{tx.tonTruoc}</td>
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600, color: 'var(--accent-primary)' }}>{tx.tonSau}</td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem' }}>
                            <span style={{ color: 'var(--accent-primary)' }}>{tx.phieu?.maPhieu || tx.phieuThamChieu || '—'}</span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tx.dienGiai || '—'}</td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{tx.nguoiThucHien?.hoTen || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Phân trang */}
                {tkData.pages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', padding: '1rem', borderTop: '1px solid var(--glass-border)' }}>
                    <button
                      onClick={() => fetchTheKho(tkMaHangInput, tkPage - 1)}
                      disabled={tkPage <= 1}
                      style={{ background: 'none', border: '1px solid var(--glass-border)', color: tkPage <= 1 ? 'var(--text-secondary)' : 'white', padding: '0.4rem 0.75rem', borderRadius: '6px', cursor: tkPage <= 1 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <ChevronLeft size={16} /> Trước
                    </button>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      Trang <strong style={{ color: 'var(--text-primary)' }}>{tkPage}</strong> / {tkData.pages}
                    </span>
                    <button
                      onClick={() => fetchTheKho(tkMaHangInput, tkPage + 1)}
                      disabled={tkPage >= tkData.pages}
                      style={{ background: 'none', border: '1px solid var(--glass-border)', color: tkPage >= tkData.pages ? 'var(--text-secondary)' : 'white', padding: '0.4rem 0.75rem', borderRadius: '6px', cursor: tkPage >= tkData.pages ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      Tiếp <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {!tkData && !tkLoading && (
            <div className="glass-panel" style={{ padding: '3rem', borderRadius: '12px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <History size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <p>Nhập mã hàng hoá và nhấn <strong>Tra cứu</strong> để xem lịch sử giao dịch</p>
            </div>
          )}
        </>
      )}

      <style>{`
        .table-row-hover:hover { background: rgba(15,23,42,0.03); }
        .btn-ghost { background: transparent; border: none; color: var(--text-secondary); cursor: pointer; padding: 0.5rem 1rem; border-radius: 6px; transition: all 0.2s; }
        .btn-ghost:hover { background: rgba(15,23,42,0.05); color: var(--text-primary); }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      {moImport && (
        <ImportExcelModal
          tieuDe="Import kiểm kê tồn kho từ Excel"
          moTa="Mỗi dòng là số đếm thực tế của một mã hàng. Hệ thống so với tồn hiện tại rồi tự lập phiếu Nhập khác (thừa) / Xuất khác (thiếu) cho phần chênh lệch — thẻ kho ghi lại đầy đủ. Mã không có trong file giữ nguyên."
          cot={COT_KIEM_KE} duongDan="/api/tonkho/kiem-ke" tenFileMau="mau_kiem_ke_ton_kho.xlsx" canLyDo
          dongMau={tonKhoList.slice(0, 3).map(t => ({ maHangHoa: t.hangHoa?.maHangHoa, soLuongThucTe: t.soLuong }))}
          onXong={fetchTonKho} onDong={() => setMoImport(false)}
        />
      )}

      {dieuChinh && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="glass-panel" style={{ width: 'min(480px, 100%)', maxHeight: '90vh', overflowY: 'auto', borderRadius: '14px', padding: '1.5rem', background: 'var(--bg-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{dieuChinh.veKhong ? 'Xoá tồn kho (đưa về 0)' : 'Sửa số tồn kho'}</h3>
              <button className="btn btn-ghost" onClick={() => setDieuChinh(null)} aria-label="Đóng"><X size={18} /></button>
            </div>
            <p style={{ margin: '0 0 1rem' }}>
              <strong>{dieuChinh.item.hangHoa?.maHangHoa}</strong> — {dieuChinh.item.hangHoa?.tenHangHoa}<br />
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Tồn trên hệ thống: {dieuChinh.item.soLuong.toLocaleString('vi-VN')} {dieuChinh.item.hangHoa?.donViTinh}</span>
            </p>
            <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.35rem' }}>Số lượng thực tế</label>
            <input className="form-input" type="number" min="0" step="any" value={dieuChinh.soLuong} disabled={dieuChinh.veKhong} aria-label="Số lượng thực tế"
              onChange={e => setDieuChinh({ ...dieuChinh, soLuong: e.target.value })} style={{ width: '100%', marginBottom: '1rem' }} />
            <label style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.35rem' }}>Lý do (bắt buộc)</label>
            <input className="form-input" value={dieuChinh.lyDo} maxLength={500} aria-label="Lý do điều chỉnh" placeholder="vd: Kiểm kê cuối tháng, hàng hỏng loại bỏ..."
              onChange={e => setDieuChinh({ ...dieuChinh, lyDo: e.target.value })} style={{ width: '100%', marginBottom: '0.75rem' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', margin: '0 0 1.25rem' }}>
              Hệ thống không sửa thẳng số tồn: phần chênh lệch được ghi thành phiếu Nhập khác / Xuất khác, xem lại được ở Thẻ kho.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button className="btn btn-secondary" onClick={() => setDieuChinh(null)}>Huỷ</button>
              <button className="btn btn-primary" onClick={luuDieuChinh} disabled={dangLuu}>{dangLuu ? 'Đang lưu...' : dieuChinh.veKhong ? 'Xoá tồn' : 'Lưu điều chỉnh'}</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default TonKhoPage;
