import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, Plus, Edit2, Trash2, ChevronLeft, ChevronRight, Upload, Download, X, CheckCircle, AlertCircle } from 'lucide-react';
import HangHoaModal from '../components/HangHoaModal';
import ImportExcelModal from '../components/ImportExcelModal';

// Cột file import danh mục (US-AD-07) — tiêu đề phải khớp file mẫu
const COT_HANG_HOA = [
  { khoa: 'maHangHoa', tieuDe: 'Mã hàng', batBuoc: true, ghiChu: 'Mã mới → thêm · mã đã có → cập nhật' },
  { khoa: 'tenHangHoa', tieuDe: 'Tên hàng hoá', batBuoc: true, ghiChu: 'Bắt buộc với mã mới' },
  { khoa: 'loaiHangHoa', tieuDe: 'Loại', batBuoc: true, ghiChu: 'Vật tư / Bán thành phẩm / Thành phẩm' },
  { khoa: 'donViTinh', tieuDe: 'ĐVT', batBuoc: true, ghiChu: 'Cái, Bộ, Met, kg…' },
  { khoa: 'quyCach', tieuDe: 'Quy cách' },
  { khoa: 'toSanXuat', tieuDe: 'Tổ sản xuất', ghiChu: 'Mã hoặc tên tổ' },
  { khoa: 'tonToiThieu', tieuDe: 'Tồn tối thiểu' },
  { khoa: 'giaVon', tieuDe: 'Giá vốn', ghiChu: 'Số liền, vd 15000' },
];
const DONG_MAU_HANG_HOA = [
  { maHangHoa: 'VT-0001', tenHangHoa: 'Simili màu vàng', loaiHangHoa: 'Vật tư', donViTinh: 'Met', quyCach: 'Khổ 1,4 m', tonToiThieu: 50, giaVon: 45000 },
  { maHangHoa: 'TP-0001', tenHangHoa: 'Lưng ghế 90 simili vàng', loaiHangHoa: 'Thành phẩm', donViTinh: 'Cái' },
];
import { API_BASE_URL } from '../services/api';
import { docBangGiaVon } from '../utils/docCSV';
import toast from 'react-hot-toast';

const PAGE_SIZE = 20;

const HangHoaPage = () => {
  const [hangHoas, setHangHoas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [importModal, setImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState(null); // { items, loiDong, loiFile } — đọc ở trình duyệt
  const [importKetQua, setImportKetQua] = useState(null);   // { message, updated, notFound, dongLoi } — máy chủ trả về
  const [importLoading, setImportLoading] = useState(false);
  const [moImportExcel, setMoImportExcel] = useState(false);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const isAdmin = userInfo?.vaiTro === 'ADMIN';

  useEffect(() => {
    fetchHangHoa(1);
  }, [filterType]);

  const fetchHangHoa = async (p = page) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: p, limit: PAGE_SIZE });
      if (search) params.append('keyword', search);
      if (filterType) params.append('loaiHangHoa', filterType);

      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      const res = await fetch(`${API_BASE_URL}/api/hanghoa?${params}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const json = await res.json();
      setHangHoas(json.data ?? json);
      if (json.pages !== undefined) {
        setTotalPages(json.pages);
        setTotal(json.total);
        setPage(json.page);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchHangHoa(1);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    fetchHangHoa(newPage);
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportKetQua(null);
      setImportPreview(docBangGiaVon(ev.target.result)); // bộ đọc CSV chuẩn RFC 4180 — utils/docCSV.js
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleImportConfirm = async () => {
    if (!importPreview?.items?.length) return;
    try {
      setImportLoading(true);
      const userInfo = JSON.parse(localStorage.getItem('userInfo'));
      // Gửi MỌI dòng kèm số dòng (kể cả dòng lỗi) → máy chủ kiểm lại và trả báo cáo đầy đủ, không dòng nào bị bỏ qua âm thầm
      const res = await fetch(`${API_BASE_URL}/api/hanghoa/import-gia`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ items: importPreview.items }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message);
        setImportKetQua(data);
        setImportPreview(null);
        fetchHangHoa(1);
      } else {
        toast.error(data.message || 'Lỗi import');
      }
    } catch (err) {
      toast.error('Lỗi kết nối server');
    } finally {
      setImportLoading(false);
    }
  };

  const downloadMauCSV = () => {
    // Ô có dấu phẩy phải bọc ngoặc kép — bộ đọc mới hiểu đúng (bộ đọc cũ tách thô theo dấu phẩy nên lệch cột)
    const csv = 'maHangHoa,giaVon,ghiChu\nVT001,15000,"Thép tấm, dày 2 mm"\nBTP001,0,Bán thành phẩm\nTP001,0,Thành phẩm\n';
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'mau_gia_von.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Bạn có chắc chắn muốn xoá hàng hoá này?')) {
      try {
        const userInfo = JSON.parse(localStorage.getItem('userInfo'));
        const res = await fetch(`${API_BASE_URL}/api/hanghoa/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${userInfo?.token}`
          }
        });
        if (res.ok) {
          toast.success('Đã xoá hàng hoá');
          fetchHangHoa();
        } else {
          const data = await res.json();
          toast.error(data.message || 'Lỗi khi xoá');
        }
      } catch (error) {
        toast.error('Lỗi kết nối server');
      }
    }
  };

  const getBadgeStyle = (type) => {
    switch(type) {
      case 'THANH_PHAM': return { bg: 'rgba(16, 185, 129, 0.2)', color: '#10b981' };
      case 'BAN_THANH_PHAM': return { bg: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6' };
      case 'VAT_TU': return { bg: 'rgba(148, 163, 184, 0.2)', color: '#94a3b8' };
      default: return { bg: 'rgba(255, 255, 255, 0.1)', color: 'white' };
    }
  };

  const getTypeName = (type) => {
    switch(type) {
      case 'THANH_PHAM': return 'Thành Phẩm';
      case 'BAN_THANH_PHAM': return 'Bán Thành Phẩm';
      case 'VAT_TU': return 'Vật Tư';
      default: return type;
    }
  }

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>Quản lý Danh mục Hàng Hoá</h2>
        {isAdmin && (
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              className="btn"
              onClick={() => { setImportPreview(null); setImportModal(true); }}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)' }}
            >
              <Upload size={18} /> Import Giá
            </button>
            <button className="btn" onClick={() => setMoImportExcel(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)' }}>
              <Upload size={18} /> Import Excel
            </button>
            <button
              className="btn btn-primary"
              onClick={openAddModal}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Plus size={18} /> Thêm mới
            </button>
          </div>
        )}
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px', marginBottom: '1.5rem' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1', minWidth: '250px' }}>
            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              placeholder="Tìm kiếm theo mã hoặc tên hàng hoá..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '0.75rem 1rem 0.75rem 2.5rem', borderRadius: '8px', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--glass-border)', color: 'white', outline: 'none' }}
            />
          </div>
          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value)}
            style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#1e293b', border: '1px solid var(--glass-border)', color: 'white', outline: 'none', cursor: 'pointer' }}
          >
            <option value="">Tất cả phân loại</option>
            <option value="THANH_PHAM">Thành Phẩm</option>
            <option value="BAN_THANH_PHAM">Bán Thành Phẩm</option>
            <option value="VAT_TU">Vật Tư</option>
          </select>
          <button type="submit" className="btn" style={{ background: 'var(--glass-border)' }}>Lọc</button>
        </form>
      </div>

      <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Mã Hàng</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Tên Hàng Hoá</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Phân Loại</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600 }}>ĐVT</th>
                <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600, textAlign: 'right' }}>Tồn T.Thiểu</th>
                {isAdmin && <th style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)', fontWeight: 600, textAlign: 'right' }}>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải dữ liệu...</td>
                </tr>
              ) : hangHoas.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không tìm thấy hàng hoá nào.</td>
                </tr>
              ) : (
                hangHoas.map((item) => {
                  const badge = getBadgeStyle(item.loaiHangHoa);
                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--glass-border)', transition: 'background 0.2s' }} className="table-row-hover">
                      <td style={{ padding: '1rem 1.5rem', fontWeight: 500 }}>{item.maHangHoa}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>{item.tenHangHoa}</td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <span style={{ 
                          background: badge.bg, 
                          color: badge.color, 
                          padding: '0.25rem 0.75rem', 
                          borderRadius: '99px', 
                          fontSize: '0.875rem',
                          fontWeight: 500,
                          display: 'inline-block'
                        }}>
                          {getTypeName(item.loaiHangHoa)}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--text-secondary)' }}>{item.donViTinh}</td>
                      <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                        {item.tonToiThieu > 0
                          ? <span style={{ fontWeight: 600, color: '#f59e0b' }}>{item.tonToiThieu}</span>
                          : <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>—</span>
                        }
                      </td>
                      {isAdmin && (
                        <td style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>
                          <button 
                            onClick={() => openEditModal(item)}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', marginRight: '1rem' }} 
                            title="Sửa"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(item.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }} 
                            title="Xóa"
                          >
                            <Trash2 size={18} />
                          </button>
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
      
      {/* Thêm CSS cho hover row trực tiếp ở đây hoặc index.css đều được */}
      <style>{`
        .table-row-hover:hover {
          background: rgba(255, 255, 255, 0.03);
        }
      `}</style>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', padding: '0 0.5rem' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Hiển thị {hangHoas.length} / {total} hàng hoá
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page <= 1}
              className="btn"
              style={{ padding: '0.4rem 0.75rem', opacity: page <= 1 ? 0.4 : 1 }}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.875rem', minWidth: '80px', textAlign: 'center' }}>
              Trang {page} / {totalPages}
            </span>
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page >= totalPages}
              className="btn"
              style={{ padding: '0.4rem 0.75rem', opacity: page >= totalPages ? 0.4 : 1 }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      <HangHoaModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => fetchHangHoa(page)}
        initialData={editingItem}
      />

      {importModal && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ width: '100%', maxWidth: '520px', borderRadius: '12px', background: 'var(--glass-bg)', backdropFilter: 'blur(12px)', border: '1px solid var(--glass-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.4)' }}>
            <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Import Giá Vốn từ CSV</h3>
              <button type="button" onClick={() => { setImportModal(false); setImportPreview(null); setImportKetQua(null); }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
            </div>
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {importKetQua ? (
                <>
                  {/* Báo cáo của MÁY CHỦ sau khi ghi (US-AD-04 AC2, AC5) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981' }}>
                    <CheckCircle size={18} /> <strong>{importKetQua.message}</strong>
                  </div>
                  {importKetQua.notFound?.length > 0 && (
                    <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '8px', padding: '0.75rem 1rem', color: '#f59e0b', fontSize: '0.85rem' }}>
                      Không tìm thấy {importKetQua.notFound.length} mã: {importKetQua.notFound.join(', ')}
                    </div>
                  )}
                  {importKetQua.dongLoi?.length > 0 && (
                    <div style={{ maxHeight: '220px', overflowY: 'auto', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '0.75rem 1rem' }}>
                      <div style={{ color: '#ef4444', fontWeight: 600, marginBottom: '0.4rem' }}>{importKetQua.dongLoi.length} dòng lỗi — không được ghi:</div>
                      {importKetQua.dongLoi.map((l) => (
                        <div key={l.dong} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontSize: '0.85rem' }}>
                          <AlertCircle size={14} /> Dòng {l.dong}{l.ma ? ` (${l.ma})` : ''}: {l.lyDo}
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="button" onClick={() => { setImportModal(false); setImportKetQua(null); }} className="btn">Đóng</button>
                </>
              ) : !importPreview ? (
                <>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
                    File CSV cần có 2 cột bắt buộc: <strong>maHangHoa</strong> và <strong>giaVon</strong>. Cột ghiChu tùy chọn.
                  </p>
                  <div style={{ background: 'rgba(0,0,0,0.25)', borderRadius: '8px', padding: '0.75rem 1rem', fontFamily: 'monospace', fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.8 }}>
                    <div>maHangHoa,giaVon,ghiChu</div>
                    <div>VT001,15000,"Thép tấm, dày 2 mm"</div>
                    <div>VT002,8500,Ốc vít</div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button type="button" onClick={downloadMauCSV} className="btn" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, justifyContent: 'center', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)' }}>
                      <Download size={16} /> Tải file mẫu
                    </button>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, justifyContent: 'center', cursor: 'pointer', background: 'var(--accent-primary)', color: 'white', padding: '0.6rem 1rem', borderRadius: '8px', fontWeight: 500, fontSize: '0.9rem' }}>
                      <Upload size={16} /> Chọn file CSV
                      <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleFileSelect} />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  {/* Xem trước ở trình duyệt — máy chủ sẽ kiểm lại từng dòng khi ghi */}
                  {(importPreview.loiFile || importPreview.loiDong?.length > 0) && (
                    <div style={{ maxHeight: '160px', overflowY: 'auto', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '0.75rem 1rem' }}>
                      {importPreview.loiFile && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontSize: '0.85rem' }}><AlertCircle size={14} /> {importPreview.loiFile}</div>
                      )}
                      {importPreview.loiDong?.map((l) => (
                        <div key={l.dong} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontSize: '0.85rem' }}>
                          <AlertCircle size={14} /> Dòng {l.dong}{l.ma ? ` (${l.ma})` : ''}: {l.lyDo}
                        </div>
                      ))}
                    </div>
                  )}
                  {importPreview.items?.length > 0 ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981' }}>
                        <CheckCircle size={18} />
                        <span>
                          Đọc được <strong>{importPreview.items.length}</strong> dòng
                          {importPreview.loiDong?.length > 0 && <> — <strong style={{ color: '#ef4444' }}>{importPreview.loiDong.length}</strong> dòng lỗi sẽ được báo lại, không ghi</>}
                        </span>
                      </div>
                      <div style={{ maxHeight: '200px', overflowY: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', padding: '0.5rem' }}>
                        <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ color: 'var(--text-secondary)' }}>
                              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Dòng</th>
                              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'left' }}>Mã Hàng</th>
                              <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>Giá Vốn (đ)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {importPreview.items.slice(0, 50).map((it) => {
                              const loi = importPreview.loiDong?.some((l) => l.dong === it.dong);
                              return (
                                <tr key={it.dong} style={{ borderTop: '1px solid var(--glass-border)', color: loi ? '#ef4444' : undefined }}>
                                  <td style={{ padding: '0.4rem 0.5rem', color: 'var(--text-secondary)' }}>{it.dong}</td>
                                  <td style={{ padding: '0.4rem 0.5rem' }}>{it.maHangHoa || '—'}</td>
                                  <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', fontWeight: 600 }}>
                                    {loi ? it.giaVon || '—' : Number(it.giaVon).toLocaleString('vi-VN')}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                        {importPreview.items.length > 50 && <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.75rem', margin: '0.5rem 0 0' }}>... và {importPreview.items.length - 50} dòng khác</p>}
                      </div>
                      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <button type="button" onClick={() => setImportPreview(null)} className="btn" style={{ flex: 1, background: 'transparent', border: '1px solid var(--glass-border)' }}>Chọn file khác</button>
                        <button type="button" onClick={handleImportConfirm} disabled={importLoading} className="btn" style={{ flex: 1, background: '#f59e0b', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                          <Upload size={16} /> {importLoading ? 'Đang import...' : 'Xác nhận Import'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1rem' }}>Không có dữ liệu hợp lệ.</div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
      {moImportExcel && (
        <ImportExcelModal
          tieuDe="Import danh mục hàng hoá từ Excel"
          moTa="Mỗi dòng một mã hàng. Mã chưa có sẽ được thêm mới; mã đã có sẽ được cập nhật (ô để trống giữ nguyên giá trị cũ). Không đổi được mã hàng."
          cot={COT_HANG_HOA} duongDan="/api/hanghoa/import" tenFileMau="mau_danh_muc_hang_hoa.xlsx" dongMau={DONG_MAU_HANG_HOA}
          onXong={() => fetchHangHoa(1)} onDong={() => setMoImportExcel(false)}
        />
      )}
    </div>
  );
};

export default HangHoaPage;
