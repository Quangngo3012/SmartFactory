// MOD-4 · Lệnh sản xuất — SRS Bước 5 F4.1–F4.3, story US-QD-04, US-QD-05.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { KeHoachSanXuat, KHSXThanhPham } from '../models/BomKeHoach.js';
import { LenhSanXuat, LenhSXSanPham, TRANG_THAI_LENH } from '../models/SanXuatQC.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import { khoaLenh, dongBoKetQuaQC, hoanThanhKeHoachCuaLenh } from '../services/dongBoQC.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat } from '../utils/danhMucHopLe.js';
import { sinhMa } from '../utils/sinhMa.js';

const HANG = ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'];
const BAO_GOM = [
  { model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] },
  { model: KeHoachSanXuat, as: 'keHoach', attributes: ['id', 'maKeHoach', 'trangThai'] },
  { model: NguoiDung, as: 'nguoiPhatLenh', attributes: ['id', 'hoTen'] },
  { model: LenhSXSanPham, as: 'danhSachSanPham', include: [{ model: HangHoa, as: 'sanPham', attributes: HANG }] },
];
const THU_TU_DONG = [{ model: LenhSXSanPham, as: 'danhSachSanPham' }, 'id', 'ASC'];
// Hai trạng thái CUỐI. Ba trạng thái còn lại do hệ thống tự tính từ tiến độ + kết quả QC (services/dongBoQC.js)
const TRANG_THAI_CUOI = ['HOAN_THANH', 'DA_HUY'];

async function taiLenh(id, transaction) {
  const lenh = await LenhSanXuat.findByPk(id, { include: BAO_GOM, order: [THU_TU_DONG], transaction });
  if (!lenh) throw new LoiNghiepVu(404, 'Không tìm thấy lệnh sản xuất');
  return lenh;
}

// Đơn gấp không qua kế hoạch: sản phẩm do người dùng nhập — phải là Thành phẩm / Bán thành phẩm; trùng mã thì cộng dồn
// (tiến độ ghi theo từng sản phẩm, hai dòng cùng mã sẽ không biết ghi vào dòng nào)
async function chuanHoaSanPham(danhSach) {
  if (!Array.isArray(danhSach) || danhSach.length === 0) throw new LoiNghiepVu(400, 'Cần có ít nhất một sản phẩm');
  const cacMa = await HangHoa.findAll({ where: { id: [...new Set(danhSach.map((d) => d.sanPhamId))] } });
  const theoId = new Map(cacMa.map((h) => [h.id, h]));
  const gop = new Map();
  for (const d of danhSach) {
    const hh = theoId.get(d.sanPhamId);
    if (!hh) throw new LoiNghiepVu(400, `Không tìm thấy hàng hoá ID ${d.sanPhamId}`);
    if (hh.loaiHangHoa === 'VAT_TU') {
      throw new LoiNghiepVu(400, `[${hh.maHangHoa}] ${hh.tenHangHoa} là vật tư — lệnh sản xuất chỉ cho Thành phẩm / Bán thành phẩm`);
    }
    gop.set(d.sanPhamId, (gop.get(d.sanPhamId) || 0) + d.soLuongYeuCau);
  }
  return [...gop].map(([sanPhamId, soLuongYeuCau]) => ({ sanPhamId, soLuongYeuCau }));
}

// F4.1 · GET /api/lenhsx — mọi vai trò. ?trangThai=A,B · ?toSanXuatId= · ?keHoachId=
export const getDanhSachLenh = async (req, res) => {
  const where = {};
  if (req.query.trangThai) where.trangThai = String(req.query.trangThai).split(',').filter((t) => TRANG_THAI_LENH.includes(t));
  if (req.query.toSanXuatId) where.toSanXuatId = parseInt(req.query.toSanXuatId, 10) || 0;
  if (req.query.keHoachId) where.keHoachId = parseInt(req.query.keHoachId, 10) || 0;
  res.json(await LenhSanXuat.findAll({ where, include: BAO_GOM, order: [['ngayPhatLenh', 'DESC'], ['id', 'DESC'], THU_TU_DONG] }));
};

// F4.1 · GET /api/lenhsx/:id — ADMIN, QUAN_DOC, THU_KHO
export const getChiTietLenh = async (req, res) => {
  res.json(await taiLenh(req.params.id));
};

// F4.1 · POST /api/lenhsx — ADMIN, QUAN_DOC
export const taoLenh = async (req, res) => {
  const { keHoachId, ngayYeuCau, ghiChu } = req.body;
  const id = await sequelize.transaction(async (t) => {
    let danhSach;
    let toKeHoach = null;
    if (keHoachId) {
      // Khoá dòng kế hoạch: hai người phát lệnh cùng lúc cho một kế hoạch thì người sau phải thấy lệnh của người trước
      const [kh] = await sequelize.query(
        'SELECT Id, trangThai, toSanXuatId FROM dbo.KeHoachSanXuat WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id',
        { replacements: { id: keHoachId }, type: QueryTypes.SELECT, transaction: t });
      if (!kh) throw new LoiNghiepVu(404, 'Không tìm thấy kế hoạch sản xuất');
      if (kh.trangThai !== 'DA_DUYET') throw new LoiNghiepVu(400, 'Chỉ phát lệnh từ kế hoạch đã duyệt'); // US-QD-04 AC4 🔧
      const daCo = await LenhSanXuat.findOne({ where: { keHoachId, trangThai: TRANG_THAI_LENH.filter((s) => s !== 'DA_HUY') }, transaction: t });
      if (daCo) throw new LoiNghiepVu(400, `Kế hoạch đã được phát lệnh (${daCo.maLenh})`);
      // Sản phẩm + số lượng LẤY THEO KẾ HOẠCH (US-QD-04 AC1) — danh sách trình duyệt gửi lên bị bỏ qua
      danhSach = (await KHSXThanhPham.findAll({ where: { keHoachId }, order: [['id', 'ASC']], transaction: t }))
        .map((d) => ({ sanPhamId: d.thanhPhamId, soLuongYeuCau: Number(d.soLuongSanXuat) }));
      toKeHoach = kh.toSanXuatId;
    } else {
      danhSach = await chuanHoaSanPham(req.body.danhSachSanPham);
    }
    // Bỏ trống → tổ của kế hoạch. Tổ của kế hoạch đã duyệt vẫn phát lệnh được dù sau đó tổ bị ngừng sử dụng
    const to = await layToSanXuat(req.body.toSanXuatId || toKeHoach, { hienTai: toKeHoach, transaction: t });

    const lenh = await LenhSanXuat.create({
      maLenh: await sinhMa('LS', t),
      keHoachId: keHoachId || null,
      toSanXuatId: to.id,
      ngayYeuCau: ngayYeuCau || null,
      nguoiPhatLenhId: req.user.id,
      ghiChu: ghiChu || '',
    }, { transaction: t });
    await LenhSXSanPham.bulkCreate(danhSach.map((d) => ({ ...d, lenhId: lenh.id })), { transaction: t });
    // Kế hoạch GIỮ NGUYÊN Đã duyệt → vật tư vẫn giữ chỗ tới khi lệnh hoàn thành (Q1). Bản gốc đặt Hoàn thành ngay lúc phát lệnh 🔧
    return lenh.id;
  });
  res.status(201).json(await taiLenh(id));
};

// F4.1 · PUT /api/lenhsx/:id — ADMIN, QUAN_DOC (US-QD-04 AC5–AC7). Chỉ lệnh CHƯA THỰC HIỆN: chưa có số đã làm, chưa có kết quả QC.
// Lệnh phát từ kế hoạch: sản phẩm + số lượng THEO KẾ HOẠCH (AC1) → chỉ sửa tổ, ngày yêu cầu, ghi chú; lệnh độc lập sửa được cả sản phẩm.
// Trường không gửi giữ giá trị cũ.
export const suaLenh = async (req, res) => {
  await sequelize.transaction(async (t) => {
    // Khoá lệnh như khi báo tiến độ: Quản đốc khác đang ghi số đã làm thì lần sửa phải chờ rồi thấy lệnh đã bắt đầu
    if (!await khoaLenh(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy lệnh sản xuất');
    const lenh = await taiLenh(req.params.id, t);
    if (lenh.trangThai !== 'CHUA_THUC_HIEN') {
      throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện`);
    }
    if (req.body.keHoachId !== undefined && (req.body.keHoachId || null) !== lenh.keHoachId) {
      throw new LoiNghiepVu(400, 'Không đổi được kế hoạch của lệnh — hãy xoá lệnh này và phát lệnh mới');
    }
    const doiSanPham = req.body.danhSachSanPham !== undefined;
    if (doiSanPham && lenh.keHoachId) {
      throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} phát từ kế hoạch ${lenh.keHoach.maKeHoach} — sản phẩm và số lượng theo kế hoạch, không sửa ở lệnh`);
    }
    // Tổ: bỏ trống giữ tổ cũ; tổ cũ đã ngừng dùng vẫn giữ được (giống sửa phiếu đề nghị)
    const to = await layToSanXuat(req.body.toSanXuatId || lenh.toSanXuatId, { hienTai: lenh.toSanXuatId, transaction: t });
    await lenh.update({
      toSanXuatId: to.id,
      ...(req.body.ngayYeuCau !== undefined && { ngayYeuCau: req.body.ngayYeuCau || null }),
      ...(req.body.ghiChu !== undefined && { ghiChu: req.body.ghiChu || '' }),
    }, { transaction: t });

    if (doiSanPham) {
      const danhSach = await chuanHoaSanPham(req.body.danhSachSanPham);
      // Phiếu QC (kể cả nháp) gắn theo từng sản phẩm của lệnh → đổi sản phẩm sẽ làm phiếu đó trỏ vào mã không còn trong lệnh
      const [qc] = await sequelize.query('SELECT COUNT(*) AS n FROM dbo.KiemTraChatLuong WHERE lenhSanXuatId = :id',
        { replacements: { id: lenh.id }, type: QueryTypes.SELECT, transaction: t });
      if (qc.n) throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã có phiếu kiểm tra chất lượng — không đổi sản phẩm được`);
      await LenhSXSanPham.destroy({ where: { lenhId: lenh.id }, transaction: t });
      await LenhSXSanPham.bulkCreate(danhSach.map((d) => ({ ...d, lenhId: lenh.id })), { transaction: t });
    }
  });
  res.json(await taiLenh(req.params.id));
};

// F4.2 · PATCH /api/lenhsx/:id/tiendo — ADMIN, QUAN_DOC. Body: { capNhat: [{ sanPhamId, soLuongDaLam }] }
export const capNhatTienDo = async (req, res) => {
  await sequelize.transaction(async (t) => {
    if (!await khoaLenh(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy lệnh sản xuất');
    const lenh = await taiLenh(req.params.id, t);
    if (TRANG_THAI_CUOI.includes(lenh.trangThai)) throw new LoiNghiepVu(400, 'Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy');

    const theoSanPham = new Map(lenh.danhSachSanPham.map((d) => [d.sanPhamId, d]));
    for (const { sanPhamId, soLuongDaLam } of req.body.capNhat) {
      const dong = theoSanPham.get(sanPhamId);
      if (!dong) throw new LoiNghiepVu(400, `Sản phẩm ID ${sanPhamId} không thuộc lệnh ${lenh.maLenh}`);
      // US-QD-05 AC5 🔧 — bản gốc âm thầm cắt về số yêu cầu, người dùng không biết số mình gõ bị đổi
      if (soLuongDaLam < 0 || soLuongDaLam > Number(dong.soLuongYeuCau)) {
        throw new LoiNghiepVu(400, 'Số lượng đã làm phải từ 0 đến số lượng yêu cầu');
      }
      await dong.update({ soLuongDaLam }, { transaction: t });
    }
    // Trạng thái tính lại ở MỘT chỗ cùng với kết quả QC: làm đủ mà QC chưa kết luận hết → Chờ QC, không tự hoàn thành
    await dongBoKetQuaQC(lenh.id, t);
  });
  res.json(await taiLenh(req.params.id));
};

// F4.3 · PATCH /api/lenhsx/:id/trangthai — ADMIN, QUAN_DOC. Đặt tay chỉ: HOAN_THANH (đóng lệnh làm thiếu số) hoặc DA_HUY
export const capNhatTrangThai = async (req, res) => {
  const { trangThai } = req.body;
  if (!TRANG_THAI_CUOI.includes(trangThai)) {
    throw new LoiNghiepVu(400, 'Trạng thái này do hệ thống tự tính theo tiến độ và kết quả QC — chỉ đặt tay được Hoàn thành hoặc Đã huỷ');
  }
  await sequelize.transaction(async (t) => {
    if (!await khoaLenh(req.params.id, t)) throw new LoiNghiepVu(404, 'Không tìm thấy lệnh sản xuất');
    const lenh = await taiLenh(req.params.id, t);
    if (TRANG_THAI_CUOI.includes(lenh.trangThai)) {
      throw new LoiNghiepVu(400, 'Lệnh đã hoàn thành hoặc đã huỷ — không đổi trạng thái được nữa');
    }
    if (trangThai === 'HOAN_THANH') {
      const dong = lenh.danhSachSanPham.map((d) => ({
        daLam: Number(d.soLuongDaLam), chot: Number(d.soLuongDat) + Number(d.soLuongHuy),
      }));
      if (dong.every((d) => d.daLam === 0)) {
        throw new LoiNghiepVu(400, 'Lệnh chưa có sản phẩm nào được làm — hãy huỷ lệnh thay vì hoàn thành');
      }
      // Chốt chặn: vòng QC không bị vô hiệu bằng một cú bấm (US-QD-05 AC3)
      if (dong.some((d) => d.chot < d.daLam)) {
        throw new LoiNghiepVu(400, 'Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này.');
      }
    }
    await lenh.update({ trangThai }, { transaction: t });
    if (trangThai === 'HOAN_THANH') await hoanThanhKeHoachCuaLenh(lenh, t);
    // Huỷ lệnh: kế hoạch vẫn Đã duyệt (vật tư vẫn giữ chỗ) → phát được lệnh mới cho kế hoạch đó
  });
  res.json(await taiLenh(req.params.id));
};

// F4.3 · DELETE /api/lenhsx/:id — ADMIN
export const xoaLenh = async (req, res) => {
  const lenh = await taiLenh(req.params.id);
  if (!['CHUA_THUC_HIEN', 'DA_HUY'].includes(lenh.trangThai)) {
    throw new LoiNghiepVu(400, 'Chỉ xóa được lệnh chưa thực hiện hoặc đã hủy');
  }
  try {
    await lenh.destroy(); // dòng sản phẩm xoá theo ON DELETE CASCADE
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      throw new LoiNghiepVu(400, 'Lệnh đã có phiếu kiểm tra chất lượng — không xoá được, hãy giữ ở trạng thái Đã huỷ');
    }
    throw err;
  }
  res.json({ message: 'Đã xóa lệnh sản xuất' });
};
