// MOD-3 · Định mức BOM — SRS Bước 5 F3.1, story US-QD-01.
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import HangHoa from '../models/HangHoa.js';
import { DinhMucBOM, DinhMucBOMChiTiet } from '../models/BomKeHoach.js';
import { r4 } from '../services/giaVon.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { docSoFile, docChuoiFile, khoaMa, kiemDanhSachImport, soDong } from '../utils/docFile.js';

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

// Ghi MỘT định mức trong transaction của người gọi (lưu từ form và import Excel dùng chung) → { id, taoMoi }
async function ghiBOM(thanhPham, cacDong, t) {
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
}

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

  const { id, taoMoi } = await sequelize.transaction((t) => ghiBOM(thanhPham, cacDong, t));

  res.status(taoMoi ? 201 : 200).json(await taiBOM(id));
};

// F3.1 · DELETE /api/bom/:id — ADMIN. Kế hoạch đã lập không bị ảnh hưởng: nhu cầu của chúng đã lưu sẵn (KHSX_NhuCau)
export const xoaBOM = async (req, res) => {
  const bom = await taiBOM(req.params.id);
  await bom.destroy(); // dòng chi tiết xoá theo ON DELETE CASCADE
  res.json({ message: 'Đã xoá Định mức BOM' });
};

// POST /api/bom/import — ADMIN, QUAN_DOC (US-QD-07). Thân: { items: [{ dong, maThanhPham, maVatTu, soLuong, haoHut }] } — mỗi dòng một vật tư.
// Các dòng cùng maThanhPham gộp thành MỘT định mức và THAY THẾ định mức đang có của sản phẩm đó (như lưu từ form).
// Có dòng lỗi (kể cả vòng lặp) thì KHÔNG ghi định mức nào — cả file trong một transaction.
export const importBOM = async (req, res) => {
  const { items } = req.body;
  const loiKhung = kiemDanhSachImport(items, 10000);
  if (loiKhung) throw new LoiNghiepVu(400, loiKhung);

  const hang = new Map((await HangHoa.findAll({ attributes: HANG })).map((h) => [khoaMa(h.maHangHoa), h]));
  const dongLoi = [];
  const theoTP = new Map();   // id thành phẩm → { thanhPham, dong (dòng đầu), cacDong }
  items.forEach((it, i) => {
    const dong = soDong(it, i);
    const maTP = docChuoiFile(it?.maThanhPham);
    const maVT = docChuoiFile(it?.maVatTu);
    const loi = (lyDo) => dongLoi.push({ dong, ma: maTP || maVT, lyDo });
    if (!maTP) return loi('Thiếu mã sản phẩm');
    if (!maVT) return loi('Thiếu mã vật tư');
    const tp = hang.get(khoaMa(maTP));
    const vt = hang.get(khoaMa(maVT));
    if (!tp) return loi(`Không có mã sản phẩm "${maTP}" trong danh mục hàng hoá`);
    if (tp.loaiHangHoa === 'VAT_TU') return loi(`"${maTP}" là Vật tư — sản phẩm phải là Thành phẩm hoặc Bán thành phẩm`);
    if (!vt) return loi(`Không có mã vật tư "${maVT}" trong danh mục hàng hoá`);
    if (vt.id === tp.id) return loi('Sản phẩm không thể là vật tư của chính nó');
    const sl = docSoFile(it.soLuong, 'Số lượng định mức', { duong: true });
    if (sl.loi) return loi(sl.loi);
    const hh = docSoFile(it.haoHut, 'Hao hụt (%)', { choTrong: true });
    if (hh.loi) return loi(hh.loi);
    if (hh.so > 100) return loi('Hao hụt (%) phải từ 0 đến 100');
    if (!theoTP.has(tp.id)) theoTP.set(tp.id, { thanhPham: tp, dong, cacDong: [] });
    theoTP.get(tp.id).cacDong.push({ vatTuId: vt.id, soLuong: sl.so, haoHut_PhanTram: hh.so });
  });

  const baoLoi = () => {
    dongLoi.sort((a, b) => a.dong - b.dong);
    return res.status(400).json({ message: `File có ${dongLoi.length} dòng lỗi — chưa ghi định mức nào. Hãy sửa file rồi nạp lại.`, dongLoi });
  };
  if (dongLoi.length) return baoLoi();

  const tenTheoId = new Map([...hang.values()].map((h) => [h.id, `[${h.maHangHoa}] ${h.tenHangHoa}`]));
  let created = 0;
  let updated = 0;
  try {
    await sequelize.transaction(async (t) => {
      for (const nhom of theoTP.values()) {
        try {
          const kq = await ghiBOM(nhom.thanhPham, gopDongTrung(nhom.cacDong, (id) => tenTheoId.get(id)), t);
          if (kq.taoMoi) created += 1; else updated += 1;
        } catch (err) {
          if (!(err instanceof LoiNghiepVu)) throw err;
          dongLoi.push({ dong: nhom.dong, ma: nhom.thanhPham.maHangHoa, lyDo: err.message });
          throw err;   // huỷ cả transaction
        }
      }
    });
  } catch (err) {
    if (dongLoi.length) return baoLoi();
    throw err;
  }
  res.json({ message: `Đã thêm ${created} định mức mới, thay thế ${updated} định mức.`, created, updated });
};
