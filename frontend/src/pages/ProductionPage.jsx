import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { ClipboardList, PlusCircle, CheckCircle, Trash2, Calculator, Save, AlertCircle, Printer, Search, Pencil, Eye, X, ArrowLeft, Zap, ChevronRight, BarChart2 } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

// Danh sách Tổ Sản Xuất sẽ lấy từ API

// GET /api/khsx/tong-hop-vat-tu là phần MỞ RỘNG của MOD-3, làm sau F3.5 nếu còn thời gian (SRS mục 0.4) → tạm ẩn tab
const CO_TONG_HOP_VAT_TU = false;

// Hiển thị số theo kiểu VN, bỏ phần lẻ thừa (BOM có thể ra 1,2 m hoặc 0,5 kg)
const fmtSo = (n) => {
  const v = Number(n || 0);
  return v.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
};

// Tìm không dấu: "lung ghe" khớp "Lưng ghế"
const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const SO_GOI_Y = 8;

const ProductionPage = () => {
  const [activeTab, setActiveTab] = useState('LIST'); // LIST, CREATE, DETAIL, LENH_SX, TONG_HOP

  // ── Tab Tổng Hợp Vật Tư ──────────────────────────────────────────────
  const [tongHop, setTongHop] = useState(null);
  const [tongHopLoading, setTongHopLoading] = useState(false);
  const [tongHopGomChoDuyet, setTongHopGomChoDuyet] = useState(false);
  const [tongHopChiThieu, setTongHopChiThieu] = useState(false);
  const [tongHopMoRong, setTongHopMoRong] = useState(null); // id vật tư đang mở chi tiết
  const [tongHopGocNhin, setTongHopGocNhin] = useState('VAT_TU'); // VAT_TU | KE_HOACH
  const [tongHopKHMoRong, setTongHopKHMoRong] = useState(null); // id kế hoạch đang mở chi tiết
  const [khsxList, setKhsxList] = useState([]);
  const [hangHoaList, setHangHoaList] = useState([]);
  const [toSanXuatListGlobal, setToSanXuatListGlobal] = useState([]);
  const [congTy, setCongTy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [khsxSearchTerm, setKhsxSearchTerm] = useState('');
  
  // Lọc sản phẩm trong Form
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('ALL'); // ALL, THANH_PHAM, BAN_THANH_PHAM
  const [goiYMo, setGoiYMo] = useState(false);   // danh sách gợi ý dưới ô tìm nhanh
  const [goiYTro, setGoiYTro] = useState(0);     // dòng gợi ý đang trỏ (phím ↑ ↓)

  // Form Lập KHSX
  const [selectedTPs, setSelectedTPs] = useState([]);
  const [bocTachResult, setBocTachResult] = useState(null);
  const [bocTachCapMot, setBocTachCapMot] = useState(true); // true = chỉ cấp 1 (mục chính); false = nổ hết tới NVL
  const [editingKHSXId, setEditingKHSXId] = useState(null);
  const [toSanXuatId, setToSanXuatId] = useState(''); // S4 — id tổ (chuỗi cho ô chọn)

  // Xem chi tiết KHSX
  const [selectedKHSX, setSelectedKHSX] = useState(null);

  // Lệnh Sản Xuất states
  const [lenhList, setLenhList] = useState([]);
  const [lenhLoading, setLenhLoading] = useState(false);
  const [lenhFilterTrang, setLenhFilterTrang] = useState('');
  const [showTaoLenh, setShowTaoLenh] = useState(false);
  const [lenhDangSua, setLenhDangSua] = useState(null); // lệnh đang sửa trong form phát lệnh (null = phát mới) — US-QD-04 AC5–AC7
  const [lenhForm, setLenhForm] = useState({ keHoachId: '', toSanXuatId: '', ngayYeuCau: '', ghiChu: '', danhSachSanPham: [] });
  const [approvedKhsxList, setApprovedKhsxList] = useState([]);
  const [selectedLenh, setSelectedLenh] = useState(null); // for detail/progress modal
  const [tienDoEdit, setTienDoEdit] = useState({}); // { [sanPhamId]: soLuongDaLam }
  const [tienDoLoading, setTienDoLoading] = useState(false);

  const userInfo = JSON.parse(localStorage.getItem('userInfo'));
  const hasCreatePermission = ['ADMIN', 'QUAN_DOC'].includes(userInfo?.vaiTro);

  useEffect(() => {
    fetchHangHoa();
    fetchKHSXList();
    fetchCatalogs();
    fetchLenhList();
  }, []);

  useEffect(() => {
    fetchLenhList();
  }, [lenhFilterTrang]);

  const fetchCatalogs = async () => {
    try {
      const hdrs = { 'Authorization': `Bearer ${userInfo?.token}` };
      const [resTo, resCT] = await Promise.all([
        fetch(`${API_BASE_URL}/api/tosanxuat`, { headers: hdrs }),
        fetch(`${API_BASE_URL}/api/cauhinh`, { headers: hdrs }),
      ]);
      if (resTo.ok) setToSanXuatListGlobal(await resTo.json());
      if (resCT.ok) setCongTy(await resCT.json());
    } catch (error) { console.error('Lỗi lấy danh mục', error); }
  };

  useEffect(() => {
    if (activeTab === 'CREATE' && selectedTPs.length === 0 && hasCreatePermission) {
      addThanhPhamRow();
    }
  }, [activeTab, selectedTPs.length, hasCreatePermission]);

  const fetchHangHoa = async () => {
    try {
      setLoading(true);
      const bomRes = await fetch(`${API_BASE_URL}/api/bom`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const bomData = await bomRes.json();
      const coBOM = new Set(bomData.map(b => b.thanhPhamId));

      const hhRes = await fetch(`${API_BASE_URL}/api/hanghoa`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const hhData = await hhRes.json();
      const produceableItems = hhData.filter(h => coBOM.has(h.id));
      setHangHoaList(produceableItems);
    } catch (error) {
      console.error('Lỗi fetchHangHoa:', error);
      setErrorMsg('Không thể tải danh sách thành phẩm');
    } finally {
      setLoading(false);
    }
  };

  const fetchKHSXList = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/khsx`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      const data = await res.json();
      setKhsxList(data);
    } catch (error) {
      console.error(error);
    }
  };

  const addThanhPhamRow = () => {
    setSelectedTPs([...selectedTPs, { id: Date.now(), thanhPhamId: '', soLuong: 1 }]);
  };

  const removeThanhPhamRow = (id) => {
    setSelectedTPs(selectedTPs.filter(t => t.id !== id));
  };

  const handleTPChange = (id, field, value) => {
    const updated = selectedTPs.map(t => {
      if (t.id === id) {
        return { ...t, [field]: value };
      }
      return t;
    });
    setSelectedTPs(updated);
  };

  // Dòng hợp lệ của form → đúng dạng API (select trả chuỗi, API nhận số)
  const danhSachGui = () => selectedTPs
    .filter(t => t.thanhPhamId && t.soLuong > 0)
    .map(t => ({ thanhPhamId: Number(t.thanhPhamId), soLuong: Number(t.soLuong) }));

  const handleBocTach = async () => {
    setErrorMsg('');
    setBocTachResult(null);

    const dataToSend = danhSachGui();
    if (dataToSend.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất một thành phẩm và nhập số lượng hợp lệ.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/khsx/boc-tach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        // Đang sửa: bỏ qua chính kế hoạch này, kẻo nó tự tính phần mình là "đã cam kết" (đếm đôi)
        body: JSON.stringify({ danhSachThanhPham: dataToSend, chiCapMot: bocTachCapMot, boQuaKeHoachId: editingKHSXId })
      });
      
      const data = await res.json();
      if (res.ok) {
        setBocTachResult(data.bangVatTuCanThiet);
        // US-QD-02 AC6 — BOM cũ có vòng lặp: kết quả vẫn có, nhưng báo để sửa BOM
        (data.canhBao || []).forEach(c => toast(c, { icon: '⚠️', duration: 8000 }));
      } else {
        setErrorMsg(data.message || 'Lỗi khi bóc tách BOM');
      }
    } catch (error) {
      setErrorMsg('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleLuuKeHoach = async () => {
    if (!toSanXuatId) {
      setErrorMsg('Vui lòng chọn Tổ sản xuất.');
      return;
    }
    try {
      setLoading(true);
      const dataToSend = danhSachGui();

      const url = editingKHSXId
        ? `${API_BASE_URL}/api/khsx/${editingKHSXId}`
        : `${API_BASE_URL}/api/khsx`;
      const method = editingKHSXId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        body: JSON.stringify({
          danhSachThanhPham: dataToSend,
          chiCapMot: bocTachCapMot,
          trangThai: 'CHO_DUYET',
          toSanXuatId: Number(toSanXuatId)
        })
      });

      if (res.ok) {
        toast.success(editingKHSXId ? 'Đã cập nhật kế hoạch sản xuất!' : 'Đã lưu kế hoạch sản xuất!');
        resetForm();
        setActiveTab('LIST');
        fetchKHSXList();
      } else {
        const data = await res.json();
        setErrorMsg(data.message);
      }
    } catch (error) {
      setErrorMsg('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const fetchTongHop = async (gomChoDuyet) => {
    setTongHopLoading(true);
    try {
      const trangThai = gomChoDuyet ? 'DA_DUYET,CHO_DUYET' : 'DA_DUYET';
      const res = await fetch(`${API_BASE_URL}/api/khsx/tong-hop-vat-tu?trangThai=${trangThai}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` },
      });
      if (!res.ok) throw new Error();
      setTongHop(await res.json());
    } catch {
      toast.error('Lỗi khi tải tổng hợp vật tư');
    } finally {
      setTongHopLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedTPs([]);
    setBocTachResult(null);
    setEditingKHSXId(null);
    setToSanXuatId('');
    setErrorMsg('');
  };

  const handleDeleteKHSX = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa kế hoạch sản xuất này?')) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/khsx/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      if (res.ok) {
        toast.success('Đã xóa kế hoạch sản xuất!');
        fetchKHSXList();
      } else {
        const data = await res.json();
        toast.error(data.message || 'Lỗi khi xóa');
      }
    } catch (error) {
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleEditKHSX = (kh) => {
    setEditingKHSXId(kh.id);
    setToSanXuatId(kh.toSanXuatId ? String(kh.toSanXuatId) : '');
    const rows = (kh.danhSachThanhPham || []).map((item, idx) => ({
      id: Date.now() + idx,
      thanhPhamId: item.thanhPhamId,
      soLuong: item.soLuongSanXuat
    }));
    setSelectedTPs(rows);
    setBocTachResult(null);
    setErrorMsg('');
    setActiveTab('CREATE');
  };

  const handleViewDetail = (kh) => {
    setSelectedKHSX(kh);
    setActiveTab('DETAIL');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleApprove = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn phê duyệt kế hoạch sản xuất này?')) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/khsx/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userInfo?.token}`
        },
        body: JSON.stringify({ trangThai: 'DA_DUYET' })
      });

      if (res.ok) {
        toast.success('Đã phê duyệt kế hoạch sản xuất!');
        fetchKHSXList();
        if (selectedKHSX?.id === id) setActiveTab('LIST');
      } else {
        const data = await res.json();
        toast.error(data.message || 'Lỗi khi phê duyệt');
      }
    } catch (error) {
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  // US-AD-03 AC2 — chỉ Quản trị. Đã huỷ → vật tư thôi bị giữ chỗ ngay
  const handleHuyKHSX = async (kh) => {
    if (!window.confirm(`Huỷ kế hoạch ${kh.maKeHoach}? Vật tư của kế hoạch sẽ thôi bị giữ chỗ.`)) return;
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/khsx/${kh.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ trangThai: 'DA_HUY' })
      });
      const data = await res.json();
      if (res.ok) { toast.success(`Đã huỷ kế hoạch ${kh.maKeHoach}`); fetchKHSXList(); }
      else toast.error(data.message || 'Lỗi khi huỷ kế hoạch');
    } catch (error) {
      toast.error('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const fetchLenhList = async () => {
    try {
      setLenhLoading(true);
      const params = new URLSearchParams();
      if (lenhFilterTrang) params.append('trangThai', lenhFilterTrang);
      const res = await fetch(`${API_BASE_URL}/api/lenhsx?${params}`, {
        headers: { 'Authorization': `Bearer ${userInfo?.token}` }
      });
      if (res.ok) setLenhList(await res.json());
    } catch (e) { console.error(e); }
    finally { setLenhLoading(false); }
  };

  const openTaoLenh = async () => {
    // Lấy danh sách KHSX đã duyệt
    const res = await fetch(`${API_BASE_URL}/api/khsx`, {
      headers: { 'Authorization': `Bearer ${userInfo?.token}` }
    });
    if (res.ok) {
      const all = await res.json();
      setApprovedKhsxList(all.filter(k => k.trangThai === 'DA_DUYET'));
    }
    setLenhForm({ keHoachId: '', toSanXuatId: '', ngayYeuCau: '', ghiChu: '', danhSachSanPham: [] });
    setLenhDangSua(null);
    setShowTaoLenh(true);
  };

  // Chỉ lệnh Chưa thực hiện. Lệnh từ kế hoạch: sản phẩm theo kế hoạch, chỉ sửa tổ / hạn / ghi chú (máy chủ kiểm lại)
  const openSuaLenh = (lenh) => {
    setLenhDangSua(lenh);
    setLenhForm({
      keHoachId: lenh.keHoachId ? String(lenh.keHoachId) : '',
      toSanXuatId: lenh.toSanXuatId ? String(lenh.toSanXuatId) : '',
      // DATE trả về giờ UTC → đổi về ngày địa phương cho ô chọn ngày
      ngayYeuCau: lenh.ngayYeuCau ? new Date(lenh.ngayYeuCau).toLocaleDateString('en-CA') : '',
      ghiChu: lenh.ghiChu || '',
      danhSachSanPham: lenh.danhSachSanPham.map(d => ({
        sanPhamId: d.sanPhamId, soLuongYeuCau: d.soLuongYeuCau,
        maHangHoa: d.sanPham?.maHangHoa || '', tenHangHoa: d.sanPham?.tenHangHoa || '', donViTinh: d.sanPham?.donViTinh || '',
      })),
    });
    setShowTaoLenh(true);
  };

  const handleLenhFormKHSX = (khId) => {
    const kh = approvedKhsxList.find(k => k.id === Number(khId));
    if (kh) {
      // Chỉ để xem trước — máy chủ tự lấy sản phẩm + số lượng theo kế hoạch (US-QD-04 AC1)
      setLenhForm(prev => ({
        ...prev,
        keHoachId: khId,
        toSanXuatId: kh.toSanXuatId ? String(kh.toSanXuatId) : '',
        danhSachSanPham: (kh.danhSachThanhPham || []).map(item => ({
          sanPhamId: item.thanhPhamId,
          tenHangHoa: item.thanhPham?.tenHangHoa || '',
          maHangHoa: item.thanhPham?.maHangHoa || '',
          donViTinh: item.thanhPham?.donViTinh || '',
          soLuongYeuCau: item.soLuongSanXuat,
        }))
      }));
    } else {
      setLenhForm(prev => ({ ...prev, keHoachId: '', danhSachSanPham: [] }));
    }
  };

  const handleLuuLenh = async () => {
    if (!lenhForm.toSanXuatId) { toast.error('Chọn Tổ sản xuất'); return; }
    if (!lenhForm.danhSachSanPham.length) { toast.error('Cần ít nhất một sản phẩm'); return; }
    const danhSachSanPham = lenhForm.danhSachSanPham.map(s => ({
      sanPhamId: Number(s.sanPhamId),
      soLuongYeuCau: Number(s.soLuongYeuCau),
    }));
    try {
      const res = await fetch(`${API_BASE_URL}/api/lenhsx${lenhDangSua ? `/${lenhDangSua.id}` : ''}`, {
        method: lenhDangSua ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify(lenhDangSua
          // Sửa: không gửi kế hoạch; lệnh từ kế hoạch không gửi sản phẩm (máy chủ từ chối đổi)
          ? { toSanXuatId: Number(lenhForm.toSanXuatId), ngayYeuCau: lenhForm.ngayYeuCau || null, ghiChu: lenhForm.ghiChu,
              ...(!lenhDangSua.keHoachId && { danhSachSanPham }) }
          : {
              keHoachId: lenhForm.keHoachId ? Number(lenhForm.keHoachId) : null,
              toSanXuatId: Number(lenhForm.toSanXuatId),
              ngayYeuCau: lenhForm.ngayYeuCau || null,
              ghiChu: lenhForm.ghiChu,
              danhSachSanPham,
            }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(lenhDangSua ? `Đã cập nhật lệnh ${data.maLenh}` : `Đã phát lệnh ${data.maLenh}`);
        setShowTaoLenh(false);
        setLenhDangSua(null);
        fetchLenhList();
        fetchKHSXList();
      } else {
        toast.error(data.message || 'Lỗi khi tạo lệnh');
      }
    } catch (e) { toast.error('Lỗi kết nối server'); }
  };

  const openLenhDetail = (lenh) => {
    setSelectedLenh(lenh);
    const init = {};
    lenh.danhSachSanPham.forEach(item => {
      init[String(item.sanPhamId)] = item.soLuongDaLam;
    });
    setTienDoEdit(init);
  };

  const handleLuuTienDo = async () => {
    try {
      setTienDoLoading(true);
      const capNhat = Object.entries(tienDoEdit).map(([sanPhamId, soLuongDaLam]) => ({
        sanPhamId: Number(sanPhamId), soLuongDaLam: Number(soLuongDaLam),
      }));
      const res = await fetch(`${API_BASE_URL}/api/lenhsx/${selectedLenh.id}/tiendo`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ capNhat }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Đã cập nhật tiến độ');
        setSelectedLenh(data);
        fetchLenhList();
      } else toast.error(data.message);
    } catch (e) { toast.error('Lỗi kết nối server'); }
    finally { setTienDoLoading(false); }
  };

  // F4.3 — đặt tay chỉ Hoàn thành (làm thiếu số nhưng QC đã kết luận hết) hoặc Huỷ; các trạng thái khác hệ thống tự tính
  const handleDoiTrangThaiLenh = async (trangThai) => {
    const cauHoi = trangThai === 'DA_HUY'
      ? `Huỷ lệnh ${selectedLenh.maLenh}? Kế hoạch (nếu có) vẫn giữ Đã duyệt để phát lệnh khác.`
      : `Đóng lệnh ${selectedLenh.maLenh} với số đã làm hiện tại? Kế hoạch (nếu có) sẽ chuyển Hoàn thành.`;
    if (!window.confirm(cauHoi)) return;
    try {
      setTienDoLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/lenhsx/${selectedLenh.id}/trangthai`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userInfo?.token}` },
        body: JSON.stringify({ trangThai }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(trangThai === 'DA_HUY' ? 'Đã huỷ lệnh' : 'Đã hoàn thành lệnh');
        setSelectedLenh(data);
        fetchLenhList();
        fetchKHSXList();
      } else toast.error(data.message);
    } catch (e) { toast.error('Lỗi kết nối server'); }
    finally { setTienDoLoading(false); }
  };

  const handleXoaLenh = async (id) => {
    if (!window.confirm('Xóa lệnh sản xuất này?')) return;
    const res = await fetch(`${API_BASE_URL}/api/lenhsx/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${userInfo?.token}` },
    });
    if (res.ok) { toast.success('Đã xóa lệnh'); fetchLenhList(); }
    else { const d = await res.json(); toast.error(d.message); }
  };

  const getLenhStatusBadge = (status) => {
    switch (status) {
      case 'CHUA_THUC_HIEN': return <span style={{ background: 'rgba(148,163,184,0.2)', color: '#94a3b8', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.78rem', fontWeight: 600 }}>Chưa thực hiện</span>;
      case 'DANG_THUC_HIEN': return <span style={{ background: 'rgba(245,158,11,0.2)', color: '#f59e0b', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.78rem', fontWeight: 600 }}>Đang thực hiện</span>;
      case 'CHO_QC':         return <span style={{ background: 'rgba(59,130,246,0.2)', color: '#3b82f6', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.78rem', fontWeight: 600 }} title="Tổ SX đã làm đủ số lượng, đang chờ QC nghiệm thu">Chờ QC</span>;
      case 'HOAN_THANH':     return <span style={{ background: 'rgba(16,185,129,0.2)', color: '#10b981', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.78rem', fontWeight: 600 }}>Hoàn thành</span>;
      case 'DA_HUY':         return <span style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444', padding: '0.2rem 0.6rem', borderRadius: '99px', fontSize: '0.78rem', fontWeight: 600 }}>Đã hủy</span>;
      default: return <span>{status}</span>;
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'DANG_LAP': return <span className="badge badge-gray">Đang lập</span>;
      case 'CHO_DUYET': return <span className="badge badge-yellow">Chờ duyệt</span>;
      case 'DA_DUYET': return <span className="badge badge-green">Đã duyệt</span>;
      case 'HOAN_THANH': return <span className="badge badge-blue">Hoàn thành</span>;
      case 'DA_HUY': return <span className="badge badge-red">Đã hủy</span>;
      default: return <span className="badge">{status}</span>;
    }
  };

  // Ô chọn tổ: tổ đang dùng + tổ đang gắn với chứng từ (dù đã ngừng) để sửa không bị mất giá trị cũ
  const tuyChonTo = (dangChon) => toSanXuatListGlobal.filter(t => t.trangThai || String(t.id) === String(dangChon));

  const getToBadge = (to) => {
    const colors = {
      'TO-COMP': { bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
      'TO-MAY': { bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' },
      'TO_COMPOSITE': { bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa' },
      'TO_MAY': { bg: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa' },
      'TO_PU': { bg: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24' },
      'TO_BOC_GHE': { bg: 'rgba(16, 185, 129, 0.15)', color: '#34d399' },
    };
    
    
    // Nếu có mapping màu thì dùng, không thì dùng mặc định
    const c = colors[to?.maTo] || { bg: 'rgba(148,163,184,0.2)', color: '#94a3b8' };
    
    return <span className="badge" style={{ background: c.bg, color: c.color }}>{to?.tenTo || '-'}</span>;
  };

  // Bộ lọc nhanh — dùng chung cho danh sách gợi ý và các ô chọn thành phẩm
  const hopBoLoc = (h) => {
    // Sản phẩm đã gán tổ khác tổ đang chọn → loại (ưu tiên lọc theo tổ)
    if (toSanXuatId && h.toSanXuatId && String(h.toSanXuatId) !== toSanXuatId) return false;
    if (productCategoryFilter !== 'ALL' && h.loaiHangHoa !== productCategoryFilter) return false;
    // Khớp TỪNG TỪ, không cần liền nhau: "phoi 135" khớp "Phôi Ghế 135 mỏng"
    const cacTu = boDau(productSearchTerm).split(/\s+/).filter(Boolean);
    const chuoi = boDau(`${h.maHangHoa} ${h.tenHangHoa}`);
    return cacTu.every(t => chuoi.includes(t));
  };
  const khopGoiY = productSearchTerm.trim() ? hangHoaList.filter(hopBoLoc) : [];
  const goiY = khopGoiY.slice(0, SO_GOI_Y);

  // Chọn gợi ý → điền vào dòng thành phẩm còn trống, hết dòng trống thì thêm dòng
  const chonGoiY = (h) => {
    const id = String(h.id);
    if (selectedTPs.some(t => String(t.thanhPhamId) === id)) {   // sửa kế hoạch cũ: id dòng có thể là số
      toast(`${h.maHangHoa} đã có trong kế hoạch — sửa số lượng ở dòng đó`);
    } else {
      const trong = selectedTPs.find(t => !t.thanhPhamId);
      setSelectedTPs(trong
        ? selectedTPs.map(t => (t.id === trong.id ? { ...t, thanhPhamId: id } : t))
        : [...selectedTPs, { id: Date.now(), thanhPhamId: id, soLuong: 1 }]);
    }
    setProductSearchTerm('');
    setGoiYMo(false);
  };

  const xuLyPhimGoiY = (e) => {
    if (e.key === 'Escape') { setGoiYMo(false); return; }
    if (!goiY.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setGoiYMo(true); setGoiYTro(i => (i + 1) % goiY.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setGoiYTro(i => (i - 1 + goiY.length) % goiY.length); }
    else if (e.key === 'Enter') { e.preventDefault(); chonGoiY(goiY[Math.min(goiYTro, goiY.length - 1)]); }
  };

  return (
    <div className="animate-fade-in">
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ClipboardList size={24} color="var(--accent-primary)" /> Quản Lý Sản Xuất
        </h2>
        
        <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.05)', padding: '0.25rem', borderRadius: '8px' }}>
          <button
            className={`btn ${activeTab === 'LIST' || activeTab === 'DETAIL' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => { setActiveTab('LIST'); setSelectedKHSX(null); }}
          >
            <ClipboardList size={16} /> Kế Hoạch SX
          </button>
          <button
            className={`btn ${activeTab === 'LENH_SX' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab('LENH_SX')}
          >
            <Zap size={16} /> Lệnh Sản Xuất
          </button>
          {CO_TONG_HOP_VAT_TU && (
            <button
              className={`btn ${activeTab === 'TONG_HOP' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setActiveTab('TONG_HOP'); fetchTongHop(tongHopGomChoDuyet); }}
            >
              <BarChart2 size={16} /> Tổng Hợp Vật Tư
            </button>
          )}
          {hasCreatePermission && (
            <button
              className={`btn ${activeTab === 'CREATE' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { resetForm(); setActiveTab('CREATE'); }}
            >
              <PlusCircle size={16} /> Lập Kế hoạch mới
            </button>
          )}
        </div>
      </div>

      {/* ========== TAB: DANH SÁCH KHSX ========== */}
      {activeTab === 'LIST' && (
        <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
          <div style={{ marginBottom: '1rem', position: 'relative', maxWidth: '400px' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Tìm theo mã KH, tổ, người lập, trạng thái..."
              value={khsxSearchTerm}
              onChange={(e) => setKhsxSearchTerm(e.target.value)}
              style={{ paddingLeft: '2.25rem', fontSize: '0.85rem' }}
            />
          </div>
          <div className="table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Mã KH</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Tổ Sản Xuất</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Ngày lập</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Người lập</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>SL Thành phẩm</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)' }}>Trạng thái</th>
                  <th style={{ padding: '1rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const statusMap = { 'DANG_LAP': 'Đang lập', 'CHO_DUYET': 'Chờ duyệt', 'DA_DUYET': 'Đã duyệt', 'HOAN_THANH': 'Hoàn thành', 'DA_HUY': 'Đã hủy' };
                  const filtered = khsxList.filter(kh => {
                    if (!khsxSearchTerm.trim()) return true;
                    const keyword = khsxSearchTerm.toLowerCase();
                    return (kh.maKeHoach || '').toLowerCase().includes(keyword)
                      || (kh.nguoiLap?.hoTen || '').toLowerCase().includes(keyword)
                      || (statusMap[kh.trangThai] || kh.trangThai || '').toLowerCase().includes(keyword)
                      || (kh.toSanXuat?.tenTo || '').toLowerCase().includes(keyword);
                  });
                  return filtered.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Không tìm thấy kết quả.</td></tr>
                  ) : (
                    filtered.map(kh => (
                      <tr key={kh.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <td style={{ padding: '1rem' }}>
                          <button 
                            onClick={() => handleViewDetail(kh)}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontWeight: 'bold', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: 'inherit' }}
                          >
                            {kh.maKeHoach}
                          </button>
                        </td>
                        <td style={{ padding: '1rem' }}>{getToBadge(kh.toSanXuat)}</td>
                        <td style={{ padding: '1rem' }}>{new Date(kh.ngayLap).toLocaleDateString('vi-VN')}</td>
                        <td style={{ padding: '1rem' }}>{kh.nguoiLap?.hoTen}</td>
                        <td style={{ padding: '1rem' }}>{kh.danhSachThanhPham?.length || 0} Loại</td>
                        <td style={{ padding: '1rem' }}>{getStatusBadge(kh.trangThai)}</td>
                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button 
                              className="btn btn-secondary" 
                              style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                              onClick={() => handleViewDetail(kh)}
                              title="Xem chi tiết"
                            >
                              <Eye size={14} /> Xem
                            </button>
                            {kh.trangThai === 'CHO_DUYET' && userInfo?.vaiTro === 'ADMIN' && (
                              <button 
                                className="btn btn-primary" 
                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                                onClick={() => handleApprove(kh.id)}
                              >
                                <CheckCircle size={14} /> Duyệt
                              </button>
                            )}
                            {userInfo?.vaiTro === 'ADMIN' && ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET'].includes(kh.trangThai) && (
                              <button
                                className="btn"
                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(148, 163, 184, 0.1)', color: 'var(--text-secondary)', border: '1px solid var(--glass-border)' }}
                                onClick={() => handleHuyKHSX(kh)}
                                title="Huỷ kế hoạch — vật tư thôi bị giữ chỗ"
                              >
                                <X size={14} /> Huỷ
                              </button>
                            )}
                            {hasCreatePermission && ['DANG_LAP', 'CHO_DUYET', 'DA_HUY'].includes(kh.trangThai) && (
                              <>
                                {kh.trangThai !== 'DA_HUY' && <button 
                                  className="btn btn-secondary" 
                                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                                  onClick={() => handleEditKHSX(kh)}
                                  title="Sửa kế hoạch"
                                >
                                  <Pencil size={14} /> Sửa
                                </button>}
                                <button 
                                  className="btn" 
                                  style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                                  onClick={() => handleDeleteKHSX(kh.id)}
                                  title="Xóa kế hoạch"
                                >
                                  <Trash2 size={14} /> Xóa
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========== TAB: XEM CHI TIẾT KHSX ========== */}
      {activeTab === 'DETAIL' && selectedKHSX && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
            <button className="btn btn-secondary" onClick={() => { setActiveTab('LIST'); setSelectedKHSX(null); }}>
              <ArrowLeft size={18} /> Quay lại danh sách
            </button>
            <button className="btn btn-primary" onClick={handlePrint}>
              <Printer size={18} /> In Kế Hoạch
            </button>
          </div>

          <div className="glass-panel" style={{ padding: '2.5rem', borderRadius: '12px', background: 'var(--bg-secondary)' }}>
            {/* Header cho bản in */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                {congTy?.logo && <img src={congTy.logo} alt="logo" style={{ maxHeight: '56px', maxWidth: '110px', objectFit: 'contain' }} />}
                <div>
                  <h1 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--accent-primary)' }}>{congTy?.tenCongTy || 'CÔNG TY TNHH GIA THÁI'}</h1>
                  {congTy?.diaChi && <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{congTy.diaChi}</p>}
                  {(congTy?.maSoThue || congTy?.soDienThoai) && (
                    <p style={{ margin: '0.15rem 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      {congTy?.maSoThue && <>MST: {congTy.maSoThue}</>}
                      {congTy?.maSoThue && congTy?.soDienThoai && <>&nbsp;&nbsp;|&nbsp;&nbsp;</>}
                      {congTy?.soDienThoai && <>ĐT: {congTy.soDienThoai}</>}
                    </p>
                  )}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <h2 style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>KẾ HOẠCH SẢN XUẤT</h2>
                <p style={{ margin: '0.5rem 0', fontWeight: 'bold' }}>Số: {selectedKHSX.maKeHoach}</p>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Ngày: {new Date(selectedKHSX.ngayLap).toLocaleDateString('vi-VN')}</p>
              </div>
            </div>

            {/* Thông tin chung */}
            <div className="grid-2" style={{ marginBottom: '2rem', padding: '1.5rem', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
              <div>
                <p style={{ margin: '0.5rem 0' }}><span style={{ color: 'var(--text-secondary)' }}>Tổ Sản xuất:</span> <strong>{selectedKHSX.toSanXuat?.tenTo || '-'}</strong></p>
                <p style={{ margin: '0.5rem 0' }}><span style={{ color: 'var(--text-secondary)' }}>Người lập:</span> <strong>{selectedKHSX.nguoiLap?.hoTen}</strong></p>
              </div>
              <div>
                <p style={{ margin: '0.5rem 0' }}><span style={{ color: 'var(--text-secondary)' }}>Trạng thái:</span> {getStatusBadge(selectedKHSX.trangThai)}</p>
                {selectedKHSX.nguoiDuyet && (
                  <p style={{ margin: '0.5rem 0' }}><span style={{ color: 'var(--text-secondary)' }}>Người duyệt:</span> <strong>{selectedKHSX.nguoiDuyet?.hoTen}</strong></p>
                )}
              </div>
            </div>

            {/* Danh sách thành phẩm */}
            <h3 style={{ marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid var(--glass-border)' }}>Danh sách Thành phẩm sản xuất</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--glass-border)', background: 'rgba(255,255,255,0.03)' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'center', width: '50px' }}>STT</th>
                  <th style={{ padding: '0.75rem' }}>Mã Hàng</th>
                  <th style={{ padding: '0.75rem' }}>Tên Thành Phẩm</th>
                  <th style={{ padding: '0.75rem', textAlign: 'center' }}>ĐVT</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>SL Sản Xuất</th>
                </tr>
              </thead>
              <tbody>
                {(selectedKHSX.danhSachThanhPham || []).map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <td style={{ padding: '0.75rem', textAlign: 'center' }}>{idx + 1}</td>
                    <td style={{ padding: '0.75rem', fontWeight: '500' }}>{item.thanhPham?.maHangHoa}</td>
                    <td style={{ padding: '0.75rem' }}>{item.thanhPham?.tenHangHoa}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'center' }}>{item.thanhPham?.donViTinh}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 'bold', color: 'var(--accent-primary)', fontSize: '1.1rem' }}>{item.soLuongSanXuat}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Chữ ký */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '2rem', marginTop: '3rem' }}>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 'bold', margin: '0 0 4rem 0' }}>Người lập</p>
                <p style={{ margin: 0 }}>{selectedKHSX.nguoiLap?.hoTen}</p>
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 'bold', margin: '0 0 4rem 0' }}>Tổ trưởng</p>
                <p style={{ margin: 0 }}>.....................</p>
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 'bold', margin: '0 0 4rem 0' }}>Quản Đốc</p>
                <p style={{ margin: 0 }}>.....................</p>
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 'bold', margin: '0 0 4rem 0' }}>Giám Đốc</p>
                <p style={{ margin: 0 }}>.....................</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========== TAB: TẠO / SỬA KHSX ========== */}
      {activeTab === 'CREATE' && (
        <div className="grid-2">
          {/* Cột trái */}
          <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
            <h3 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>{editingKHSXId ? '✏️ Sửa Kế hoạch sản xuất' : '1. Danh sách Thành phẩm cần sản xuất'}</h3>
            
            {errorMsg && (
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} /> {errorMsg}
              </div>
            )}

            {/* Dropdown Tổ sản xuất */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Tổ Sản Xuất <span style={{ color: '#ef4444' }}>*</span></label>
              <select 
                className="form-input" 
                value={toSanXuatId} 
                onChange={(e) => setToSanXuatId(e.target.value)}
                style={{ border: !toSanXuatId ? '1px solid rgba(245,158,11,0.5)' : undefined }}
              >
                <option value="">-- Chọn Tổ sản xuất --</option>
                {tuyChonTo(toSanXuatId).map(t => (
                  <option key={t.id} value={t.id}>{t.tenTo}{t.trangThai ? '' : ' (ngừng sử dụng)'}</option>
                ))}
              </select>
            </div>

            {/* BỘ LỌC SẢN PHẨM NHANH */}
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', border: '1px solid var(--glass-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>Bộ lọc tìm sản phẩm nhanh:</span>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                   {['ALL', 'THANH_PHAM', 'BAN_THANH_PHAM'].map(cat => (
                     <button 
                      key={cat}
                      onClick={() => setProductCategoryFilter(cat)}
                      style={{ 
                        padding: '0.25rem 0.6rem', fontSize: '0.7rem', borderRadius: '4px', border: 'none', cursor: 'pointer',
                        background: productCategoryFilter === cat ? 'var(--accent-primary)' : 'rgba(255,255,255,0.1)',
                        color: 'white'
                      }}
                     >
                       {cat === 'ALL' ? 'Tất cả' : (cat === 'THANH_PHAM' ? 'Thành phẩm' : 'Bán thành phẩm')}
                     </button>
                   ))}
                </div>
              </div>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Gõ mã hoặc tên (không dấu cũng được) — chọn gợi ý để thêm vào kế hoạch..."
                  value={productSearchTerm}
                  onChange={(e) => { setProductSearchTerm(e.target.value); setGoiYMo(true); setGoiYTro(0); }}
                  onFocus={() => setGoiYMo(true)}
                  onBlur={() => setGoiYMo(false)}
                  onKeyDown={xuLyPhimGoiY}
                  role="combobox"
                  aria-expanded={goiYMo && !!productSearchTerm.trim()}
                  style={{ paddingLeft: '2.25rem', fontSize: '0.85rem', height: '36px' }}
                />
                {goiYMo && productSearchTerm.trim() && (
                  <div role="listbox" style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 50, maxHeight: '300px', overflowY: 'auto', background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.45)' }}>
                    {goiY.length === 0 ? (
                      <div style={{ padding: '0.65rem 0.85rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        Không có mã nào khớp{toSanXuatId ? ' trong tổ đã chọn' : ''}{productCategoryFilter !== 'ALL' ? ' với loại đang lọc' : ''} — chỉ hiện mã đã có BOM
                      </div>
                    ) : goiY.map((h, i) => {
                      const daChon = selectedTPs.some(t => String(t.thanhPhamId) === String(h.id));
                      const laTP = h.loaiHangHoa === 'THANH_PHAM';
                      return (
                        <div key={h.id} role="option" aria-selected={i === goiYTro}
                          onMouseDown={(e) => { e.preventDefault(); chonGoiY(h); }}   // mousedown: chạy trước khi ô tìm mất focus
                          onMouseEnter={() => setGoiYTro(i)}
                          style={{ padding: '0.5rem 0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem', borderBottom: '1px solid rgba(255,255,255,0.04)', background: i === goiYTro ? 'rgba(59,130,246,0.15)' : 'transparent', opacity: daChon ? 0.55 : 1 }}>
                          <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.05rem 0.35rem', borderRadius: '4px', color: laTP ? '#3b82f6' : '#f59e0b', background: laTP ? 'rgba(59,130,246,0.15)' : 'rgba(245,158,11,0.15)' }}>{laTP ? 'TP' : 'BTP'}</span>
                          <span style={{ fontWeight: 700, fontSize: '0.85rem', whiteSpace: 'nowrap' }}>{h.maHangHoa}</span>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.tenHangHoa}</span>
                          {daChon
                            ? <span style={{ fontSize: '0.72rem', color: '#10b981', whiteSpace: 'nowrap' }}>✓ đã chọn</span>
                            : h.toSanXuat && <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{h.toSanXuat.tenTo}</span>}
                        </div>
                      );
                    })}
                    {khopGoiY.length > SO_GOI_Y && (
                      <div style={{ padding: '0.45rem 0.85rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        … còn {khopGoiY.length - SO_GOI_Y} mã nữa — gõ thêm để thu hẹp
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {selectedTPs.map((row, index) => {
              // Luôn giữ mã dòng này đang chọn trong danh sách, kể cả khi nó không khớp từ khoá đang gõ
              const filteredOptions = hangHoaList.filter(h => hopBoLoc(h) || String(h.id) === String(row.thanhPhamId));

              return (
                <div key={row.id} style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' }}>
                  <div style={{ flex: 2 }}>
                    <select 
                      className="form-input" 
                      value={row.thanhPhamId}
                      onChange={(e) => handleTPChange(row.id, 'thanhPhamId', e.target.value)}
                    >
                      <option value="">-- Chọn thành phẩm ({filteredOptions.length}) --</option>
                      {filteredOptions.map(h => (
                        <option key={h.id} value={h.id}>[{h.maHangHoa}] {h.tenHangHoa} {h.toSanXuat ? `(${h.toSanXuat.tenTo})` : ''}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ flex: 1 }}>
                    <input 
                      type="number" 
                      className="form-input" 
                      placeholder="Số lượng" 
                      min="1"
                      value={row.soLuong}
                      onChange={(e) => handleTPChange(row.id, 'soLuong', Number(e.target.value))}
                    />
                  </div>
                  <button 
                    onClick={() => removeThanhPhamRow(row.id)}
                    style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.5rem' }}
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              );
            })}

            {/* Chế độ bóc tách: chỉ cấp 1 (mục chính) hoặc nổ hết tới NVL gốc */}
            <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Mức bóc tách:</span>
              <div style={{ display: 'inline-flex', border: '1px solid var(--glass-border)', borderRadius: '8px', overflow: 'hidden' }}>
                {[
                  { val: true,  label: 'Chỉ cấp 1 (mục chính)' },
                  { val: false, label: 'Nổ hết tới NVL' },
                ].map(opt => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => { setBocTachCapMot(opt.val); setBocTachResult(null); }}
                    title={opt.val
                      ? 'Chỉ hiện các mục chính cấu thành trực tiếp thành phẩm (vd: lưng ghế, chân ghế, đóng gói)'
                      : 'Nổ đệ quy mọi cấp xuống tận nguyên vật liệu gốc để tính lượng cần mua'}
                    style={{
                      padding: '0.4rem 0.85rem', border: 'none', cursor: 'pointer', fontSize: '0.82rem',
                      background: bocTachCapMot === opt.val ? 'var(--accent-primary)' : 'transparent',
                      color: bocTachCapMot === opt.val ? '#fff' : 'var(--text-secondary)',
                      transition: 'all 0.15s',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
              <button className="btn btn-secondary" onClick={addThanhPhamRow}>
                <PlusCircle size={18} /> Thêm thành phẩm
              </button>
              <button className="btn btn-primary" onClick={handleBocTach} disabled={loading || selectedTPs.length === 0}>
                {loading ? 'Đang bóc tách...' : <><Calculator size={18} /> Bóc tách Vật Tư</>}
              </button>
            </div>
          </div>

          {/* Cột phải */}
          <div className="glass-panel" style={{ padding: '1.5rem', borderRadius: '12px' }}>
            <h3 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>2. Bảng vật tư yêu cầu (Dự kiến)</h3>
            
            {!bocTachResult ? (
              <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '3rem 0' }}>
                <Calculator size={48} opacity={0.2} style={{ margin: '0 auto 1rem' }} />
                Nhấn "Bóc tách Vật Tư" để xem kết quả
              </div>
            ) : (
              <div>
                <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--glass-border)', position: 'sticky', top: 0, background: 'rgba(30,41,59,0.9)', backdropFilter: 'blur(4px)' }}>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{bocTachCapMot ? 'Mục cấu thành' : 'Mã VT'}</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Tổng Cần</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }} title="Số lượng thực tế đang nằm trong kho">Tồn Vật Lý</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }} title="Đã bị các kế hoạch khác đang mở giữ chỗ">Đã Cam Kết</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }} title="Tồn vật lý trừ đi phần đã cam kết — đây mới là lượng thật sự dùng được">Khả Dụng</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>{bocTachCapMot ? 'Cần thêm' : 'Cần Mua'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bocTachResult.map((vt, idx) => (
                        <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 'bold' }}>{vt.vatTu.maHangHoa}</span>
                              {(() => {
                                const LOAI = {
                                  THANH_PHAM:     { label: 'TP',  color: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
                                  BAN_THANH_PHAM: { label: 'BTP', color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
                                  VAT_TU:         { label: 'VT',  color: '#6b7280', bg: 'rgba(107,114,128,0.15)' },
                                };
                                const info = LOAI[vt.vatTu.loaiHangHoa];
                                return info ? (
                                  <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.05rem 0.35rem', borderRadius: '4px', color: info.color, background: info.bg }}>
                                    {info.label}
                                  </span>
                                ) : null;
                              })()}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{vt.vatTu.tenHangHoa}</div>
                          </td>
                          <td style={{ padding: '0.75rem', fontWeight: 'bold', color: '#f59e0b' }}>
                            {fmtSo(vt.tongCanThiet)} <span style={{ fontSize:'0.75rem', fontWeight:'normal' }}>{vt.vatTu.donViTinh}</span>
                          </td>
                          <td style={{ padding: '0.75rem' }}>{fmtSo(vt.tonVatLy !== undefined ? vt.tonVatLy : vt.tonKhoHienTai)}</td>
                          <td style={{ padding: '0.75rem' }}>
                            {vt.daCamKet > 0 ? (
                              <span style={{ color: '#f59e0b' }} title="Đang được kế hoạch khác giữ chỗ">−{fmtSo(vt.daCamKet)}</span>
                            ) : (
                              <span style={{ color: 'var(--text-secondary)' }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: '0.75rem', fontWeight: 600, color: (vt.tonKhaDung !== undefined ? vt.tonKhaDung : vt.tonKhoHienTai) < 0 ? '#ef4444' : 'var(--text-primary)' }}>
                            {fmtSo(vt.tonKhaDung !== undefined ? vt.tonKhaDung : vt.tonKhoHienTai)}
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            {vt.canMuaThem > 0 ? (
                              <span style={{ color: '#ef4444', fontWeight: 'bold', background: 'rgba(239, 68, 68, 0.1)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>
                                +{fmtSo(vt.canMuaThem)}
                              </span>
                            ) : (
                              <span style={{ color: '#10b981' }}><CheckCircle size={16} /></span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: '2rem', textAlign: 'right', borderTop: '1px solid var(--glass-border)', paddingTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                  <button className="btn btn-secondary no-print" onClick={handlePrint}>
                    <Printer size={18} /> In Kế Hoạch
                  </button>
                  <button className="btn btn-primary no-print" onClick={handleLuuKeHoach} disabled={loading}>
                    <Save size={18} /> {editingKHSXId ? 'Cập nhật Kế Hoạch' : 'Lưu Kế Hoạch'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* ========== TAB: LỆNH SẢN XUẤT ========== */}
      {/* ========== TAB: TỔNG HỢP VẬT TƯ TOÀN XƯỞNG ========== */}
      {activeTab === 'TONG_HOP' && (
        <div>
          <div className="glass-panel" style={{ padding: '1rem 1.25rem', borderRadius: '12px', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.25rem' }}>
                  Tổng hợp nhu cầu vật tư của các kế hoạch đang mở
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Gộp toàn bộ vật tư dùng chung giữa các kế hoạch. Tồn kho là số <b>thực tế chưa bị trừ</b> —
                  kho chỉ giảm khi thật sự xuất hàng.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={tongHopGomChoDuyet}
                    onChange={(e) => { setTongHopGomChoDuyet(e.target.checked); fetchTongHop(e.target.checked); }} />
                  Tính cả KH chờ duyệt
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={tongHopChiThieu}
                    onChange={(e) => setTongHopChiThieu(e.target.checked)} />
                  Chỉ hiện loại thiếu
                </label>
                <button className="btn btn-secondary" style={{ fontSize: '0.82rem' }}
                  onClick={() => fetchTongHop(tongHopGomChoDuyet)}>Làm mới</button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.9rem', background: 'rgba(255,255,255,0.05)', padding: '0.25rem', borderRadius: '8px', width: 'fit-content' }}>
              {[['VAT_TU', 'Theo Vật Tư'], ['KE_HOACH', 'Theo Kế Hoạch']].map(([val, nhan]) => (
                <button key={val} type="button"
                  className={`btn ${tongHopGocNhin === val ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.9rem' }}
                  onClick={() => setTongHopGocNhin(val)}
                >{nhan}</button>
              ))}
              </div>
          </div>

          {tongHopLoading && (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>Đang tổng hợp…</div>
          )}

          {!tongHopLoading && !tongHop && (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem', borderRadius: '12px', color: 'var(--text-secondary)' }}>
              <AlertCircle size={40} opacity={0.3} style={{ margin: '0 auto 1rem' }} />
              <div>Chưa tải được dữ liệu tổng hợp.</div>
              <button className="btn btn-primary" style={{ marginTop: '1rem' }}
                onClick={() => fetchTongHop(tongHopGomChoDuyet)}>Thử lại</button>
            </div>
          )}

          {!tongHopLoading && tongHop && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1rem' }}>
                {[
                  { nhan: 'Kế hoạch tính vào', so: tongHop.soKeHoach, mau: 'var(--accent-primary)' },
                  { nhan: 'Loại vật tư', so: tongHop.soVatTu, mau: 'var(--text-primary)' },
                  { nhan: 'Loại đang THIẾU', so: tongHop.soVatTuThieu, mau: '#ef4444' },
                  { nhan: 'Kế hoạch bị thiếu', so: tongHop.soKeHoachThieu, mau: '#ef4444' },
                ].map((k) => (
                  <div key={k.nhan} className="glass-panel" style={{ padding: '0.9rem 1rem', borderRadius: '10px' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{k.nhan}</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: k.mau }}>{fmtSo(k.so)}</div>
                  </div>
                ))}
              </div>

              {tongHopGocNhin === 'VAT_TU' && (
              <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
                <div className="table-wrap" style={{ maxHeight: '560px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--glass-border)', position: 'sticky', top: 0, background: 'rgba(30,41,59,0.95)', backdropFilter: 'blur(4px)' }}>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)' }}>Vật Tư / NPL</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Tổng Cần</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Tồn Kho</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'right' }}>Còn Thiếu</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center' }}>Đáp Ứng</th>
                        <th style={{ padding: '0.75rem', color: 'var(--text-secondary)', textAlign: 'center' }}>Số KH</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tongHop.danhSach
                        .filter((d) => !tongHopChiThieu || d.conThieu > 0)
                        .map((d) => {
                          const moRong = tongHopMoRong === d.vatTu._id;
                          const thieu = d.conThieu > 0;
                          return (
                            <React.Fragment key={d.vatTu._id}>
                              <tr
                                onClick={() => setTongHopMoRong(moRong ? null : d.vatTu._id)}
                                style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer', background: moRong ? 'rgba(59,130,246,0.08)' : 'transparent' }}
                              >
                                <td style={{ padding: '0.7rem' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <ChevronRight size={14} style={{ transform: moRong ? 'rotate(90deg)' : 'none', transition: 'transform .15s', color: 'var(--text-secondary)' }} />
                                    <span style={{ fontWeight: 700 }}>{d.vatTu.maHangHoa}</span>
                                  </div>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', paddingLeft: '1.2rem' }}>{d.vatTu.tenHangHoa}</div>
                                </td>
                                <td style={{ padding: '0.7rem', textAlign: 'right', fontWeight: 700, color: '#f59e0b' }}>
                                  {fmtSo(d.tongCanThiet)} <span style={{ fontSize: '0.72rem', fontWeight: 400 }}>{d.vatTu.donViTinh}</span>
                                </td>
                                <td style={{ padding: '0.7rem', textAlign: 'right' }}>{fmtSo(d.tonKho)}</td>
                                <td style={{ padding: '0.7rem', textAlign: 'right' }}>
                                  {thieu ? (
                                    <span style={{ color: '#ef4444', fontWeight: 700, background: 'rgba(239,68,68,0.1)', padding: '0.2rem 0.45rem', borderRadius: '4px' }}>
                                      −{fmtSo(d.conThieu)}
                                    </span>
                                  ) : (
                                    <span style={{ color: '#10b981' }}><CheckCircle size={16} /></span>
                                  )}
                                </td>
                                <td style={{ padding: '0.7rem' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    <div style={{ flex: 1, height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden', minWidth: '48px' }}>
                                      <div style={{ width: `${d.tyLeDapUng}%`, height: '100%', background: d.tyLeDapUng >= 100 ? '#10b981' : d.tyLeDapUng >= 50 ? '#f59e0b' : '#ef4444' }} />
                                    </div>
                                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', minWidth: '38px', textAlign: 'right' }}>{d.tyLeDapUng}%</span>
                                  </div>
                                </td>
                                <td style={{ padding: '0.7rem', textAlign: 'center' }}>
                                  <span style={{ fontSize: '0.75rem', padding: '0.15rem 0.45rem', borderRadius: '10px', background: 'rgba(59,130,246,0.15)', color: '#3b82f6', fontWeight: 700 }}>
                                    {d.soKeHoach}
                                  </span>
                                </td>
                              </tr>
                              {moRong && (
                                <tr style={{ background: 'rgba(0,0,0,0.15)' }}>
                                  <td colSpan={6} style={{ padding: '0.5rem 0.7rem 0.9rem 2.2rem' }}>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                                      Nhu cầu đến từ {d.soKeHoach} kế hoạch:
                                    </div>
                                    {d.keHoachs.map((k) => (
                                      <div key={k._id + k.maKeHoach} style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.3rem 0', fontSize: '0.82rem', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                        <span style={{ fontWeight: 700, minWidth: '120px' }}>{k.maKeHoach}</span>
                                        <span style={{ color: 'var(--text-secondary)', minWidth: '130px' }}>{k.toSanXuat}</span>
                                        <span className={`badge ${k.trangThai === 'DA_DUYET' ? 'badge-green' : 'badge-yellow'}`} style={{ fontSize: '0.7rem' }}>
                                          {k.trangThai === 'DA_DUYET' ? 'Đã duyệt' : 'Chờ duyệt'}
                                        </span>
                                        <span style={{ marginLeft: 'auto', fontWeight: 700, color: '#f59e0b' }}>
                                          {fmtSo(k.soLuong)} {d.vatTu.donViTinh}
                                        </span>
                                      </div>
                                    ))}
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
              )}

              {tongHopGocNhin === 'KE_HOACH' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '0 0.25rem' }}>
                    Tồn kho được chia theo thứ tự <b>lập trước cấp trước</b>. Kế hoạch ưu tiên thấp hơn gánh phần thiếu.
                  </div>
                  {(tongHop.theoKeHoach || []).map((k) => {
                    const mo = tongHopKHMoRong === k._id;
                    return (
                      <div key={k._id} className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
                        <div
                          onClick={() => setTongHopKHMoRong(mo ? null : k._id)}
                          style={{ padding: '0.9rem 1rem', cursor: k.dayDuVatTu ? 'default' : 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}
                        >
                          {!k.dayDuVatTu && (
                            <ChevronRight size={16} style={{ transform: mo ? 'rotate(90deg)' : 'none', transition: 'transform .15s', color: 'var(--text-secondary)' }} />
                          )}
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', border: '1px solid var(--glass-border)', borderRadius: '6px', padding: '0.1rem 0.4rem' }}>
                            ưu tiên #{k.uuTien}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: '1rem' }}>{k.maKeHoach}</span>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{k.toSanXuat}</span>
                          <span className={`badge ${k.trangThai === 'DA_DUYET' ? 'badge-green' : 'badge-yellow'}`} style={{ fontSize: '0.7rem' }}>
                            {k.trangThai === 'DA_DUYET' ? 'Đã duyệt' : 'Chờ duyệt'}
                          </span>
                          <span style={{ marginLeft: 'auto' }}>
                            {k.dayDuVatTu ? (
                              <span style={{ color: '#10b981', fontWeight: 700, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                <CheckCircle size={16} /> Đủ vật tư ({k.soVatTu} loại)
                              </span>
                            ) : (
                              <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.85rem', background: 'rgba(239,68,68,0.1)', padding: '0.25rem 0.6rem', borderRadius: '6px' }}>
                                Thiếu {k.soVatTuThieu}/{k.soVatTu} loại vật tư
                              </span>
                            )}
                          </span>
                        </div>

                        {mo && !k.dayDuVatTu && (
                          <div className="table-wrap" style={{ borderTop: '1px solid var(--glass-border)', maxHeight: '360px', overflowY: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                              <thead>
                                <tr style={{ background: 'rgba(0,0,0,0.2)' }}>
                                  <th style={{ padding: '0.6rem 1rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Vật tư thiếu</th>
                                  <th style={{ padding: '0.6rem', color: 'var(--text-secondary)', fontWeight: 500, textAlign: 'right' }}>Cần</th>
                                  <th style={{ padding: '0.6rem', color: 'var(--text-secondary)', fontWeight: 500, textAlign: 'right' }}>Được cấp</th>
                                  <th style={{ padding: '0.6rem 1rem', color: 'var(--text-secondary)', fontWeight: 500, textAlign: 'right' }}>Thiếu</th>
                                </tr>
                              </thead>
                              <tbody>
                                {k.vatTuThieu.map((v) => (
                                  <tr key={v.vatTu._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                    <td style={{ padding: '0.55rem 1rem' }}>
                                      <span style={{ fontWeight: 700 }}>{v.vatTu.maHangHoa}</span>
                                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{v.vatTu.tenHangHoa}</div>
                                    </td>
                                    <td style={{ padding: '0.55rem', textAlign: 'right' }}>
                                      {fmtSo(v.can)} <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{v.vatTu.donViTinh}</span>
                                    </td>
                                    <td style={{ padding: '0.55rem', textAlign: 'right', color: v.duocCap > 0 ? '#10b981' : 'var(--text-secondary)' }}>
                                      {fmtSo(v.duocCap)}
                                    </td>
                                    <td style={{ padding: '0.55rem 1rem', textAlign: 'right' }}>
                                      <span style={{ color: '#ef4444', fontWeight: 700 }}>−{fmtSo(v.thieu)}</span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {tongHop.danhSach.length === 0 && (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  Chưa có kế hoạch nào đang mở để tổng hợp.
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'LENH_SX' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {[['', 'Tất cả'], ['CHUA_THUC_HIEN', 'Chưa TH'], ['DANG_THUC_HIEN', 'Đang TH'], ['CHO_QC', 'Chờ QC'], ['HOAN_THANH', 'Hoàn thành'], ['DA_HUY', 'Đã hủy']].map(([val, label]) => (
                <button key={val} type="button"
                  className={`btn ${lenhFilterTrang === val ? 'btn-primary' : 'btn-ghost'}`}
                  style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
                  onClick={() => setLenhFilterTrang(val)}
                >{label}</button>
              ))}
            </div>
            {hasCreatePermission && (
              <button type="button" className="btn btn-primary" onClick={openTaoLenh}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Zap size={16} /> Phát Lệnh Sản Xuất
              </button>
            )}
          </div>

          <div className="glass-panel" style={{ borderRadius: '12px', overflow: 'hidden' }}>
            <div className="table-wrap">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)', background: 'rgba(255,255,255,0.02)' }}>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Mã Lệnh</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Tổ SX</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>KHSX Tham chiếu</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Ngày yêu cầu</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Tiến độ</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Trạng thái</th>
                    <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {lenhLoading ? (
                    <tr><td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải...</td></tr>
                  ) : lenhList.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      Chưa có lệnh sản xuất nào. Hãy phê duyệt một Kế Hoạch rồi phát lệnh.
                    </td></tr>
                  ) : lenhList.map(lenh => {
                    const total = lenh.danhSachSanPham.reduce((s, i) => s + i.soLuongYeuCau, 0);
                    const done = lenh.danhSachSanPham.reduce((s, i) => s + (i.soLuongDaLam || 0), 0);
                    const pct = total > 0 ? Math.round(done / total * 100) : 0;
                    const overdue = lenh.ngayYeuCau && new Date(lenh.ngayYeuCau) < new Date() && lenh.trangThai !== 'HOAN_THANH';
                    return (
                      <tr key={lenh.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: 'var(--accent-primary)' }}>{lenh.maLenh}</td>
                        <td style={{ padding: '0.85rem 1rem' }}>{getToBadge(lenh.toSanXuat)}</td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {lenh.keHoach?.maKeHoach || <span style={{ opacity: 0.4 }}>—</span>}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: overdue ? '#ef4444' : 'inherit' }}>
                          {lenh.ngayYeuCau ? new Date(lenh.ngayYeuCau).toLocaleDateString('vi-VN') : '—'}
                          {overdue && ' ⚠'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', minWidth: '140px' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '3px' }}>{done}/{total} ({pct}%)</div>
                          <div style={{ height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px' }}>
                            <div style={{ height: '100%', width: `${pct}%`, borderRadius: '3px', background: pct === 100 ? '#10b981' : '#3b82f6', transition: 'width 0.3s' }} />
                          </div>
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>{getLenhStatusBadge(lenh.trangThai)}</td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-secondary"
                              style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                              onClick={() => openLenhDetail(lenh)}>
                              <BarChart2 size={13} /> Tiến độ
                            </button>
                            {hasCreatePermission && lenh.trangThai === 'CHUA_THUC_HIEN' && (
                              <button type="button" className="btn btn-secondary" title="Sửa lệnh chưa thực hiện"
                                style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                                onClick={() => openSuaLenh(lenh)}>
                                <Pencil size={13} /> Sửa
                              </button>
                            )}
                            {hasCreatePermission && ['CHUA_THUC_HIEN', 'DA_HUY'].includes(lenh.trangThai) && userInfo?.vaiTro === 'ADMIN' && (
                              <button type="button"
                                style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', padding: '0.3rem 0.65rem', fontSize: '0.78rem', borderRadius: '6px', cursor: 'pointer' }}
                                onClick={() => handleXoaLenh(lenh.id)}>
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== PORTAL: Tạo Lệnh SX ===== */}
      {showTaoLenh && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ width: '100%', maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '12px', background: 'var(--glass-bg)', backdropFilter: 'blur(12px)', border: '1px solid var(--glass-border)' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontWeight: 600 }}>
                <Zap size={18} style={{ marginRight: '0.5rem', color: '#f59e0b' }} />
                {lenhDangSua ? `Sửa lệnh ${lenhDangSua.maLenh}` : 'Phát Lệnh Sản Xuất'}
              </h3>
              <button type="button" onClick={() => setShowTaoLenh(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
            </div>
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {lenhDangSua ? (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {lenhDangSua.keHoach
                    ? <>Phát từ kế hoạch <strong style={{ color: 'white' }}>{lenhDangSua.keHoach.maKeHoach}</strong> — sản phẩm và số lượng theo kế hoạch, chỉ sửa tổ, hạn và ghi chú.</>
                    : 'Lệnh độc lập — sửa được cả sản phẩm và số lượng.'}
                  {' '}Chỉ sửa được khi lệnh còn <strong style={{ color: 'white' }}>Chưa thực hiện</strong>.
                </div>
              ) : (
                <div>
                  <label className="form-label">Từ Kế Hoạch đã duyệt (tuỳ chọn)</label>
                  <select className="form-input" value={lenhForm.keHoachId} onChange={e => handleLenhFormKHSX(e.target.value)}>
                    <option value="">— Phát lệnh độc lập —</option>
                    {approvedKhsxList.map(k => (
                      <option key={k.id} value={k.id}>{k.maKeHoach} — {k.toSanXuat?.tenTo}</option>
                    ))}
                  </select>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label className="form-label">Tổ Sản Xuất <span style={{ color: '#ef4444' }}>*</span></label>
                  <select className="form-input" value={lenhForm.toSanXuatId} onChange={e => setLenhForm(p => ({ ...p, toSanXuatId: e.target.value }))}>
                    <option value="">— Chọn tổ —</option>
                    {tuyChonTo(lenhForm.toSanXuatId).map(t => <option key={t.id} value={t.id}>{t.tenTo}{t.trangThai ? '' : ' (ngừng sử dụng)'}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Ngày yêu cầu hoàn thành</label>
                  <input type="date" className="form-input" value={lenhForm.ngayYeuCau} onChange={e => setLenhForm(p => ({ ...p, ngayYeuCau: e.target.value }))} />
                </div>
              </div>

              {lenhForm.keHoachId ? (
                <div>
                  <label className="form-label">Danh sách sản phẩm (từ KHSX)</label>
                  <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '8px', overflow: 'hidden' }}>
                    {lenhForm.danhSachSanPham.map((sp, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.85rem', borderBottom: '1px solid var(--glass-border)' }}>
                        <span style={{ fontSize: '0.85rem' }}>{sp.maHangHoa} — {sp.tenHangHoa}</span>
                        <span style={{ fontWeight: 600, color: '#f59e0b' }}>{sp.soLuongYeuCau} {sp.donViTinh}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="form-label">Sản phẩm cần làm <span style={{ color: '#ef4444' }}>*</span></label>
                  {lenhForm.danhSachSanPham.map((sp, i) => (
                    <div key={i} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
                      <select className="form-input" style={{ flex: 2 }} value={sp.sanPhamId} onChange={e => {
                        const updated = [...lenhForm.danhSachSanPham];
                        updated[i] = { ...updated[i], sanPhamId: e.target.value };
                        setLenhForm(p => ({ ...p, danhSachSanPham: updated }));
                      }}>
                        <option value="">— Chọn sản phẩm —</option>
                        {hangHoaList.map(h => <option key={h.id} value={h.id}>[{h.maHangHoa}] {h.tenHangHoa}</option>)}
                      </select>
                      <input type="number" className="form-input" style={{ width: '90px' }} min="1" placeholder="SL" value={sp.soLuongYeuCau}
                        onChange={e => {
                          const updated = [...lenhForm.danhSachSanPham];
                          updated[i] = { ...updated[i], soLuongYeuCau: Number(e.target.value) };
                          setLenhForm(p => ({ ...p, danhSachSanPham: updated }));
                        }} />
                      <button type="button" onClick={() => setLenhForm(p => ({ ...p, danhSachSanPham: p.danhSachSanPham.filter((_, j) => j !== i) }))}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><X size={16} /></button>
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}
                    onClick={() => setLenhForm(p => ({ ...p, danhSachSanPham: [...p.danhSachSanPham, { sanPhamId: '', soLuongYeuCau: 1 }] }))}>
                    <PlusCircle size={14} /> Thêm sản phẩm
                  </button>
                </div>
              )}

              <div>
                <label className="form-label">Ghi chú</label>
                <textarea className="form-input" rows="2" value={lenhForm.ghiChu} onChange={e => setLenhForm(p => ({ ...p, ghiChu: e.target.value }))} />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => { setShowTaoLenh(false); setLenhDangSua(null); }}>Hủy</button>
                <button type="button" className="btn btn-primary" onClick={handleLuuLenh}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {lenhDangSua ? <><Save size={16} /> Lưu thay đổi</> : <><Zap size={16} /> Phát Lệnh</>}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ===== PORTAL: Cập nhật Tiến Độ ===== */}
      {selectedLenh && createPortal(
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }}>
          <div style={{ width: '100%', maxWidth: '520px', borderRadius: '12px', background: 'var(--glass-bg)', backdropFilter: 'blur(12px)', border: '1px solid var(--glass-border)' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontWeight: 600 }}>{selectedLenh.maLenh}</h3>
                <div style={{ marginTop: '0.25rem' }}>{getLenhStatusBadge(selectedLenh.trangThai)}</div>
              </div>
              <button type="button" onClick={() => setSelectedLenh(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}><X size={22} /></button>
            </div>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ marginBottom: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Tổ: <strong style={{ color: 'white' }}>{selectedLenh.toSanXuat?.tenTo || '-'}</strong>
                {selectedLenh.ngayYeuCau && <> &nbsp;·&nbsp; Hạn: <strong style={{ color: 'white' }}>{new Date(selectedLenh.ngayYeuCau).toLocaleDateString('vi-VN')}</strong></>}
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1.25rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)' }}>
                    <th style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'left' }}>Sản phẩm</th>
                    <th style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'center' }}>Yêu cầu</th>
                    <th style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textAlign: 'center' }}>Đã làm</th>
                    <th style={{ padding: '0.5rem 0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>%</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedLenh.danhSachSanPham.map(item => {
                    const spId = String(item.sanPhamId);
                    const val = tienDoEdit[spId] ?? item.soLuongDaLam;
                    const pct = item.soLuongYeuCau > 0 ? Math.round(val / item.soLuongYeuCau * 100) : 0;
                    return (
                      <tr key={spId} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                        <td style={{ padding: '0.6rem 0.75rem' }}>
                          <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>{item.sanPham?.maHangHoa}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{item.sanPham?.tenHangHoa}</div>
                          <div style={{ fontSize: '0.72rem', marginTop: '0.2rem', color: 'var(--text-secondary)' }}>
                            QC: <span style={{ color: '#10b981' }}>đạt {item.soLuongDat}</span> · <span style={{ color: '#ef4444' }}>huỷ {item.soLuongHuy}</span>
                            {item.soLuongSuaLai > 0 && <> · <span style={{ color: '#f59e0b' }}>đang sửa {item.soLuongSuaLai}</span></>}
                            {' '}· chờ kết luận {Math.max(0, item.soLuongDaLam - item.soLuongDat - item.soLuongHuy)}
                          </div>
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'center', fontWeight: 600 }}>{item.soLuongYeuCau}</td>
                        <td style={{ padding: '0.6rem 0.75rem', textAlign: 'center' }}>
                          <input type="number" min="0" max={item.soLuongYeuCau}
                            disabled={selectedLenh.trangThai === 'HOAN_THANH' || selectedLenh.trangThai === 'DA_HUY'}
                            value={val}
                            onChange={e => setTienDoEdit(p => ({ ...p, [spId]: Number(e.target.value) }))}
                            style={{ width: '70px', textAlign: 'center', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', color: 'white', borderRadius: '6px', padding: '0.3rem 0.5rem' }} />
                        </td>
                        <td style={{ padding: '0.6rem 0.75rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ flex: 1, height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px' }}>
                              <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: pct >= 100 ? '#10b981' : '#3b82f6', borderRadius: '3px' }} />
                            </div>
                            <span style={{ fontSize: '0.75rem', color: pct >= 100 ? '#10b981' : 'var(--text-secondary)', width: '32px' }}>{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!['HOAN_THANH', 'DA_HUY'].includes(selectedLenh.trangThai) && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {hasCreatePermission && (
                    <>
                      <button type="button" className="btn" disabled={tienDoLoading} onClick={() => handleDoiTrangThaiLenh('DA_HUY')}
                        style={{ marginRight: 'auto', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>
                        Huỷ lệnh
                      </button>
                      <button type="button" className="btn btn-secondary" disabled={tienDoLoading} onClick={() => handleDoiTrangThaiLenh('HOAN_THANH')}
                        title="Đóng lệnh khi tổ làm thiếu số nhưng QC đã kết luận hết số đã làm">
                        <CheckCircle size={15} /> Hoàn thành
                      </button>
                    </>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={() => setSelectedLenh(null)}>Đóng</button>
                  <button type="button" className="btn btn-primary" disabled={tienDoLoading} onClick={handleLuuTienDo}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Save size={15} /> {tienDoLoading ? 'Đang lưu...' : 'Lưu tiến độ'}
                  </button>
                </div>
              )}
              {['HOAN_THANH', 'DA_HUY'].includes(selectedLenh.trangThai) && (
                <div style={{ textAlign: 'right' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setSelectedLenh(null)}>Đóng</button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .badge { padding: 0.25rem 0.75rem; border-radius: 99px; font-size: 0.8rem; font-weight: bold; }
        .badge-gray { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
        .badge-yellow { background: rgba(245, 158, 11, 0.2); color: #f59e0b; }
        .badge-green { background: rgba(16, 185, 129, 0.2); color: #10b981; }
        .badge-blue { background: rgba(59, 130, 246, 0.2); color: #3b82f6; }
        .badge-red { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
      `}</style>
    </div>
  );
};

export default ProductionPage;
