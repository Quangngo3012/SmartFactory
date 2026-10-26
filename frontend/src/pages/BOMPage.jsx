import React, { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { Layers, ChevronRight, ChevronDown, Package, Save, Printer, Upload, FileDown, Search, GitBranch, List, ChevronsDown, ChevronsUp } from 'lucide-react';
import BOMModal from '../components/BOMModal';
import { API_BASE_URL } from '../services/api';

const LOAI_LABEL = {
  THANH_PHAM:    { label: 'Thành phẩm',      color: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
  BAN_THANH_PHAM:{ label: 'Bán thành phẩm',  color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  VAT_TU:        { label: 'Vật tư',           color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
};

// Màu nền xen kẽ theo cấp độ trong cây BOM
const LEVEL_BG = [
  'transparent',
  'rgba(245,158,11,0.04)',
  'rgba(59,130,246,0.04)',
  'rgba(16,185,129,0.04)',
];

const LEVEL_INDENT = 24; // px thụt lề mỗi cấp

const BOMPage = () => {
  const [boms, setBoms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBOM, setSelectedBOM] = useState(null);
  const [editableItems, setEditableItems] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState(new Set());
  const [viewMode, setViewMode] = useState('tree'); // 'tree' | 'edit'
  const fileInputRef = useRef(null);
  const [bomSearchTerm, setBomSearchTerm] = useState('');

  // Map maHangHoa → BOM document để tra nhanh "component này có BOM không"
  const bomByMaHH = React.useMemo(() => {
    const m = new Map();
    boms.forEach(b => { if (b.thanhPhamId?.maHangHoa) m.set(b.thanhPhamId.maHangHoa, b); });
    return m;
  }, [boms]);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const hasEditPermission = ['ADMIN', 'QUAN_DOC'].includes(userInfo?.vaiTro);

  useEffect(() => {
    fetchBOMs();
  }, []);

  const fetchBOMs = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/bom`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      setBoms(data);
      if (data.length > 0) {
        setSelectedBOM(data[0]);
        setEditableItems(data[0].danhSachVatTu || []);
      }
    } catch (error) {
      console.error('Error fetching BOMs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  const downloadBOMTemplate = () => {
    const csvContent = [
      "﻿MaThanhPham,MaVatTu,SoLuong,HaoHut",
      "# --- Cap 1: BOM cua Thanh Pham chinh ---",
      "GHE01,KHUNG01,1,0",
      "GHE01,DEM01,1,2",
      "GHE01,OC01,8,5",
      "# --- Cap 2: BOM cua Ban thanh pham KHUNG01 (phan nhanh) ---",
      "KHUNG01,SAT01,2,3",
      "KHUNG01,DINH01,50,10",
    ].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "mau_nhap_dinh_muc_BOM.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportBOMCSV = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      const lines = text.split('\n').filter(l => l.trim() && !l.trim().startsWith('#'));
      if (lines.length < 2) { toast.error('File không chứa dữ liệu'); return; }
      const headerLine = lines[0].trim();
      const headers = headerLine.includes(';') ? headerLine.split(';') : headerLine.split(',');
      const idxTP = headers.findIndex(h => h.trim().toLowerCase().includes('mathanhpham'));
      const idxVT = headers.findIndex(h => h.trim().toLowerCase().includes('mavattu'));
      const idxSL = headers.findIndex(h => h.trim().toLowerCase().includes('soluong'));
      const idxHH = headers.findIndex(h => h.trim().toLowerCase().includes('haohut'));
      if (idxTP === -1 || idxVT === -1 || idxSL === -1) {
        toast.error('File thiếu cột "MaThanhPham", "MaVatTu" hoặc "SoLuong"'); return;
      }
      const items = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        const parts = headerLine.includes(';') ? line.split(';') : line.split(',');
        if (parts[idxTP] && parts[idxVT]) {
          items.push({
            maThanhPham: parts[idxTP].trim(),
            maVatTu: parts[idxVT].trim(),
            soLuong: Number(parts[idxSL]?.trim() || 0),
            haoHut: Number(idxHH !== -1 && parts[idxHH] ? parts[idxHH].trim() : 0)
          });
        }
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/bom/import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
          body: JSON.stringify({ items })
        });
        const data = await res.json();
        if (res.ok) { toast.success(data.message); fetchBOMs(); }
        else toast.error(data.message || 'Lỗi khi nhập dữ liệu');
      } catch (err) {
        toast.error('Lỗi kết nối server');
      } finally {
        setLoading(false);
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleSelectBOM = (bom) => {
    setSelectedBOM(bom);
    setEditableItems(bom.danhSachVatTu || []);
    setExpandedNodes(new Set()); // reset cây khi đổi BOM
    setViewMode('tree');
  };

  const handleUpdateLocalQty = (idx, field, value) => {
    if (!hasEditPermission) return;
    const newItems = [...editableItems];
    newItems[idx] = { ...newItems[idx], [field]: Number(value) };
    setEditableItems(newItems);
  };

  const handleSaveChanges = async () => {
    if (!selectedBOM || !hasEditPermission) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/bom`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({
          thanhPhamId: selectedBOM.thanhPhamId?._id,
          danhSachVatTu: editableItems.map(item => ({
            vatTuId: item.vatTuId?._id || item.vatTuId,
            soLuong: item.soLuong,
            haoHut_PhanTram: item.haoHut_PhanTram
          }))
        })
      });
      if (res.ok) {
        toast.success('Đã cập nhật định mức BOM thành công');
        fetchBOMs();
      } else {
        const data = await res.json();
        toast.error(data.message || 'Lỗi khi cập nhật');
      }
    } catch (err) {
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  // ── Tree helpers ──────────────────────────────────────────────────────────

  const toggleExpand = (ma) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(ma)) next.delete(ma);
      else next.add(ma);
      return next;
    });
  };

  // Thu thập tất cả mã BTP có BOM con (đệ quy, chống vòng lặp)
  const collectAllBTP = (items, visited = new Set()) => {
    const result = new Set();
    items.forEach(item => {
      const ma = item.vatTuId?.maHangHoa;
      const childBOM = bomByMaHH.get(ma);
      if (item.vatTuId?.loaiHangHoa === 'BAN_THANH_PHAM' && childBOM && !visited.has(ma)) {
        result.add(ma);
        const sub = collectAllBTP(childBOM.danhSachVatTu || [], new Set(visited).add(ma));
        sub.forEach(x => result.add(x));
      }
    });
    return result;
  };

  const expandAll = () => setExpandedNodes(collectAllBTP(editableItems));
  const collapseAll = () => setExpandedNodes(new Set());

  // Xây danh sách phẳng từ cây BOM để render bảng
  const buildTreeRows = (items, level = 0, visited = new Set()) => {
    const rows = [];
    for (const item of items) {
      const ma = item.vatTuId?.maHangHoa;
      const childBOM = bomByMaHH.get(ma);
      const isBTP = item.vatTuId?.loaiHangHoa === 'BAN_THANH_PHAM' && !!childBOM && !visited.has(ma);
      const isExpanded = expandedNodes.has(ma);
      rows.push({ item, level, isBTP, isExpanded, ma });
      if (isBTP && isExpanded) {
        rows.push(...buildTreeRows(childBOM.danhSachVatTu || [], level + 1, new Set(visited).add(ma)));
      }
    }
    return rows;
  };

  const hasBTP = collectAllBTP(editableItems).size > 0;

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header toolbar */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>Cấu trúc Định Mức BOM</h2>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".csv" onChange={handleImportBOMCSV} />
          {hasEditPermission && (
            <>
              <button className="btn btn-secondary" onClick={downloadBOMTemplate} title="Tải file mẫu BOM">
                <FileDown size={18} /> Mẫu BOM
              </button>
              <button className="btn btn-secondary" onClick={() => fileInputRef.current.click()}>
                <Upload size={18} /> Nhập BOM từ CSV
              </button>
              <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Layers size={18} /> Khai báo mới
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flex: 1, minHeight: 0 }}>
        {/* ── Cột trái: Danh sách BOM ── */}
        <div className="glass-panel no-print" style={{ width: '350px', borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>Thành Phẩm ({boms.length})</h3>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Tìm mã hoặc tên thành phẩm..."
                value={bomSearchTerm}
                onChange={(e) => setBomSearchTerm(e.target.value)}
                style={{ paddingLeft: '2.25rem', fontSize: '0.85rem', padding: '0.5rem 0.75rem 0.5rem 2.25rem' }}
              />
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</div>
            ) : (
              (() => {
                const filtered = boms.filter(bom => {
                  if (!bomSearchTerm.trim()) return true;
                  const kw = bomSearchTerm.toLowerCase();
                  return (bom.thanhPhamId?.maHangHoa || '').toLowerCase().includes(kw)
                    || (bom.thanhPhamId?.tenHangHoa || '').toLowerCase().includes(kw);
                });
                if (filtered.length === 0) return (
                  <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không tìm thấy kết quả</div>
                );
                const groups = [
                  { key: 'THANH_PHAM',     items: filtered.filter(b => b.thanhPhamId?.loaiHangHoa === 'THANH_PHAM') },
                  { key: 'BAN_THANH_PHAM', items: filtered.filter(b => b.thanhPhamId?.loaiHangHoa === 'BAN_THANH_PHAM') },
                  { key: 'other',           items: filtered.filter(b => !['THANH_PHAM','BAN_THANH_PHAM'].includes(b.thanhPhamId?.loaiHangHoa)) },
                ].filter(g => g.items.length > 0);

                return groups.map(group => (
                  <div key={group.key}>
                    <div style={{
                      padding: '0.4rem 1.5rem', fontSize: '0.72rem', fontWeight: 700,
                      letterSpacing: '0.08em', textTransform: 'uppercase',
                      color: LOAI_LABEL[group.key]?.color ?? 'var(--text-secondary)',
                      background: LOAI_LABEL[group.key]?.bg ?? 'rgba(255,255,255,0.03)',
                      borderBottom: '1px solid var(--glass-border)',
                      position: 'sticky', top: 0, zIndex: 1,
                    }}>
                      {LOAI_LABEL[group.key]?.label ?? 'Khác'} ({group.items.length})
                    </div>
                    {group.items.map(bom => (
                      <div key={bom._id} onClick={() => handleSelectBOM(bom)}
                        style={{
                          padding: '0.75rem 1.5rem', borderBottom: '1px solid var(--glass-border)',
                          cursor: 'pointer',
                          background: selectedBOM?._id === bom._id ? 'rgba(59,130,246,0.1)' : 'transparent',
                          borderLeft: selectedBOM?._id === bom._id ? '3px solid var(--accent-primary)' : '3px solid transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          transition: 'all 0.2s',
                        }}
                        className="table-row-hover"
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, marginBottom: '0.2rem', fontSize: '0.9rem' }}>{bom.thanhPhamId?.maHangHoa}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} className="truncate">{bom.thanhPhamId?.tenHangHoa}</div>
                        </div>
                        <ChevronRight size={16} color="var(--text-secondary)" style={{ flexShrink: 0 }} />
                      </div>
                    ))}
                  </div>
                ));
              })()
            )}
          </div>
        </div>

        {/* ── Cột phải: Chi tiết BOM ── */}
        <div className="glass-panel" style={{ flex: 1, borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selectedBOM ? (
            <>
              {/* Header panel phải */}
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--accent-primary)' }}>
                    [{selectedBOM.thanhPhamId?.maHangHoa}] {selectedBOM.thanhPhamId?.tenHangHoa}
                  </h3>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <span>ĐVT: {selectedBOM.thanhPhamId?.donViTinh}</span>
                    <span style={{ padding: '0.1rem 0.5rem', background: 'rgba(16,185,129,0.2)', color: '#10b981', borderRadius: '4px' }}>
                      {selectedBOM.trangThai}
                    </span>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                      {editableItems.length} vật tư cấp 1
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }} className="no-print">
                  {/* Toggle tree / edit */}
                  <div style={{ display: 'flex', border: '1px solid var(--glass-border)', borderRadius: '8px', overflow: 'hidden' }}>
                    <button
                      onClick={() => setViewMode('tree')}
                      title="Xem cây BOM"
                      style={{
                        padding: '0.4rem 0.75rem', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem',
                        background: viewMode === 'tree' ? 'var(--accent-primary)' : 'transparent',
                        color: viewMode === 'tree' ? '#fff' : 'var(--text-secondary)',
                        transition: 'all 0.15s',
                      }}
                    >
                      <GitBranch size={14} /> Cây BOM
                    </button>
                    <button
                      onClick={() => setViewMode('edit')}
                      title="Chỉnh sửa định mức"
                      style={{
                        padding: '0.4rem 0.75rem', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem',
                        background: viewMode === 'edit' ? 'var(--accent-primary)' : 'transparent',
                        color: viewMode === 'edit' ? '#fff' : 'var(--text-secondary)',
                        transition: 'all 0.15s',
                      }}
                    >
                      <List size={14} /> Chỉnh sửa
                    </button>
                  </div>

                  {/* Mở rộng / Thu gọn tất cả (chỉ hiện khi ở tree mode và có BTP) */}
                  {viewMode === 'tree' && hasBTP && (
                    <>
                      <button className="btn btn-secondary" onClick={expandAll} title="Mở rộng tất cả" style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <ChevronsDown size={15} /> Mở rộng
                      </button>
                      <button className="btn btn-secondary" onClick={collapseAll} title="Thu gọn tất cả" style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <ChevronsUp size={15} /> Thu gọn
                      </button>
                    </>
                  )}

                  <button className="btn btn-secondary" onClick={handlePrint} style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}>
                    <Printer size={16} />
                  </button>
                  {hasEditPermission && viewMode === 'edit' && (
                    <button className="btn btn-primary" onClick={handleSaveChanges} disabled={loading} style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}>
                      <Save size={16} /> {loading ? 'Đang lưu...' : 'Lưu'}
                    </button>
                  )}
                </div>
              </div>

              {/* Nội dung chính */}
              <div style={{ flex: 1, overflowY: 'auto' }}>

                {/* ──────────── CHẾ ĐỘ CÂY BOM ──────────── */}
                {viewMode === 'tree' && (
                  <div className="table-wrap">
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
                          <th style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Mã Vật Tư</th>
                          <th style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600 }}>Tên Vật Tư</th>
                          <th style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600, width: '70px' }}>ĐVT</th>
                          <th style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600, textAlign: 'right', width: '110px' }}>Số lượng</th>
                          <th style={{ padding: '0.7rem 1rem', color: 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 600, textAlign: 'right', width: '100px' }}>Hao hụt (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {buildTreeRows(editableItems).map((row, idx) => {
                          const { item, level, isBTP, isExpanded, ma } = row;
                          const loai = item.vatTuId?.loaiHangHoa;
                          const loaiInfo = LOAI_LABEL[loai];
                          const bg = LEVEL_BG[Math.min(level, LEVEL_BG.length - 1)];
                          const indent = level * LEVEL_INDENT;

                          return (
                            <tr key={`${ma}-${idx}`}
                              style={{
                                borderBottom: '1px solid rgba(255,255,255,0.04)',
                                background: bg,
                                transition: 'background 0.15s',
                              }}
                            >
                              {/* Mã VT + indent + expand button */}
                              <td style={{ padding: '0.6rem 1rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', paddingLeft: `${indent}px` }}>
                                  {level > 0 && (
                                    <span style={{
                                      display: 'inline-block', width: '16px', height: '1px',
                                      background: 'var(--glass-border)', marginRight: '6px', flexShrink: 0,
                                    }} />
                                  )}
                                  {isBTP ? (
                                    <button
                                      onClick={() => toggleExpand(ma)}
                                      style={{
                                        background: 'none', border: 'none', cursor: 'pointer',
                                        color: LOAI_LABEL.BAN_THANH_PHAM.color,
                                        fontWeight: 700, padding: 0,
                                        display: 'flex', alignItems: 'center', gap: '4px',
                                        fontSize: 'inherit',
                                      }}
                                      title={isExpanded ? 'Thu gọn' : 'Mở rộng BOM của BTP này'}
                                    >
                                      {isExpanded
                                        ? <ChevronDown size={14} style={{ flexShrink: 0 }} />
                                        : <ChevronRight size={14} style={{ flexShrink: 0 }} />}
                                      {ma}
                                    </button>
                                  ) : (
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{
                                        width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
                                        background: level > 0 ? 'var(--text-secondary)' : 'var(--accent-primary)',
                                        opacity: level > 0 ? 0.5 : 1,
                                      }} />
                                      {ma}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Tên + badge loại */}
                              <td style={{ padding: '0.6rem 1rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <span style={{
                                    color: level === 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                                    fontWeight: isBTP ? 600 : 400,
                                  }}>
                                    {item.vatTuId?.tenHangHoa}
                                  </span>
                                  {loaiInfo && (
                                    <span style={{
                                      fontSize: '0.68rem', fontWeight: 600, padding: '0.1rem 0.4rem',
                                      borderRadius: '4px', color: loaiInfo.color, background: loaiInfo.bg,
                                      whiteSpace: 'nowrap', flexShrink: 0,
                                    }}>
                                      {loaiInfo.label}
                                    </span>
                                  )}
                                  {isBTP && !isExpanded && (
                                    <span style={{ fontSize: '0.68rem', color: LOAI_LABEL.BAN_THANH_PHAM.color, opacity: 0.7 }}>
                                      ▶ có BOM con
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* ĐVT */}
                              <td style={{ padding: '0.6rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                {item.vatTuId?.donViTinh}
                              </td>

                              {/* Số lượng */}
                              <td style={{ padding: '0.6rem 1rem', textAlign: 'right' }}>
                                <span style={{
                                  fontWeight: 600,
                                  color: level === 0 ? 'var(--accent-primary)' : '#f59e0b',
                                  fontSize: '0.9rem',
                                }}>
                                  {Number(item.soLuong).toLocaleString('vi-VN')}
                                </span>
                              </td>

                              {/* Hao hụt */}
                              <td style={{ padding: '0.6rem 1rem', textAlign: 'right', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                {Number(item.haoHut_PhanTram || 0).toLocaleString('vi-VN')}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    {/* Legend cấp độ */}
                    {hasBTP && (
                      <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--glass-border)', display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          <span style={{ color: '#f59e0b', fontWeight: 600 }}>▶ Bán thành phẩm:</span> click để mở/đóng BOM con
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Số lượng <span style={{ color: 'var(--accent-primary)' }}>xanh</span> = cấp 1 &nbsp;|&nbsp;
                          <span style={{ color: '#f59e0b' }}>vàng</span> = cấp sâu hơn
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* ──────────── CHẾ ĐỘ CHỈNH SỬA ──────────── */}
                {viewMode === 'edit' && (
                  <div>
                    <div style={{ padding: '0.75rem 1.5rem', background: 'rgba(59,130,246,0.06)', borderBottom: '1px solid var(--glass-border)', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Package size={14} />
                      Chỉnh sửa định mức cấp 1 — chỉ hiển thị vật tư trực tiếp của thành phẩm đang chọn
                    </div>
                    <div className="table-wrap">
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                            <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>Mã Vật Tư</th>
                            <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>Tên Vật Tư</th>
                            <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>ĐVT</th>
                            <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Số lượng</th>
                            <th style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Hao hụt (%)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {editableItems.map((vt, idx) => {
                            const ma = vt.vatTuId?.maHangHoa;
                            const loai = vt.vatTuId?.loaiHangHoa;
                            const childBOM = bomByMaHH.get(ma);
                            const isBTP = loai === 'BAN_THANH_PHAM' && !!childBOM;
                            const loaiInfo = LOAI_LABEL[loai];
                            return (
                              <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                <td style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>
                                  {isBTP ? (
                                    <span style={{ color: LOAI_LABEL.BAN_THANH_PHAM.color, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <GitBranch size={14} /> {ma}
                                    </span>
                                  ) : ma}
                                </td>
                                <td style={{ padding: '0.75rem 1rem' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span>{vt.vatTuId?.tenHangHoa}</span>
                                    {loaiInfo && (
                                      <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.4rem', borderRadius: '4px', color: loaiInfo.color, background: loaiInfo.bg, whiteSpace: 'nowrap', flexShrink: 0 }}>
                                        {loaiInfo.label}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td style={{ padding: '0.75rem 1rem', color: 'var(--text-secondary)' }}>{vt.vatTuId?.donViTinh}</td>
                                <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                                  {hasEditPermission ? (
                                    <input type="number" className="input-field" value={vt.soLuong}
                                      onChange={(e) => handleUpdateLocalQty(idx, 'soLuong', e.target.value)}
                                      style={{ width: '80px', textAlign: 'right', padding: '0.25rem 0.5rem', border: '1px solid var(--accent-primary)', background: 'rgba(59,130,246,0.05)', color: 'white' }}
                                    />
                                  ) : (
                                    <span style={{ fontWeight: 'bold', color: 'var(--accent-primary)' }}>{vt.soLuong}</span>
                                  )}
                                </td>
                                <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                                  {hasEditPermission ? (
                                    <input type="number" className="input-field" value={vt.haoHut_PhanTram}
                                      onChange={(e) => handleUpdateLocalQty(idx, 'haoHut_PhanTram', e.target.value)}
                                      style={{ width: '80px', textAlign: 'right', padding: '0.25rem 0.5rem', border: '1px solid var(--accent-primary)', background: 'rgba(59,130,246,0.05)', color: 'white' }}
                                    />
                                  ) : (
                                    <span>{vt.haoHut_PhanTram}</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexDirection: 'column', gap: '1rem' }}>
              <Layers size={48} opacity={0.5} />
              <p>Chọn một Thành phẩm bên trái để xem công thức BOM</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .truncate {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 250px;
        }
        .table-wrap tr:hover {
          background: rgba(255,255,255,0.03) !important;
        }
      `}</style>

      <BOMModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={fetchBOMs}
      />
    </div>
  );
};

export default BOMPage;
