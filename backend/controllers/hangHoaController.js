import HangHoa from '../models/HangHoa.js';
import DinhMucBOM from '../models/DinhMucBOM.js';
import TonKho from '../models/TonKho.js';
import logger from '../utils/logger.js';

// @desc    Lấy danh sách hàng hoá
// @route   GET /api/hanghoa
// @access  Private
export const getDanhSachHangHoa = async (req, res) => {
  try {
    // Escape ký tự đặc biệt regex để chống ReDoS / regex injection từ input người dùng
    const kwEsc = req.query.keyword
      ? String(req.query.keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      : '';
    const keyword = req.query.keyword
      ? {
          $or: [
            { tenHangHoa: { $regex: kwEsc, $options: 'i' } },
            { maHangHoa: { $regex: kwEsc, $options: 'i' } }
          ],
        }
      : {};

    const loaiHangHoa = req.query.loaiHangHoa ? { loaiHangHoa: req.query.loaiHangHoa } : {};
    const toSanXuat = req.query.toSanXuat ? { toSanXuat: req.query.toSanXuat } : {};

    const filter = { ...keyword, ...loaiHangHoa, ...toSanXuat };

    if (req.query.page) {
      const page  = Math.max(1, Number(req.query.page));
      const limit = Math.min(100, Number(req.query.limit) || 20);
      const total = await HangHoa.countDocuments(filter);
      const data  = await HangHoa.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
      return res.json({ data, total, page, pages: Math.ceil(total / limit) });
    }

    const hangHoas = await HangHoa.find(filter).sort({ createdAt: -1 });
    res.json(hangHoas);
  } catch (error) {
    logger.error('getDanhSachHangHoa failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server khi lấy danh sách hàng hoá', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lấy chi tiết 1 hàng hoá
// @route   GET /api/hanghoa/:id
// @access  Private
export const getChiTietHangHoa = async (req, res) => {
  try {
    const hangHoa = await HangHoa.findById(req.params.id);
    if (hangHoa) {
      res.json(hangHoa);
    } else {
      res.status(404).json({ message: 'Không tìm thấy hàng hoá' });
    }
  } catch (error) {
    logger.error('getChiTietHangHoa failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tạo mới hàng hoá
// @route   POST /api/hanghoa
// @access  Private/Admin
export const taoHangHoa = async (req, res) => {
  try {
    const { maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, quyCach, toSanXuat, tonToiThieu, giaVon, donViMua, kieuQuyDoi, heSoQuyDoi } = req.body;

    const hangHoaExists = await HangHoa.findOne({ maHangHoa });
    if (hangHoaExists) {
      return res.status(400).json({ message: 'Mã hàng hoá đã tồn tại' });
    }

    const kieu = ['KHONG', 'CO_DINH', 'BIEN_THIEN'].includes(kieuQuyDoi) ? kieuQuyDoi : 'KHONG';
    const hangHoa = await HangHoa.create({
      maHangHoa,
      tenHangHoa,
      loaiHangHoa,
      donViTinh,
      quyCach,
      toSanXuat,
      tonToiThieu: Number(tonToiThieu) || 0,
      giaVon: Number(giaVon) || 0,
      donViMua: kieu === 'KHONG' ? '' : (donViMua || ''),
      kieuQuyDoi: kieu,
      heSoQuyDoi: kieu === 'CO_DINH' ? (Number(heSoQuyDoi) || 0) : 0,
    });

    res.status(201).json(hangHoa);
  } catch (error) {
    logger.error('taoHangHoa failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi tạo hàng hoá', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Cập nhật hàng hoá
// @route   PUT /api/hanghoa/:id
// @access  Private/Admin
export const capNhatHangHoa = async (req, res) => {
  try {
    const { tenHangHoa, loaiHangHoa, donViTinh, quyCach, toSanXuat, tonToiThieu, giaVon, donViMua, kieuQuyDoi, heSoQuyDoi } = req.body;

    const hangHoa = await HangHoa.findById(req.params.id);

    if (hangHoa) {
      hangHoa.tenHangHoa = tenHangHoa || hangHoa.tenHangHoa;
      hangHoa.loaiHangHoa = loaiHangHoa || hangHoa.loaiHangHoa;
      hangHoa.donViTinh = donViTinh || hangHoa.donViTinh;
      hangHoa.quyCach = quyCach !== undefined ? quyCach : hangHoa.quyCach;
      hangHoa.toSanXuat = toSanXuat !== undefined ? toSanXuat : hangHoa.toSanXuat;
      hangHoa.tonToiThieu = tonToiThieu !== undefined ? Number(tonToiThieu) : hangHoa.tonToiThieu;
      hangHoa.giaVon = giaVon !== undefined ? Number(giaVon) : hangHoa.giaVon;

      // Đơn vị mua & quy đổi
      if (kieuQuyDoi !== undefined) {
        const kieu = ['KHONG', 'CO_DINH', 'BIEN_THIEN'].includes(kieuQuyDoi) ? kieuQuyDoi : 'KHONG';
        hangHoa.kieuQuyDoi = kieu;
        hangHoa.donViMua = kieu === 'KHONG' ? '' : (donViMua !== undefined ? donViMua : hangHoa.donViMua);
        hangHoa.heSoQuyDoi = kieu === 'CO_DINH' ? (Number(heSoQuyDoi) || 0) : 0;
      }

      const updatedHangHoa = await hangHoa.save();
      res.json(updatedHangHoa);
    } else {
      res.status(404).json({ message: 'Không tìm thấy hàng hoá' });
    }
  } catch (error) {
    logger.error('capNhatHangHoa failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi cập nhật hàng hoá', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Đệ quy bóc tách BOM để tính giá thành vật tư
async function tinhGiaVatTuDeQuy(hangHoaId, soLuongCan, visited = new Set()) {
  if (visited.has(String(hangHoaId))) return { chiPhiVatTu: 0, chiTiet: [] };
  visited.add(String(hangHoaId));

  const bom = await DinhMucBOM.findOne({ thanhPhamId: hangHoaId, trangThai: 'DANG_SU_DUNG' })
    .populate('danhSachVatTu.vatTuId', 'maHangHoa tenHangHoa donViTinh loaiHangHoa giaVon');

  if (!bom) return { chiPhiVatTu: 0, chiTiet: [] };

  let tongChiPhi = 0;
  const chiTiet = [];

  for (const item of bom.danhSachVatTu) {
    const vt = item.vatTuId;
    if (!vt) continue;
    const heSoHaoHut = 1 + (item.haoHut_PhanTram || 0) / 100;
    const soLuongThucTe = soLuongCan * item.soLuong * heSoHaoHut;

    if (vt.loaiHangHoa === 'VAT_TU') {
      const chiPhi = soLuongThucTe * (vt.giaVon || 0);
      tongChiPhi += chiPhi;
      chiTiet.push({
        maHangHoa: vt.maHangHoa,
        tenHangHoa: vt.tenHangHoa,
        donViTinh: vt.donViTinh,
        loaiHangHoa: vt.loaiHangHoa,
        soLuongDinhMuc: item.soLuong,
        haoHut_PhanTram: item.haoHut_PhanTram || 0,
        soLuongThucTe,
        giaVon: vt.giaVon || 0,
        chiPhi,
        chiTietCon: [],
      });
    } else {
      // BAN_THANH_PHAM — tiếp tục bóc tách
      const con = await tinhGiaVatTuDeQuy(vt._id, soLuongThucTe, new Set(visited));
      tongChiPhi += con.chiPhiVatTu;
      chiTiet.push({
        maHangHoa: vt.maHangHoa,
        tenHangHoa: vt.tenHangHoa,
        donViTinh: vt.donViTinh,
        loaiHangHoa: vt.loaiHangHoa,
        soLuongDinhMuc: item.soLuong,
        haoHut_PhanTram: item.haoHut_PhanTram || 0,
        soLuongThucTe,
        giaVon: vt.giaVon || 0,
        chiPhi: con.chiPhiVatTu,
        chiTietCon: con.chiTiet,
      });
    }
  }

  return { chiPhiVatTu: tongChiPhi, chiTiet };
}

// @desc    Tính giá thành vật tư theo BOM
// @route   GET /api/hanghoa/:id/giachanh
// @access  Private
export const tinhGiaThanhBOM = async (req, res) => {
  try {
    const hangHoa = await HangHoa.findById(req.params.id);
    if (!hangHoa) return res.status(404).json({ message: 'Không tìm thấy hàng hoá' });

    const soLuong = Math.max(0.0001, Number(req.query.soLuong) || 1);
    const { chiPhiVatTu, chiTiet } = await tinhGiaVatTuDeQuy(hangHoa._id, soLuong);

    res.json({
      hangHoa: { _id: hangHoa._id, maHangHoa: hangHoa.maHangHoa, tenHangHoa: hangHoa.tenHangHoa, donViTinh: hangHoa.donViTinh },
      soLuong,
      chiPhiVatTu,
      chiPhiVatTuMoiDon: soLuong > 0 ? chiPhiVatTu / soLuong : 0,
      chiTiet,
    });
  } catch (error) {
    logger.error('tinhGiaThanhBOM failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi tính giá thành', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Import giá vốn hàng loạt từ JSON
// @route   POST /api/hanghoa/import-gia
// @access  Private/Admin
export const importGiaVon = async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ' });
    }

    let updated = 0;
    const notFound = [];

    for (const item of items) {
      const gia = Number(item.giaVon);
      if (!item.maHangHoa || isNaN(gia) || gia < 0) continue;
      const result = await HangHoa.updateOne(
        { maHangHoa: item.maHangHoa.trim() },
        { $set: { giaVon: gia } }
      );
      if (result.matchedCount > 0) updated++;
      else notFound.push(item.maHangHoa);
    }

    res.json({ message: `Đã cập nhật ${updated} mã hàng.`, updated, notFound });
  } catch (error) {
    logger.error('importGiaVon failed', { message: error.message });
    res.status(500).json({ message: 'Lỗi khi import giá vốn', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xoá hàng hoá
// @route   DELETE /api/hanghoa/:id
// @access  Private/Admin
export const xoaHangHoa = async (req, res) => {
  try {
    const hangHoa = await HangHoa.findById(req.params.id);
    if (!hangHoa) return res.status(404).json({ message: 'Không tìm thấy hàng hoá' });

    // Kiểm tra dependency trước khi xóa
    const [inBOM, inTonKho] = await Promise.all([
      DinhMucBOM.exists({ 'danhSachVatTu.vatTuId': req.params.id }),
      TonKho.exists({ hangHoa: req.params.id }),
    ]);

    if (inBOM) {
      return res.status(400).json({ message: 'Không thể xóa: hàng hoá đang được dùng trong BOM' });
    }
    if (inTonKho) {
      return res.status(400).json({ message: 'Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước.' });
    }

    await HangHoa.deleteOne({ _id: req.params.id });
    res.json({ message: 'Đã xoá hàng hoá' });
  } catch (error) {
    logger.error('xoaHangHoa failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi xoá hàng hoá', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
