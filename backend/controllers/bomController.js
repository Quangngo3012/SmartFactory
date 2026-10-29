// MOD-3 · Định mức BOM — SRS Bước 5 F3.1, story US-QD-01.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import HangHoa from '../models/HangHoa.js';
import { DinhMucBOM, DinhMucBOMChiTiet } from '../models/BomKeHoach.js';
import { r4 } from '../services/giaVon.js';
import { LoiNghiepVu } from '../utils/loi.js';

const HANG = ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'];
const BAO_GOM = [
  { model: HangHoa, as: 'thanhPham', attributes: HANG },
  { model: DinhMucBOMChiTiet, as: 'danhSachVatTu', include: [{ model: HangHoa, as: 'vatTu', attributes: HANG }] },
];
const THU_TU_DONG = [{ model: DinhMucBOMChiTiet, as: 'danhSachVatTu' }, 'id', 'ASC'];

async function taiBOM(id, transaction) {
  const bom = await DinhMucBOM.findByPk(id, { include: BAO_GOM, order: [THU_TU_DONG], transaction });
  if (!bom) throw new LoiNghiepVu(404, 'Không tìm thấy Định mức BOM');
  return bom;
}

// Một vật tư nhập 2 dòng: cùng % hao hụt → cộng dồn (giữ được BOM cố ý tách dòng như "Túi simili Combo gối");
// khác % hao hụt → không đoán được ý người nhập → báo để tự gộp
function gopDongTrung(danhSach, tenTheoId) {
  const theoVatTu = new Map();
  for (const d of danhSach) {
    const dong = { vatTuId: d.vatTuId, soLuong: r4(d.soLuong), haoHut_PhanTram: Math.round((d.haoHut_PhanTram || 0) * 100) / 100 };
    const cu = theoVatTu.get(dong.vatTuId);
    if (!cu) { theoVatTu.set(dong.vatTuId, dong); continue; }
    if (cu.haoHut_PhanTram !== dong.haoHut_PhanTram) {
      throw new LoiNghiepVu(400, `Vật tư ${tenTheoId(dong.vatTuId)} có 2 dòng với hao hụt khác nhau `
        + `(${cu.haoHut_PhanTram}% và ${dong.haoHut_PhanTram}%) — hãy gộp thành một dòng`);
    }
    cu.soLuong = r4(cu.soLuong + dong.soLuong);
  }
  return [...theoVatTu.values()];
}

// F3.1 · GET /api/bom — mọi vai trò
export const getDanhSachBOM = async (req, res) => {
  res.json(await DinhMucBOM.findAll({ include: BAO_GOM, order: [['createdAt', 'DESC'], ['id', 'DESC'], THU_TU_DONG] }));
};

// F3.1 · GET /api/bom/:id — mọi vai trò
export const getChiTietBOM = async (req, res) => {
  res.json(await taiBOM(req.params.id));
};

// F3.1 · POST /api/bom — ADMIN, QUAN_DOC. Tạo mới (201) hoặc THAY THẾ BOM đang có của sản phẩm (200)
export const luuDinhMucBOM = async (req, res) => {
  const { thanhPhamId, danhSachVatTu } = req.body;
  const thanhPham = await HangHoa.findByPk(thanhPhamId);
  if (!thanhPham || thanhPham.loaiHangHoa === 'VAT_TU') {
    throw new LoiNghiepVu(400, 'Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)');
  }
  const dsVatTu = await HangHoa.findAll({ where: { id: [...new Set(danhSachVatTu.map((d) => d.vatTuId))] } });
  const theoId = new Map(dsVatTu.map((h) => [h.id, h]));
  for (const d of danhSachVatTu) if (!theoId.has(d.vatTuId)) throw new LoiNghiepVu(400, `Không tìm thấy vật tư ID ${d.vatTuId}`);
  const cacDong = gopDongTrung(danhSachVatTu, (id) => `[${theoId.get(id).maHangHoa}] ${theoId.get(id).tenHangHoa}`);

  const { id, taoMoi } = await sequelize.transaction(async (t) => {
    // US-QD-01 AC5 — chặn vòng lặp NGAY LÚC LƯU (bản gốc chỉ phát hiện lúc bóc tách): với từng vật tư, đi xuôi theo các BOM
    // đang dùng xem có quay về sản phẩm này không — hàm SQL fn_VongLapBOM (S3), trong cùng transaction
    for (const d of cacDong) {
      const [vong] = await sequelize.query('SELECT duongDi FROM dbo.fn_VongLapBOM(:tp, :vt)',
        { replacements: { tp: thanhPham.id, vt: d.vatTuId }, type: QueryTypes.SELECT, transaction: t });
      if (vong) throw new LoiNghiepVu(400, `Định mức tạo vòng lặp: ${vong.duongDi}`);
    }

    // Mỗi sản phẩm chỉ MỘT BOM đang dùng (chỉ mục duy nhất có điều kiện UX_BOM_MotBanHieuLuc): đã có thì thay toàn bộ dòng
    const cu = await DinhMucBOM.findOne({ where: { thanhPhamId: thanhPham.id }, order: [['id', 'DESC']], transaction: t });
    const bom = cu || await DinhMucBOM.create({ thanhPhamId: thanhPham.id }, { transaction: t });
    if (cu) {
      await DinhMucBOMChiTiet.destroy({ where: { bomId: cu.id }, transaction: t });
      await cu.update({ trangThai: 'DANG_SU_DUNG', ngayHieuLuc: new Date() }, { transaction: t });
    }
    await DinhMucBOMChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, bomId: bom.id })), { transaction: t });
    return { id: bom.id, taoMoi: !cu };
  });

  res.status(taoMoi ? 201 : 200).json(await taiBOM(id));
};

// F3.1 · DELETE /api/bom/:id — ADMIN. Kế hoạch đã lập không bị ảnh hưởng: nhu cầu của chúng đã lưu sẵn (KHSX_NhuCau)
export const xoaBOM = async (req, res) => {
  const bom = await taiBOM(req.params.id);
  await bom.destroy(); // dòng chi tiết xoá theo ON DELETE CASCADE
  res.json({ message: 'Đã xoá Định mức BOM' });
};
