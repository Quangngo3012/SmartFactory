import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import DinhMucBOM from '../models/DinhMucBOM.js';
import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';

// ĐVT đo lường (liên tục) — KHÔNG làm tròn lên. Còn lại coi là đơn vị rời rạc (Cái, Bộ...)
const DVT_LIEN_TUC = new Set([
  'm', 'met', 'kg', 'g', 'gram', 'l', 'lit', 'ml', 'm2', 'm3', 'tan', 'yard', 'cm', 'mm',
]);
const boDauTiengViet = (s) =>
  String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

// Làm tròn lượng cần mua theo đơn vị tính: Cái/Bộ làm tròn LÊN, Met/Kg giữ phần lẻ.
const lamTronTheoDVT = (soLuong, donViTinh) => {
  if (DVT_LIEN_TUC.has(boDauTiengViet(donViTinh))) return Math.round(soLuong * 10000) / 10000;
  return Math.ceil(soLuong - 1e-9); // trừ epsilon: tránh 3.0000000001 bị đội lên 4
};

// Kế hoạch "đang mở" = đã lập/duyệt nhưng chưa hoàn thành → vật tư của chúng coi như ĐÃ BỊ GIỮ CHỖ
const TRANG_THAI_DANG_MO = ['CHO_DUYET', 'DA_DUYET'];

// Gom tổng lượng vật tư đã cam kết cho các kế hoạch đang mở (trừ kế hoạch đang sửa nếu có).
// Cộng trên bảng nhu cầu CÙNG CẤP với chế độ đang tính (nhuCauCap1 / nhuCauNVLGoc), KHÔNG cộng
// bangVatTuCanThiet: KH lập "chỉ cấp 1" giữ chỗ bán thành phẩm, KH "nổ hết" giữ chỗ NVL gốc →
// NVL dùng làm phôi cho KH cấp 1 không bị tính là đã giữ → báo đủ trong khi thực tế thiếu.
// ⚠️ Hiện KHÔNG trừ được phần đã xuất thực tế cho từng kế hoạch: PhieuNhapXuat.phieuThamChieu
// là String tự do, thực tế không ai điền mã KHSX (khảo sát 2026-08-24: 0 phiếu khớp).
// → Con số này thiên về AN TOÀN (giữ chỗ dư) chứ không bao giờ báo đủ khi thực tế thiếu.
const tinhDaCamKet = async (boQuaKeHoachId, { chiCapMot = false } = {}) => {
  const truong = chiCapMot ? 'nhuCauCap1' : 'nhuCauNVLGoc';
  const filter = { trangThai: { $in: TRANG_THAI_DANG_MO } };
  if (boQuaKeHoachId) filter._id = { $ne: boQuaKeHoachId };

  const keHoachs = await KeHoachSanXuat.find(filter).select(`maKeHoach ${truong} bangVatTuCanThiet`);
  const camKet = {};
  for (const kh of keHoachs) {
    // KH cũ chưa bóc tách hai cấp → tạm dùng bảng hiển thị (hành vi cũ) tới khi chạy backfill
    const coBangHaiCap = kh[truong]?.length > 0;
    if (!coBangHaiCap) logger.warn(`KHSX ${kh.maKeHoach} chưa có ${truong} — chạy seeder/backfillNhuCauHaiCap.js`);
    for (const dong of (coBangHaiCap ? kh[truong] : kh.bangVatTuCanThiet) || []) {
      if (!dong.vatTu) continue;
      const key = String(dong.vatTu);
      camKet[key] = (camKet[key] || 0) + (Number(dong.tongCanThiet) || 0);
    }
  }
  return camKet;
};

// Hàm đệ quy bóc tách BOM nhiều cấp
// - Tính hao hụt (haoHut_PhanTram)
// - Chỉ dùng BOM đang hiệu lực (DANG_SU_DUNG)
// - Chống vòng lặp vô hạn (Circular BOM)
// - chiCapMot: nếu true, chỉ bóc tách 1 cấp (các mục chính cấu thành trực tiếp),
//   không nổ tiếp xuống BOM của bán thành phẩm con. level dùng để biết đang ở cấp nào.
const explodeBOM = async (thanhPhamId, soLuongCan, vatTuTongHop, visited = new Set(), { chiCapMot = false, level = 0 } = {}) => {
  // Chống vòng lặp: nếu đã ghé thăm món này rồi thì dừng ngay
  if (visited.has(thanhPhamId)) {
    logger.warn(`Circular BOM detected for item: ${thanhPhamId}`);
    return;
  }
  visited.add(thanhPhamId);

  // Lấy thông tin hàng hoá để biết tên, mã, đơn vị tính
  const hangHoa = await HangHoa.findById(thanhPhamId);
  if (!hangHoa) return;

  // Tìm BOM đang hiệu lực (chỉ lấy DANG_SU_DUNG)
  const bom = await DinhMucBOM.findOne({
    thanhPhamId,
    trangThai: 'DANG_SU_DUNG'
  }).populate('danhSachVatTu.vatTuId');

  // Dừng & ghi nhận chính món này thành 1 dòng khi:
  // - Không có BOM → là vật tư thô (lá cuối cùng), HOẶC
  // - Đang ở chế độ "chỉ cấp 1" và đã đi qua cấp gốc (level >= 1):
  //   coi con cấp 1 (kể cả bán thành phẩm) là 1 dòng, không nổ tiếp.
  if (!bom || (chiCapMot && level >= 1)) {
    if (!vatTuTongHop[thanhPhamId]) {
      vatTuTongHop[thanhPhamId] = { vatTuInfo: hangHoa, tongCanThiet: soLuongCan };
    } else {
      vatTuTongHop[thanhPhamId].tongCanThiet += soLuongCan;
    }
    return;
  }

  // Có BOM → là bán thành phẩm/thành phẩm, cần bóc tách nhánh con
  for (const item of bom.danhSachVatTu) {
    // Bảo vệ: nếu vật tư đã bị xóa khỏi hệ thống, bỏ qua để tránh crash
    if (!item.vatTuId) {
      logger.warn(`BOM item has a broken vatTuId reference in BOM: ${bom._id}`);
      continue;
    }
    // Tính lượng cần bao gồm cả hao hụt
    const haoHut = item.haoHut_PhanTram || 0;
    // ⚠️ KHÔNG làm tròn ở đây. Làm tròn từng nhánh khiến vật tư DÙNG CHUNG bị phồng:
    // 3 thành phẩm mỗi cái cần 0,4m → ceil từng nhánh = 3m thay vì 1,2m.
    // Làm tròn MỘT LẦN ở bảng tổng hợp cuối, và chỉ với ĐVT rời rạc (xem lamTronTheoDVT).
    const tongLuongSub = item.soLuong * soLuongCan * (1 + haoHut / 100);

    // Đệ quy vào nhánh con (truyền bản sao visited để mỗi nhánh độc lập)
    await explodeBOM(item.vatTuId._id.toString(), tongLuongSub, vatTuTongHop, new Set(visited), { chiCapMot, level: level + 1 });
  }
};

// Bóc tách danh sách thành phẩm (dạng model: { thanhPham, soLuongSanXuat }) thành bảng
// [{ vatTu, tongCanThiet }] đã làm tròn theo ĐVT — chỉ nhu cầu, không đụng tồn kho.
const bocTachNhuCau = async (danhSachThanhPham, chiCapMot) => {
  const tongHop = {};
  for (const tp of danhSachThanhPham) {
    const id = String(tp.thanhPham?._id ?? tp.thanhPham);
    await explodeBOM(id, Number(tp.soLuongSanXuat) || 0, tongHop, new Set(), { chiCapMot });
  }
  return Object.entries(tongHop).map(([vatTu, { vatTuInfo, tongCanThiet }]) => ({
    vatTu,
    tongCanThiet: lamTronTheoDVT(tongCanThiet, vatTuInfo.donViTinh),
  }));
};

// Nhu cầu ở CẢ HAI cấp — tính lại mỗi lần lưu kế hoạch, bất kể người lập đang xem chế độ nào.
// Dùng chung cho seeder/backfillNhuCauHaiCap.js (bổ sung cho kế hoạch lưu trước 2026-10-05).
export const tinhNhuCauHaiCap = async (danhSachThanhPham = []) => ({
  nhuCauCap1: await bocTachNhuCau(danhSachThanhPham, true),
  nhuCauNVLGoc: await bocTachNhuCau(danhSachThanhPham, false),
});

// Kế hoạch cũ chưa có bảng hai cấp → bóc tách bổ sung khi nó được sửa / chuyển sang trạng thái mở
const damBaoNhuCauHaiCap = async (khsx) => {
  if (khsx.nhuCauCap1?.length && khsx.nhuCauNVLGoc?.length) return;
  Object.assign(khsx, await tinhNhuCauHaiCap(khsx.danhSachThanhPham || []));
};

// @desc    Bóc tách BOM để tính toán lượng vật tư cần thiết (Hỗ trợ nhiều nhánh/đa cấp)
// @route   POST /api/khsx/boc-tach
// @access  Private (Quản Đốc, Admin)
export const calculateBOM = async (req, res) => {
  try {
    // chiCapMot mặc định true: chỉ bóc tách cấp 1 (mục chính cấu thành trực tiếp).
    // Gửi chiCapMot=false để nổ hết tới NVL gốc (tính nguyên liệu cần mua tổng).
    // boQuaKeHoachId: khi tính lại cho một KH đã có, không tự tính chính nó là "đã cam kết"
    const { danhSachThanhPham, chiCapMot = true, boQuaKeHoachId } = req.body;

    if (!danhSachThanhPham || danhSachThanhPham.length === 0) {
      return res.status(400).json({ message: 'Vui lòng chọn ít nhất một thành phẩm để sản xuất' });
    }

    const vatTuTongHop = {};

    for (const item of danhSachThanhPham) {
      await explodeBOM(item.thanhPhamId, item.soLuong, vatTuTongHop, new Set(), { chiCapMot });
    }

    // Vật tư đã bị các kế hoạch khác giữ chỗ → không được tính là còn dùng được (cùng cấp bóc tách)
    const daCamKetMap = await tinhDaCamKet(boQuaKeHoachId, { chiCapMot });

    const bangVatTuCanThiet = [];
    for (const vtId in vatTuTongHop) {
      const { vatTuInfo, tongCanThiet } = vatTuTongHop[vtId];
      const tonKho = await TonKho.findOne({ hangHoa: vtId });

      const tonVatLy = tonKho ? tonKho.soLuong : 0;
      const daCamKet = daCamKetMap[vtId] || 0;
      const tonKhaDung = tonVatLy - daCamKet; // có thể ÂM nếu đã hứa vượt tồn

      const canThietLamTron = lamTronTheoDVT(tongCanThiet, vatTuInfo.donViTinh);
      const canMuaThem = lamTronTheoDVT(
        Math.max(0, canThietLamTron - tonKhaDung),
        vatTuInfo.donViTinh
      );

      bangVatTuCanThiet.push({
        vatTu: vatTuInfo,
        tongCanThiet: canThietLamTron,
        tonKhoHienTai: tonVatLy, // giữ tên cũ để không vỡ code đang dùng
        tonVatLy,
        daCamKet,
        tonKhaDung,
        canMuaThem,
      });
    }

    // Xếp mặt hàng thiếu hụt lên đầu cho dễ nhìn
    bangVatTuCanThiet.sort((a, b) => b.canMuaThem - a.canMuaThem);

    res.json({ bangVatTuCanThiet });
  } catch (error) {
    logger.error('calculateBOM multi-level failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi bóc tách BOM đa cấp', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lưu bản nháp hoặc nộp Kế hoạch sản xuất
// @route   POST /api/khsx
// @access  Private (Quản Đốc, Admin)
export const createKHSX = async (req, res) => {
  try {
    const { danhSachThanhPham, bangVatTuCanThiet, trangThai, toSanXuat } = req.body;

    if (!toSanXuat) {
      return res.status(400).json({ message: 'Vui lòng chọn tổ sản xuất' });
    }

    // Sinh mã kế hoạch tự động (VD: KHSX-001)
    const count = await KeHoachSanXuat.countDocuments();
    const maKeHoach = `KHSX-${String(count + 1).padStart(3, '0')}`;

    // Format lại data cho model
    const danhSachFormat = danhSachThanhPham.map(item => ({
      thanhPham: item.thanhPhamId,
      soLuongSanXuat: item.soLuong
    }));

    const vatTuFormat = bangVatTuCanThiet.map(item => ({
      vatTu: item.vatTu._id,
      tongCanThiet: item.tongCanThiet,
      tonKhoHienTai: item.tonKhoHienTai,
      daCamKet: item.daCamKet || 0,
      tonKhaDung: item.tonKhaDung !== undefined ? item.tonKhaDung : item.tonKhoHienTai,
      canMuaThem: item.canMuaThem
    }));

    // Server tự bóc tách hai cấp — không tin bảng client gửi lên để tính "đã cam kết"
    const nhuCau = await tinhNhuCauHaiCap(danhSachFormat);

    const khsx = await KeHoachSanXuat.create({
      maKeHoach,
      toSanXuat,
      nguoiLap: req.user._id,
      danhSachThanhPham: danhSachFormat,
      bangVatTuCanThiet: vatTuFormat,
      ...nhuCau,
      trangThai: trangThai || 'DANG_LAP'
    });

    res.status(201).json(khsx);
  } catch (error) {
    logger.error('createKHSX failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lưu kế hoạch sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lấy danh sách KHSX
// @route   GET /api/khsx
// @access  Private (Quản Đốc, Admin)
export const getKHSXList = async (req, res) => {
  try {
    const list = await KeHoachSanXuat.find({})
      .populate('nguoiLap', 'hoTen')
      .populate('nguoiDuyet', 'hoTen')
      .populate('danhSachThanhPham.thanhPham', 'maHangHoa tenHangHoa donViTinh')
      .sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    logger.error('getKHSXList failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lấy danh sách KHSX', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật trạng thái KHSX (Duyệt, Hoàn thành, ...)
// @route   PATCH /api/khsx/:id/status
// @access  Private (Admin)
export const updateKHSXStatus = async (req, res) => {
  try {
    const { trangThai } = req.body;
    const khsx = await KeHoachSanXuat.findById(req.params.id);

    if (!khsx) {
      return res.status(404).json({ message: 'Không tìm thấy kế hoạch sản xuất' });
    }

    khsx.trangThai = trangThai;
    if (trangThai === 'DA_DUYET') {
      khsx.nguoiDuyet = req.user._id;
      khsx.ngayDuyet = Date.now();
    }
    // Từ đây kế hoạch bắt đầu giữ chỗ vật tư → phải có bảng nhu cầu hai cấp
    if (TRANG_THAI_DANG_MO.includes(trangThai)) await damBaoNhuCauHaiCap(khsx);

    await khsx.save();
    res.json(khsx);
  } catch (error) {
    logger.error('updateKHSXStatus failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật trạng thái', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xóa kế hoạch sản xuất (chỉ khi chưa duyệt)
// @route   DELETE /api/khsx/:id
// @access  Private (Admin, Quản Đốc)
export const deleteKHSX = async (req, res) => {
  try {
    const khsx = await KeHoachSanXuat.findById(req.params.id);

    if (!khsx) {
      return res.status(404).json({ message: 'Không tìm thấy kế hoạch sản xuất' });
    }

    if (['DA_DUYET', 'HOAN_THANH'].includes(khsx.trangThai)) {
      return res.status(400).json({ message: 'Không thể xóa kế hoạch đã duyệt hoặc hoàn thành' });
    }

    await KeHoachSanXuat.deleteOne({ _id: req.params.id });
    res.json({ message: 'Đã xóa kế hoạch sản xuất thành công' });
  } catch (error) {
    logger.error('deleteKHSX failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi xóa kế hoạch sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật kế hoạch sản xuất (chỉ khi chưa duyệt)
// @route   PUT /api/khsx/:id
// @access  Private (Admin, Quản Đốc)
export const updateKHSX = async (req, res) => {
  try {
    const khsx = await KeHoachSanXuat.findById(req.params.id);

    if (!khsx) {
      return res.status(404).json({ message: 'Không tìm thấy kế hoạch sản xuất' });
    }

    if (['DA_DUYET', 'HOAN_THANH'].includes(khsx.trangThai)) {
      return res.status(400).json({ message: 'Không thể sửa kế hoạch đã duyệt hoặc hoàn thành' });
    }

    const { danhSachThanhPham, bangVatTuCanThiet, trangThai, toSanXuat } = req.body;

    if (toSanXuat) {
      khsx.toSanXuat = toSanXuat;
    }

    if (danhSachThanhPham) {
      khsx.danhSachThanhPham = danhSachThanhPham.map(item => ({
        thanhPham: item.thanhPhamId || item.thanhPham,
        soLuongSanXuat: item.soLuong || item.soLuongSanXuat
      }));
      Object.assign(khsx, await tinhNhuCauHaiCap(khsx.danhSachThanhPham));
    } else {
      await damBaoNhuCauHaiCap(khsx);
    }

    if (bangVatTuCanThiet) {
      khsx.bangVatTuCanThiet = bangVatTuCanThiet.map(item => ({
        vatTu: item.vatTu?._id || item.vatTu,
        tongCanThiet: item.tongCanThiet,
        tonKhoHienTai: item.tonKhoHienTai,
        daCamKet: item.daCamKet || 0,
        tonKhaDung: item.tonKhaDung !== undefined ? item.tonKhaDung : item.tonKhoHienTai,
        canMuaThem: item.canMuaThem
      }));
    }

    if (trangThai) {
      khsx.trangThai = trangThai;
    }

    await khsx.save();

    const updated = await KeHoachSanXuat.findById(khsx._id)
      .populate('nguoiLap', 'hoTen')
      .populate('danhSachThanhPham.thanhPham', 'maHangHoa tenHangHoa donViTinh');

    res.json(updated);
  } catch (error) {
    logger.error('updateKHSX failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật kế hoạch sản xuất', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tổng hợp nhu cầu vật tư của TẤT CẢ kế hoạch đang mở, gộp theo từng mã vật tư
//          Dùng cho quản lý sản xuất nhìn tổng thể: loại này tổng cần bao nhiêu, kho còn bao nhiêu.
//          ⚠️ Tồn kho ở đây là tồn THỰC TẾ chưa bị trừ — kho chỉ giảm khi thật sự xuất.
// @route   GET /api/khsx/tong-hop-vat-tu?trangThai=DA_DUYET
// @access  Private (Admin, Quản Đốc, Thủ Kho)
export const tongHopNhuCauVatTu = async (req, res) => {
  try {
    // Mặc định chỉ tính kế hoạch ĐÃ DUYỆT (nhu cầu đã chốt).
    // Truyền ?trangThai=DA_DUYET,CHO_DUYET để tính cả kế hoạch chờ duyệt.
    const trangThaiLoc = String(req.query.trangThai || 'DA_DUYET')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET'].includes(s));

    if (trangThaiLoc.length === 0) {
      return res.status(400).json({ message: 'Trạng thái lọc không hợp lệ' });
    }

    // Mặc định gộp theo NVL GỐC (góc nhìn đặt mua). ?cap=1 → gộp theo con trực tiếp (kể cả bán thành phẩm).
    // Không gộp bangVatTuCanThiet: mỗi KH có thể lưu ở một cấp khác nhau (xem tinhDaCamKet).
    const cap = req.query.cap === '1' ? 'CAP_1' : 'NVL_GOC';
    const truong = cap === 'CAP_1' ? 'nhuCauCap1' : 'nhuCauNVLGoc';
    const chonTruong = 'maHangHoa tenHangHoa donViTinh loaiHangHoa';

    const keHoachs = await KeHoachSanXuat.find({ trangThai: { $in: trangThaiLoc } })
      .populate(`${truong}.vatTu`, chonTruong)
      .populate('bangVatTuCanThiet.vatTu', chonTruong)
      .select(`maKeHoach toSanXuat trangThai ngayLap ${truong} bangVatTuCanThiet`);

    // KH cũ chưa bóc tách hai cấp → tạm dùng bảng hiển thị (hành vi cũ)
    const bangCua = (kh) => (kh[truong]?.length ? kh[truong] : kh.bangVatTuCanThiet) || [];

    // Gộp nhu cầu theo từng mã vật tư
    const gom = {};
    for (const kh of keHoachs) {
      for (const dong of bangCua(kh)) {
        if (!dong.vatTu) continue;
        const key = String(dong.vatTu._id);
        if (!gom[key]) {
          gom[key] = { vatTu: dong.vatTu, tongCanThiet: 0, keHoachs: [] };
        }
        const luong = Number(dong.tongCanThiet) || 0;
        gom[key].tongCanThiet += luong;
        gom[key].keHoachs.push({
          _id: kh._id,
          maKeHoach: kh.maKeHoach,
          toSanXuat: kh.toSanXuat,
          trangThai: kh.trangThai,
          ngayLap: kh.ngayLap,
          soLuong: luong,
        });
      }
    }

    const ids = Object.keys(gom);
    const tonKhos = await TonKho.find({ hangHoa: { $in: ids } }).select('hangHoa soLuong');
    const tonTheoVatTu = {};
    tonKhos.forEach((t) => { tonTheoVatTu[String(t.hangHoa)] = t.soLuong; });

    const danhSach = ids.map((id) => {
      const g = gom[id];
      const tongCanThiet = lamTronTheoDVT(g.tongCanThiet, g.vatTu.donViTinh);
      const tonKho = tonTheoVatTu[id] || 0;
      const conThieu = lamTronTheoDVT(Math.max(0, tongCanThiet - tonKho), g.vatTu.donViTinh);

      return {
        vatTu: g.vatTu,
        tongCanThiet,
        tonKho,
        conThieu,
        // % nhu cầu mà kho hiện đáp ứng được
        tyLeDapUng: tongCanThiet > 0
          ? Math.min(100, Math.round((tonKho / tongCanThiet) * 1000) / 10)
          : 100,
        soKeHoach: g.keHoachs.length,
        keHoachs: g.keHoachs.sort((a, b) => b.soLuong - a.soLuong),
      };
    });

    // Thiếu nhiều nhất lên đầu
    danhSach.sort((a, b) => b.conThieu - a.conThieu || b.tongCanThiet - a.tongCanThiet);

    // ── Lật ngược góc nhìn: từng KẾ HOẠCH đang thiếu những gì ──────────────
    // Quy tắc phân bổ tồn kho: LẬP TRƯỚC ĐƯỢC CẤP TRƯỚC (theo ngayLap, rồi tới maKeHoach).
    // Kế hoạch lập sau gánh phần thiếu — phản ánh đúng thực tế xuất kho theo thứ tự.
    const theoKeHoach = {};
    [...keHoachs]
      .sort((x, y) => new Date(x.ngayLap) - new Date(y.ngayLap) || String(x.maKeHoach).localeCompare(String(y.maKeHoach)))
      .forEach((kh, idx) => {
        theoKeHoach[String(kh._id)] = {
          _id: kh._id,
          maKeHoach: kh.maKeHoach,
          toSanXuat: kh.toSanXuat,
          trangThai: kh.trangThai,
          ngayLap: kh.ngayLap,
          uuTien: idx + 1, // 1 = được ưu tiên cấp vật tư trước
          soVatTu: bangCua(kh).length,
          vatTuThieu: [],
        };
      });

    for (const d of danhSach) {
      let conLai = d.tonKho;
      const theoUuTien = [...d.keHoachs].sort(
        (x, y) => (theoKeHoach[String(x._id)]?.uuTien || 0) - (theoKeHoach[String(y._id)]?.uuTien || 0)
      );
      for (const k of theoUuTien) {
        const muc = theoKeHoach[String(k._id)];
        if (!muc) continue;
        const can = Number(k.soLuong) || 0;
        const duocCap = Math.max(0, Math.min(can, conLai));
        conLai -= duocCap;
        const thieu = lamTronTheoDVT(Math.max(0, can - duocCap), d.vatTu.donViTinh);
        if (thieu > 0) {
          muc.vatTuThieu.push({
            vatTu: d.vatTu,
            can: lamTronTheoDVT(can, d.vatTu.donViTinh),
            duocCap: lamTronTheoDVT(duocCap, d.vatTu.donViTinh),
            thieu,
          });
        }
      }
    }

    const dsTheoKeHoach = Object.values(theoKeHoach).map((k) => ({
      ...k,
      vatTuThieu: k.vatTuThieu.sort((x, y) => y.thieu - x.thieu),
      soVatTuThieu: k.vatTuThieu.length,
      dayDuVatTu: k.vatTuThieu.length === 0,
    }));
    dsTheoKeHoach.sort((x, y) => y.soVatTuThieu - x.soVatTuThieu || x.uuTien - y.uuTien);

    res.json({
      trangThaiLoc,
      cap,
      soKeHoach: keHoachs.length,
      soVatTu: danhSach.length,
      soVatTuThieu: danhSach.filter((d) => d.conThieu > 0).length,
      soKeHoachThieu: dsTheoKeHoach.filter((k) => !k.dayDuVatTu).length,
      danhSach,
      theoKeHoach: dsTheoKeHoach,
    });
  } catch (error) {
    logger.error('tongHopNhuCauVatTu failed', { message: error.message });
    res.status(500).json({
      message: 'Lỗi khi tổng hợp nhu cầu vật tư',
      error: process.env.NODE_ENV === 'production' ? undefined : error.message,
    });
  }
};
