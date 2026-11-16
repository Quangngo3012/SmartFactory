// MOD-2 · Hàng hoá — SRS Bước 5 F2.1 (danh mục) và F2.2 (import giá vốn định mức), story US-AD-04.
import { Op, QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import HangHoa from '../models/HangHoa.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat } from '../utils/danhMucHopLe.js';
import { mauLike } from '../utils/timKiem.js';
import { docSoFile, docChuoiFile, khoaMa, kiemDanhSachImport, soDong } from '../utils/docFile.js';

const TRUONG_SUA = ['tenHangHoa', 'loaiHangHoa', 'donViTinh', 'quyCach', 'tonToiThieu', 'giaVon'];
// Kèm tổ phụ trách (S4 — khoá ngoại) để giao diện hiện tên tổ, không phải tra lại danh mục
const KEM_TO = [{ model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] }];

async function timHangHoa(id) {
  const hh = await HangHoa.findByPk(id);
  if (!hh) throw new LoiNghiepVu(404, 'Không tìm thấy hàng hoá');
  return hh;
}

// Quy đổi đơn vị mua → đơn vị tồn (docs/DAC-TA-DON-VI-TINH-QUY-DOI.md): KHONG thì xoá đơn vị mua + hệ số,
// CO_DINH cần đơn vị mua + hệ số > 0 (để tự tính), BIEN_THIEN cần đơn vị mua (lượng thực đo nhập ở từng phiếu)
function chuanHoaQuyDoi({ kieuQuyDoi = 'KHONG', donViMua = '', heSoQuyDoi = 0 }) {
  if (kieuQuyDoi === 'KHONG') return { kieuQuyDoi, donViMua: '', heSoQuyDoi: 0 };
  if (!donViMua) throw new LoiNghiepVu(400, 'Mặt hàng có quy đổi phải ghi đơn vị mua (vd Cuộn, Bao)');
  if (kieuQuyDoi === 'CO_DINH' && !(heSoQuyDoi > 0)) {
    throw new LoiNghiepVu(400, 'Quy đổi cố định phải có hệ số lớn hơn 0 (1 đơn vị mua = bao nhiêu đơn vị tính)');
  }
  return { kieuQuyDoi, donViMua, heSoQuyDoi: kieuQuyDoi === 'CO_DINH' ? heSoQuyDoi : 0 };
}

// F2.1 · GET /api/hanghoa — có ?page → { data, total, page, pages }; không có → mảng (cho các ô chọn)
export const getDanhSachHangHoa = async (req, res) => {
  const { keyword, loaiHangHoa, toSanXuatId } = req.query;
  const where = {};
  if (keyword) {
    const mau = mauLike(keyword);
    where[Op.or] = [{ maHangHoa: { [Op.like]: mau } }, { tenHangHoa: { [Op.like]: mau } }];
  }
  if (loaiHangHoa) where.loaiHangHoa = String(loaiHangHoa);
  if (toSanXuatId) where.toSanXuatId = Number(toSanXuatId) || 0;
  const order = [['createdAt', 'DESC'], ['id', 'DESC']];

  // Tổ trưởng chỉ cần chọn hàng cho phiếu đề nghị — không xem giá vốn định mức (Q3)
  const attributes = req.user.vaiTro === 'TO_TRUONG' ? { exclude: ['giaVon'] } : undefined;

  if (!req.query.page) return res.json(await HangHoa.findAll({ where, order, attributes, include: KEM_TO }));

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { count, rows } = await HangHoa.findAndCountAll({ where, order, attributes, include: KEM_TO, limit, offset: (page - 1) * limit });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F2.1 · POST /api/hanghoa — ADMIN
export const taoHangHoa = async (req, res) => {
  const b = req.body;
  if (await HangHoa.count({ where: { maHangHoa: b.maHangHoa } })) throw new LoiNghiepVu(400, 'Mã hàng hoá đã tồn tại');
  const to = await layToSanXuat(b.toSanXuatId, { batBuoc: false });

  const hh = await HangHoa.create({
    maHangHoa: b.maHangHoa,
    tenHangHoa: b.tenHangHoa,
    loaiHangHoa: b.loaiHangHoa,
    donViTinh: b.donViTinh,
    quyCach: b.quyCach ?? '',
    toSanXuatId: to?.id ?? null,
    tonToiThieu: b.tonToiThieu ?? 0,
    giaVon: b.giaVon ?? 0,
    ...chuanHoaQuyDoi(b),
  });
  res.status(201).json(await hh.reload({ include: KEM_TO }));
};

// F2.1 · PUT /api/hanghoa/:id — ADMIN. Mã hàng KHÔNG đổi được: đã in trên phiếu, thẻ kho, BOM
export const capNhatHangHoa = async (req, res) => {
  const hh = await timHangHoa(req.params.id);
  const b = req.body;
  if (b.maHangHoa !== undefined && String(b.maHangHoa).trim() !== hh.maHangHoa) {
    throw new LoiNghiepVu(400, 'Không đổi được mã hàng hoá — mã đã dùng trên chứng từ. Hãy tạo mã mới nếu cần.');
  }

  for (const truong of TRUONG_SUA) if (b[truong] !== undefined) hh[truong] = b[truong];
  if (b.toSanXuatId !== undefined) {
    hh.toSanXuatId = (await layToSanXuat(b.toSanXuatId, { batBuoc: false, hienTai: hh.toSanXuatId }))?.id ?? null;
  }
  if (b.kieuQuyDoi !== undefined || b.donViMua !== undefined || b.heSoQuyDoi !== undefined) {
    Object.assign(hh, chuanHoaQuyDoi({
      kieuQuyDoi: b.kieuQuyDoi ?? hh.kieuQuyDoi,
      donViMua: b.donViMua ?? hh.donViMua,
      heSoQuyDoi: b.heSoQuyDoi ?? hh.heSoQuyDoi,
    }));
  }
  await hh.save();
  res.json(await hh.reload({ include: KEM_TO }));
};

// F2.1 · DELETE /api/hanghoa/:id — ADMIN
export const xoaHangHoa = async (req, res) => {
  const hh = await timHangHoa(req.params.id);

  const [tt] = await sequelize.query(`
    SELECT CASE WHEN EXISTS (SELECT 1 FROM dbo.DinhMucBOM WHERE thanhPhamId = :id)
                  OR EXISTS (SELECT 1 FROM dbo.DinhMucBOM_ChiTiet WHERE vatTuId = :id) THEN 1 ELSE 0 END AS trongBOM,
           ISNULL((SELECT soLuong + soLuongCachLy FROM dbo.TonKho WHERE hangHoaId = :id), 0) AS tonKho`,
  { replacements: { id: hh.id }, type: QueryTypes.SELECT });
  if (tt.trongBOM) throw new LoiNghiepVu(400, 'Không thể xóa: hàng hoá đang được dùng trong BOM');
  if (tt.tonKho > 0) throw new LoiNghiepVu(400, 'Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước.');

  try {
    await sequelize.transaction(async (t) => {
      // Dòng tồn kho rỗng (0) không phải chứng từ → xoá cùng; còn thẻ kho / phiếu thì khoá ngoại chặn ở bước sau
      await sequelize.query('DELETE dbo.TonKho WHERE hangHoaId = :id', { replacements: { id: hh.id }, transaction: t });
      await hh.destroy({ transaction: t });
    });
  } catch (err) {
    // 12 khoá ngoại trỏ tới HangHoa (thẻ kho, phiếu, kế hoạch, lệnh, QC…) — CSDL tự chặn, không phải đếm từng bảng
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      throw new LoiNghiepVu(400, 'Mặt hàng đã có chứng từ, không xoá được');
    }
    throw err;
  }
  res.json({ message: 'Đã xoá hàng hoá' });
};

// ---------- F2.2 · Import giá vốn định mức ----------

// Đọc một ô giá vốn từ CSV → { gia } hoặc { loi }. Chặn kiểu "15.000" (dấu chấm phân cách nghìn của người Việt):
// Number("15.000") = 15 → giá vốn sai 1.000 lần mà không ai biết.
export function docGiaVon(giaTri) {
  if (typeof giaTri === 'number') {
    if (!Number.isFinite(giaTri)) return { loi: 'Giá vốn không phải số' };
    if (giaTri < 0) return { loi: 'Giá vốn không được âm' };
    return { gia: Math.round(giaTri * 10000) / 10000 };
  }
  const s = String(giaTri ?? '').trim();
  if (!s) return { loi: 'Thiếu giá vốn' };
  if (/^-/.test(s)) return { loi: `Giá vốn không được âm (${s})` };
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return { loi: `"${s}" có dấu chấm phân cách hàng nghìn — hãy ghi số liền (vd 15000)` };
  if (!/^\d+(\.\d+)?$/.test(s)) return { loi: `Giá vốn không phải số ("${s}")` };
  const gia = Number(s);
  if (gia > 99999999999999) return { loi: 'Giá vốn quá lớn' };
  return { gia: Math.round(gia * 10000) / 10000 };
}

// F2.2 · POST /api/hanghoa/import-gia — ADMIN. Thân: { items: [{ dong, maHangHoa, giaVon }] } (dong = số dòng trong file)
export const importGiaVon = async (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) throw new LoiNghiepVu(400, 'Danh sách giá vốn trống hoặc không đúng dạng');
  if (items.length > 5000) throw new LoiNghiepVu(400, 'Mỗi lần import tối đa 5.000 dòng');

  const dongLoi = [];
  const hopLe = [];
  const daGap = new Map(); // mã → dòng đầu tiên, để báo mã lặp lại trong file
  items.forEach((it, i) => {
    const dong = Number.isInteger(it?.dong) ? it.dong : i + 2; // dòng 1 là tiêu đề
    const ma = String(it?.maHangHoa ?? '').trim();
    const { gia, loi } = docGiaVon(it?.giaVon);
    if (!ma) dongLoi.push({ dong, ma, lyDo: 'Thiếu mã hàng hoá' });
    else if (loi) dongLoi.push({ dong, ma, lyDo: loi });
    else if (daGap.has(ma.toUpperCase())) dongLoi.push({ dong, ma, lyDo: `Mã lặp lại (đã có ở dòng ${daGap.get(ma.toUpperCase())})` });
    else {
      daGap.set(ma.toUpperCase(), dong);
      hopLe.push({ ma, gia });
    }
  });

  // Một transaction: lỗi giữa chừng (mất kết nối…) thì không dòng nào được ghi — không để "nửa vời"
  const notFound = [];
  let updated = 0;
  await sequelize.transaction(async (t) => {
    for (const { ma, gia } of hopLe) {
      const [soDong] = await HangHoa.update({ giaVon: gia }, { where: { maHangHoa: ma }, transaction: t });
      if (soDong > 0) updated += 1;
      else notFound.push(ma);
    }
  });

  res.json({ message: `Đã cập nhật ${updated} mã hàng.`, updated, notFound, dongLoi });
};

// ---------- Import danh mục hàng hoá từ Excel (US-AD-07) ----------

const TEN_LOAI = new Map([
  ['VAT_TU', 'VAT_TU'], ['VẬT TƯ', 'VAT_TU'], ['NVL', 'VAT_TU'], ['NGUYÊN VẬT LIỆU', 'VAT_TU'],
  ['BAN_THANH_PHAM', 'BAN_THANH_PHAM'], ['BÁN THÀNH PHẨM', 'BAN_THANH_PHAM'], ['BTP', 'BAN_THANH_PHAM'],
  ['THANH_PHAM', 'THANH_PHAM'], ['THÀNH PHẨM', 'THANH_PHAM'], ['TP', 'THANH_PHAM'],
]);

// POST /api/hanghoa/import — ADMIN. Thân: { items: [{ dong, maHangHoa, tenHangHoa, loaiHangHoa, donViTinh, quyCach, tonToiThieu, giaVon, toSanXuat }] }
// Mã chưa có → thêm; mã đã có → cập nhật (ô để trống giữ giá trị cũ). CÓ DÒNG LỖI THÌ KHÔNG GHI DÒNG NÀO: người dùng sửa file rồi nạp lại,
// không phải dò xem dòng nào đã vào dòng nào chưa.
export const importHangHoa = async (req, res) => {
  const { items } = req.body;
  const loiKhung = kiemDanhSachImport(items);
  if (loiKhung) throw new LoiNghiepVu(400, loiKhung);

  const dsTo = await ToSanXuat.findAll({ attributes: ['id', 'maTo', 'tenTo', 'trangThai'] });
  const timTo = (s) => dsTo.find((t) => khoaMa(t.maTo) === khoaMa(s) || khoaMa(t.tenTo) === khoaMa(s));
  const daCo = new Map((await HangHoa.findAll()).map((h) => [khoaMa(h.maHangHoa), h]));

  const dongLoi = [];
  const hopLe = [];
  const daGap = new Map();
  items.forEach((it, i) => {
    const dong = soDong(it, i);
    const ma = docChuoiFile(it?.maHangHoa);
    const loi = (lyDo) => dongLoi.push({ dong, ma, lyDo });
    if (!ma) return loi('Thiếu mã hàng hoá');
    if (ma.length > 50) return loi('Mã hàng hoá tối đa 50 ký tự');
    if (daGap.has(khoaMa(ma))) return loi(`Mã lặp lại (đã có ở dòng ${daGap.get(khoaMa(ma))})`);
    daGap.set(khoaMa(ma), dong);

    const cu = daCo.get(khoaMa(ma));
    const ten = docChuoiFile(it.tenHangHoa);
    const dvt = docChuoiFile(it.donViTinh);
    const tenLoai = docChuoiFile(it.loaiHangHoa);
    const loai = TEN_LOAI.get(khoaMa(tenLoai));
    if (!cu && !ten) return loi('Thiếu tên hàng hoá');
    if (!cu && !dvt) return loi('Thiếu đơn vị tính');
    if (!cu && !tenLoai) return loi('Thiếu loại hàng (Vật tư / Bán thành phẩm / Thành phẩm)');
    if (tenLoai && !loai) return loi(`Loại hàng "${tenLoai}" không hợp lệ — ghi Vật tư, Bán thành phẩm hoặc Thành phẩm`);
    if (ten.length > 300) return loi('Tên hàng hoá tối đa 300 ký tự');
    if (dvt.length > 30) return loi('Đơn vị tính tối đa 30 ký tự');
    const quyCach = docChuoiFile(it.quyCach);
    if (quyCach.length > 300) return loi('Quy cách tối đa 300 ký tự');

    const tonTT = docSoFile(it.tonToiThieu, 'Tồn tối thiểu', { choTrong: true, macDinh: null });
    if (tonTT.loi) return loi(tonTT.loi);
    const gia = docSoFile(it.giaVon, 'Giá vốn', { choTrong: true, macDinh: null });
    if (gia.loi) return loi(gia.loi);

    const tenTo = docChuoiFile(it.toSanXuat);
    const to = tenTo ? timTo(tenTo) : null;
    if (tenTo && !to) return loi(`Không có tổ sản xuất "${tenTo}" trong danh mục`);
    if (to && !to.trangThai) return loi(`Tổ sản xuất "${to.tenTo}" đã ngừng sử dụng`);

    // Đổi loại của mã đang là sản phẩm có BOM thành Vật tư thì BOM đó vô nghĩa → chặn ở bước ghi (kiểm CSDL)
    hopLe.push({
      dong, ma, cu,
      giaTri: {
        ...(ten && { tenHangHoa: ten }), ...(loai && { loaiHangHoa: loai }), ...(dvt && { donViTinh: dvt }),
        ...(quyCach && { quyCach }), ...(tonTT.so !== null && { tonToiThieu: tonTT.so }), ...(gia.so !== null && { giaVon: gia.so }),
        ...(to && { toSanXuatId: to.id }),
      },
    });
  });

  // Mã đang có BOM (là sản phẩm) không được đổi thành Vật tư
  const doiThanhVatTu = hopLe.filter((d) => d.cu && d.cu.loaiHangHoa !== 'VAT_TU' && d.giaTri.loaiHangHoa === 'VAT_TU');
  if (doiThanhVatTu.length) {
    const coBOM = await sequelize.query('SELECT DISTINCT thanhPhamId FROM dbo.DinhMucBOM WHERE thanhPhamId IN (:ids)',
      { replacements: { ids: doiThanhVatTu.map((d) => d.cu.id) }, type: QueryTypes.SELECT });
    const idCoBOM = new Set(coBOM.map((r) => r.thanhPhamId));
    for (const d of doiThanhVatTu) {
      if (idCoBOM.has(d.cu.id)) dongLoi.push({ dong: d.dong, ma: d.ma, lyDo: 'Mã này đang có định mức BOM — không đổi thành Vật tư được' });
    }
  }

  if (dongLoi.length) {
    dongLoi.sort((a, b) => a.dong - b.dong);
    return res.status(400).json({ message: `File có ${dongLoi.length} dòng lỗi — chưa ghi dòng nào. Hãy sửa file rồi nạp lại.`, dongLoi });
  }

  let created = 0;
  let updated = 0;
  await sequelize.transaction(async (t) => {
    for (const { ma, cu, giaTri } of hopLe) {
      if (cu) { await cu.update(giaTri, { transaction: t }); updated += 1; }
      else { await HangHoa.create({ maHangHoa: ma, quyCach: '', ...giaTri }, { transaction: t }); created += 1; }
    }
  });
  res.json({ message: `Đã thêm ${created} mã mới, cập nhật ${updated} mã.`, created, updated });
};
