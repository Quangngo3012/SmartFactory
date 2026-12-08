// MOD-4 · Phiếu kiểm tra chất lượng — SRS Bước 5 F4.4 (+ F4.5 khi gắn lệnh), F4.6 (xử lý hàng trả lại — có ghi kho),
// story US-QC-01, QC-02, QC-03, QC-04.
import { Op, QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { DoiTac, ToSanXuat } from '../models/DanhMuc.js';
import PhieuDeNghi from '../models/PhieuDeNghi.js';
import { PhieuNhapXuat } from '../models/NhapXuatTon.js';
import {
  LenhSanXuat, LenhSXSanPham, KiemTraChatLuong, QCChiTiet, QCPhieuKhoSinhRa, LOAI_KIEM_DINH, KET_QUA_QC,
} from '../models/SanXuatQC.js';
import { khoaLenh, dongBoKetQuaQC } from '../services/dongBoQC.js';
import { khoaPhieu, theoDoiPhieuTraLai } from '../services/hanMucTraLai.js';
import { lapPhieuKhoHeThong } from '../services/khoService.js';
import { r4 } from '../services/giaVon.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { sinhMa } from '../utils/sinhMa.js';

const HANG = ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh', 'loaiHangHoa'];
// Hàm tạo, KHÔNG dùng chung một object: Sequelize sao chép include giữ nguyên tham chiếu chung → hai nhánh thành một (M3 mục 7)
const kemTo = () => ({ model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] });
const BAO_GOM = [
  { model: NguoiDung, as: 'nguoiKiem', attributes: ['id', 'hoTen'] },
  { model: LenhSanXuat, as: 'lenhSanXuat', attributes: ['id', 'maLenh', 'trangThai', 'toSanXuatId'], include: [kemTo()] },
  { model: PhieuDeNghi, as: 'phieuDeNghi', attributes: ['id', 'maPhieu', 'loaiPhieu', 'trangThai', 'toSanXuatId'], include: [kemTo()] },
  { model: DoiTac, as: 'nhaCungCap', attributes: ['id', 'maDoiTac', 'tenDoiTac'] },
  { model: QCChiTiet, as: 'danhSachKiemTra', include: [{ model: HangHoa, as: 'hangHoa', attributes: HANG }] },
  { model: PhieuNhapXuat, as: 'phieuKhoSinhRa', attributes: ['id', 'maPhieu', 'loaiPhieu'], through: { attributes: [] } },
];
const KHOA_SAU_GHI_KHO = 'Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh.';
// F4.6 — mỗi hướng xử lý sinh MỘT phiếu kho riêng (US-QC-04 AC1). "Sửa lại" không sinh phiếu: hàng nằm lại cách ly chờ kiểm lại
const HUONG_XU_LY = [
  { loaiPhieu: 'GIAI_PHONG_CACH_LY', truong: 'soLuongDat', dienGiai: 'QC đạt — chuyển từ cách ly về tồn thường' },
  { loaiPhieu: 'XUAT_TRA_NCC', truong: 'soLuongTraNCC', dienGiai: 'QC kết luận trả nhà cung cấp' },
  { loaiPhieu: 'XUAT_HUY', truong: 'soLuongHuy', dienGiai: 'QC kết luận huỷ hàng lỗi' },
];
const THU_TU_DONG = [{ model: QCChiTiet, as: 'danhSachKiemTra' }, 'id', 'ASC'];
const DA_KET_LUAN = (ketQua) => ketQua !== 'CHO_KIEM_TRA';

async function taiPhieu(id, transaction) {
  const phieu = await KiemTraChatLuong.findByPk(id, { include: BAO_GOM, order: [THU_TU_DONG], transaction });
  if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu kiểm tra chất lượng');
  return phieu;
}

// Lệnh được gắn (chỉ ĐẦU RA): tồn tại, chưa huỷ, chưa hoàn thành. Lệnh hoàn thành thì KHOÁ — kế hoạch của nó đã Hoàn thành
// (trạng thái cuối), cho sửa kết quả QC sẽ mở lại lệnh mà kế hoạch không mở lại được → hai bên lệch nhau
async function kiemLenhGan(lenhId, transaction) {
  const lenh = await LenhSanXuat.findByPk(lenhId, {
    include: [{ model: LenhSXSanPham, as: 'danhSachSanPham' }], transaction,
  });
  if (!lenh) throw new LoiNghiepVu(400, 'Không tìm thấy lệnh sản xuất được tham chiếu');
  if (lenh.trangThai === 'DA_HUY') throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã huỷ — không ghi kết quả QC được`);
  if (lenh.trangThai === 'HOAN_THANH') {
    throw new LoiNghiepVu(400, `Lệnh ${lenh.maLenh} đã hoàn thành — không thêm / sửa kết quả QC được nữa`);
  }
  return lenh;
}

// Kiểm toàn bộ phiếu trước khi ghi (F4.4 bước 1–5, F4.6 bước 2–4). Trả các dòng đã chuẩn hoá (cỡ lô, số lỗi do máy chủ tính)
async function kiemPhieu(body, transaction, { boQuaQCId } = {}) {
  const { loaiKiemDinh, lenhSanXuatId, phieuDeNghiId, nhaCungCapId } = body;
  const hinhThucKiem = body.hinhThucKiem || 'TOAN_BO';
  const ketQua = body.ketQua || 'CHO_KIEM_TRA';

  if (lenhSanXuatId && loaiKiemDinh !== 'DAU_RA') {
    throw new LoiNghiepVu(400, 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất'); // US-QC-01 AC5 (CSDL: CK_QC_lenhChiDauRa)
  }
  const traLai = loaiKiemDinh === 'HANG_TRA_LAI';
  if (phieuDeNghiId && !['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh)) {
    throw new LoiNghiepVu(400, 'Chỉ phiếu kiểm hàng xuất kho hoặc xử lý hàng trả lại mới gắn được phiếu đề nghị');
  }
  if (nhaCungCapId && !traLai) throw new LoiNghiepVu(400, 'Chỉ phiếu xử lý hàng trả lại mới chọn nhà cung cấp');

  // F4.6 — hàng trả lại đang nằm cách ly: phiếu PDTL đã hoàn tất, mỗi mã có trong phiếu, kiểm không vượt "chờ QC"
  let tl = null;
  let hanMucTL = null;
  let ncc = null;
  if (traLai) {
    if (hinhThucKiem !== 'TOAN_BO') { // CSDL: CK_QC_traLaiToanBo
      throw new LoiNghiepVu(400, 'Phiếu xử lý hàng trả lại phải kiểm toàn bộ — từng cái đều cần kết luận');
    }
    if (!phieuDeNghiId) throw new LoiNghiepVu(400, 'Phiếu xử lý hàng trả lại phải chọn phiếu trả lại (PDTL)');
    tl = await PhieuDeNghi.findByPk(phieuDeNghiId, { include: [kemTo()], transaction }); // tên tổ trả hàng ghi vào đối tác phiếu kho
    if (!tl || tl.loaiPhieu !== 'TRA_LAI_SX') throw new LoiNghiepVu(400, 'Phiếu được xử lý phải là phiếu Trả lại sản xuất');
    if (tl.trangThai !== 'HOAN_THANH') throw new LoiNghiepVu(400, `Phiếu ${tl.maPhieu} chưa hoàn tất — hàng chưa vào khu cách ly`);
    hanMucTL = new Map((await theoDoiPhieuTraLai(tl, { boQuaQCId, transaction })).theoHang.map((t) => [t.hangHoaId, t]));
    if (nhaCungCapId) {
      // Bản gốc chỉ kiểm có tồn tại → chọn nhầm một đại lý vẫn lưu được phiếu trả NCC
      ncc = await DoiTac.findByPk(nhaCungCapId, { transaction });
      if (!ncc || ncc.loaiDoiTac !== 'NCC' || !ncc.trangThai) throw new LoiNghiepVu(400, 'Nhà cung cấp phải là đối tác loại NCC đang hoạt động');
    }
  }

  if (loaiKiemDinh === 'XUAT_KHO') { // US-QC-02 AC2, AC3
    if (!phieuDeNghiId) throw new LoiNghiepVu(400, 'Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL');
    const pdn = await PhieuDeNghi.findByPk(phieuDeNghiId, { transaction });
    if (!pdn || pdn.loaiPhieu !== 'XUAT_NVL') throw new LoiNghiepVu(400, 'Phiếu được kiểm phải là phiếu Xuất NVL');
    if (!['DA_DUYET', 'HOAN_THANH'].includes(pdn.trangThai)) throw new LoiNghiepVu(400, `Phiếu ${pdn.maPhieu} chưa được duyệt xuất`);
  }
  const lenh = lenhSanXuatId ? await kiemLenhGan(lenhSanXuatId, transaction) : null;
  const sanPhamCuaLenh = new Set(lenh?.danhSachSanPham.map((d) => d.sanPhamId));

  const cacHang = await HangHoa.findAll({
    where: { id: [...new Set(body.danhSachKiemTra.map((d) => d.hangHoaId))] }, attributes: HANG, transaction,
  });
  const theoId = new Map(cacHang.map((h) => [h.id, h]));
  const cacDong = body.danhSachKiemTra.map((d, i) => {
    const n = i + 1;
    const hh = theoId.get(d.hangHoaId);
    if (!hh) throw new LoiNghiepVu(400, `Dòng ${n}: không tìm thấy hàng hoá ID ${d.hangHoaId}`);
    // Bản gốc âm thầm bỏ qua dòng lạ khi cộng vào lệnh → QC tưởng đã ghi mà lệnh không nhận
    if (lenh && !sanPhamCuaLenh.has(hh.id)) throw new LoiNghiepVu(400, `Dòng ${n}: [${hh.maHangHoa}] ${hh.tenHangHoa} không thuộc lệnh ${lenh.maLenh}`);
    if (d.soLuongTraNCC > 0 && !traLai) throw new LoiNghiepVu(400, `Dòng ${n}: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp`);
    if (traLai && !hanMucTL.has(hh.id)) throw new LoiNghiepVu(400, `Dòng ${n}: [${hh.maHangHoa}] ${hh.tenHangHoa} không có trong phiếu ${tl.maPhieu}`);

    const kiem = d.soLuongKiemTra;
    const [dat, sua, huy] = [d.soLuongDat ?? 0, d.soLuongSuaLai ?? 0, d.soLuongHuy ?? 0];
    const traNCC = traLai ? (d.soLuongTraNCC ?? 0) : 0;
    // Kiểm toàn bộ: cỡ lô CHÍNH LÀ số kiểm (máy chủ tự đặt) · kiểm xác suất: lô ≥ mẫu (US-QC-01 AC4)
    const lo = hinhThucKiem === 'TOAN_BO' ? kiem : (d.soLuongLo ?? 0);
    if (lo < kiem) throw new LoiNghiepVu(400, `Dòng ${n}: cỡ lô (${lo}) phải lớn hơn hoặc bằng số mẫu kiểm (${kiem})`);
    // Phiếu ĐÃ KẾT LUẬN: mỗi sản phẩm được kiểm phải có đúng một kết luận; phiếu nháp được để trống (US-QC-01 AC2, AC3)
    // So sau khi làm tròn 4 số lẻ: hàng trả lại được ghi số lẻ (0,1 + 0,2 cộng máy ra 0,30000000000000004)
    if (DA_KET_LUAN(ketQua) && r4(dat + sua + huy + traNCC) !== r4(kiem)) {
      throw new LoiNghiepVu(400, traLai
        ? `Dòng ${n}: đạt (${dat}) + sửa lại (${sua}) + huỷ (${huy}) + trả NCC (${traNCC}) phải bằng số kiểm tra (${kiem})`
        : `Dòng ${n}: đạt (${dat}) + sửa lại (${sua}) + huỷ (${huy}) phải bằng số kiểm tra (${kiem})`);
    }
    return {
      hangHoaId: hh.id, maHang: hh.maHangHoa, tenHang: hh.tenHangHoa,
      soLuongLo: lo, soLuongKiemTra: kiem, soLuongDat: dat, soLuongSuaLai: sua, soLuongHuy: huy, soLuongTraNCC: traNCC,
      soLuongLoi: r4(sua + huy + traNCC), // số lỗi tự tính, không nhận số trình duyệt gửi (CK_QCCT_soLuongLoi)
      loaiLoi: d.loaiLoi || null,
    };
  });

  if (traLai) {
    // US-QC-04 AC4 — "chờ QC" = đã trả − (đạt + huỷ + trả NCC) của các phiếu đã kết luận khác; "sửa lại" vẫn tính là chờ
    const tongKiem = new Map();
    for (const d of cacDong) tongKiem.set(d.hangHoaId, r4((tongKiem.get(d.hangHoaId) || 0) + d.soLuongKiemTra));
    for (const [hangHoaId, sl] of tongKiem) {
      const t = hanMucTL.get(hangHoaId);
      if (sl > t.choQC) throw new LoiNghiepVu(400, `[${t.maHang}] ${t.tenHang}: kiểm ${sl} vượt số đang chờ xử lý ${t.choQC}`);
    }
    if (cacDong.some((d) => d.soLuongTraNCC > 0) && !ncc) { // US-QC-04 AC3
      throw new LoiNghiepVu(400, 'Có hàng trả nhà cung cấp — phải chọn nhà cung cấp');
    }
  }

  return {
    dau: {
      loaiKiemDinh, hinhThucKiem, ketQua,
      lenhSanXuatId: lenh?.id ?? null,
      phieuDeNghiId: ['XUAT_KHO', 'HANG_TRA_LAI'].includes(loaiKiemDinh) ? phieuDeNghiId : null,
      nhaCungCapId: ncc?.id ?? null,
      phieuThamChieu: body.phieuThamChieu || (tl ? tl.maPhieu : null),
      ghiChu: body.ghiChu || null,
    },
    cacDong: cacDong.map(({ maHang, tenHang, ...d }) => d),
    tl,
    ncc,
  };
}

// F4.6 bước 5–6 — phiếu hàng trả lại ĐÃ KẾT LUẬN: sinh phiếu kho cho từng hướng (qua lapPhieuKhoHeThong → F5.0), ghi bảng nối,
// rồi KHOÁ phiếu (daGhiKho). Kể cả khi toàn bộ là "sửa lại" (không sinh phiếu nào) — kiểm lại thì lập phiếu QC mới cho phần còn chờ.
async function ghiKhoKetLuan(phieu, cacDong, tl, ncc, nguoiThucHienId, transaction) {
  const sinhRa = [];
  for (const h of HUONG_XU_LY) {
    const dong = cacDong.filter((d) => d[h.truong] > 0);
    if (!dong.length) continue;
    sinhRa.push(await lapPhieuKhoHeThong({
      loaiPhieu: h.loaiPhieu,
      nguoiThucHienId,
      phieuThamChieu: tl.maPhieu, // theo dõi phiếu trả lại (F5.6) thấy được các phiếu kho này
      ghiChu: `Tự sinh từ kết luận QC ${phieu.maKiemTra} (phiếu trả lại ${tl.maPhieu})`,
      doiTac: h.loaiPhieu === 'XUAT_TRA_NCC' ? ncc.tenDoiTac : tl.toSanXuat?.tenTo || null,
      dienGiai: `${h.dienGiai} (${phieu.maKiemTra})`,
      cacDong: dong.map((d) => ({ hangHoaId: d.hangHoaId, soLuong: d[h.truong], loaiTon: 'CACH_LY' })),
    }, transaction));
  }
  if (sinhRa.length) {
    await QCPhieuKhoSinhRa.bulkCreate(sinhRa.map((p) => ({ kiemTraId: phieu.id, phieuNhapXuatId: p.id })), { transaction });
  }
  await phieu.update({ daGhiKho: true }, { transaction });
}

// Phiếu đã ghi kho chỉ sửa được ghi chú (US-QC-04 AC5): gửi lại đúng số liệu cũ thì cho qua, khác bất cứ chỗ nào là chặn
function giuNguyenSoLieu(cu, body) {
  const dau = (x) => [x.loaiKiemDinh, x.ketQua || 'CHO_KIEM_TRA', x.phieuDeNghiId || null, x.nhaCungCapId || null, x.lenhSanXuatId || null];
  const dong = (d) => [d.hangHoaId, ...['soLuongKiemTra', 'soLuongDat', 'soLuongSuaLai', 'soLuongHuy', 'soLuongTraNCC'].map((k) => Number(d[k] ?? 0))];
  return JSON.stringify([dau(cu), cu.danhSachKiemTra.map(dong)]) === JSON.stringify([dau(body), (body.danhSachKiemTra || []).map(dong)]);
}

// F4.4 · GET /api/qaqc — ADMIN, QA_QC. ?loaiKiemDinh= · ?ketQua= · ?lenhSanXuatId= · ?fromDate=&toDate= (ngày lập) · ?page=&limit=
export const getDanhSachKiemDinh = async (req, res) => {
  const { loaiKiemDinh, ketQua, lenhSanXuatId, fromDate, toDate } = req.query;
  const where = {};
  if (LOAI_KIEM_DINH.includes(loaiKiemDinh)) where.loaiKiemDinh = loaiKiemDinh;
  if (KET_QUA_QC.includes(ketQua)) where.ketQua = ketQua;
  if (lenhSanXuatId) where.lenhSanXuatId = parseInt(lenhSanXuatId, 10) || 0;
  if (fromDate && toDate && fromDate > toDate) throw new LoiNghiepVu(400, 'Khoảng thời gian không hợp lệ');
  if (fromDate || toDate) {
    where.createdAt = {};
    if (fromDate) where.createdAt[Op.gte] = new Date(`${String(fromDate).slice(0, 10)}T00:00:00`);
    if (toDate) {
      const sau = new Date(`${String(toDate).slice(0, 10)}T00:00:00`);
      sau.setDate(sau.getDate() + 1);
      where.createdAt[Op.lt] = sau;
    }
  }
  const order = [['createdAt', 'DESC'], ['id', 'DESC'], THU_TU_DONG];
  if (!req.query.page) return res.json(await KiemTraChatLuong.findAll({ where, include: BAO_GOM, order }));

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
  const { count, rows } = await KiemTraChatLuong.findAndCountAll({
    where, include: BAO_GOM, order, limit, offset: (page - 1) * limit, distinct: true,
  });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F4.4 · POST /api/qaqc — ADMIN, QA_QC
export const taoPhieuKiemDinh = async (req, res) => {
  const id = await sequelize.transaction(async (t) => {
    // Khoá lệnh TRƯỚC khi ghi: hai phiếu QC cùng lúc cho một lệnh phải cộng lần lượt (services/dongBoQC.js)
    if (req.body.lenhSanXuatId) await khoaLenh(req.body.lenhSanXuatId, t);
    // Hàng trả lại: khoá phiếu PDTL — hai phiếu QC cùng lúc không cùng "thấy" một lượng chờ QC (giống khoá lệnh / dòng tồn)
    if (req.body.loaiKiemDinh === 'HANG_TRA_LAI' && req.body.phieuDeNghiId) await khoaPhieu(req.body.phieuDeNghiId, t);
    const { dau, cacDong, tl, ncc } = await kiemPhieu(req.body, t);
    const phieu = await KiemTraChatLuong.create({ ...dau, maKiemTra: await sinhMa('QC', t), nguoiKiemId: req.user.id }, { transaction: t });
    await QCChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, kiemTraId: phieu.id })), { transaction: t });
    if (dau.lenhSanXuatId) await dongBoKetQuaQC(dau.lenhSanXuatId, t); // F4.5 — cùng transaction
    if (tl && DA_KET_LUAN(dau.ketQua)) await ghiKhoKetLuan(phieu, cacDong, tl, ncc, req.user.id, t); // F4.6 — cùng transaction
    return phieu.id;
  });
  res.status(201).json(await taiPhieu(id));
};

// F4.4 · PUT /api/qaqc/:id — ADMIN, QA_QC. Thay toàn bộ nội dung phiếu; người kiểm giữ nguyên người lập
export const suaPhieuKiemDinh = async (req, res) => {
  await sequelize.transaction(async (t) => {
    // Khoá phiếu QC trước khi đọc: hai lần lưu cùng lúc một phiếu nháp hàng trả lại không được ghi kho hai lần
    const [khoa] = await sequelize.query('SELECT Id FROM dbo.KiemTraChatLuong WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id',
      { replacements: { id: req.params.id }, type: QueryTypes.SELECT, transaction: t });
    if (!khoa) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu kiểm tra chất lượng');
    const cu = await KiemTraChatLuong.findByPk(req.params.id, {
      include: [{ model: QCChiTiet, as: 'danhSachKiemTra' }], order: [THU_TU_DONG], transaction: t,
    });
    if (cu.daGhiKho) { // F4.6 — phiếu đã sinh phiếu kho thì khoá; chỉ cập nhật ghi chú
      if (!giuNguyenSoLieu(cu, req.body)) throw new LoiNghiepVu(400, KHOA_SAU_GHI_KHO);
      await cu.update({ ghiChu: req.body.ghiChu || null }, { transaction: t });
      return;
    }
    for (const pdnId of [...new Set([cu.loaiKiemDinh === 'HANG_TRA_LAI' && cu.phieuDeNghiId,
      req.body.loaiKiemDinh === 'HANG_TRA_LAI' && req.body.phieuDeNghiId].filter(Boolean))].sort((a, b) => a - b)) {
      await khoaPhieu(pdnId, t);
    }
    // Phiếu có thể chuyển sang lệnh khác → khoá CẢ lệnh cũ lẫn lệnh mới, theo thứ tự id để hai giao dịch không chờ vòng nhau
    const cacLenh = [...new Set([cu.lenhSanXuatId, req.body.lenhSanXuatId].filter(Boolean))].sort((a, b) => a - b);
    for (const lenhId of cacLenh) await khoaLenh(lenhId, t);
    if (cu.lenhSanXuatId) await kiemLenhGan(cu.lenhSanXuatId, t); // lệnh cũ đã hoàn thành → không sửa được phiếu của nó

    const { dau, cacDong, tl, ncc } = await kiemPhieu(req.body, t, { boQuaQCId: cu.id });
    await cu.update(dau, { transaction: t });
    await QCChiTiet.destroy({ where: { kiemTraId: cu.id }, transaction: t });
    await QCChiTiet.bulkCreate(cacDong.map((d) => ({ ...d, kiemTraId: cu.id })), { transaction: t });
    for (const lenhId of cacLenh) await dongBoKetQuaQC(lenhId, t);
    if (tl && DA_KET_LUAN(dau.ketQua)) await ghiKhoKetLuan(cu, cacDong, tl, ncc, req.user.id, t); // nháp → kết luận: ghi kho lúc này
  });
  res.json(await taiPhieu(req.params.id));
};

// F4.4 · DELETE /api/qaqc/:id — ADMIN, QA_QC (US-QC-05). Chỉ phiếu NHÁP: chưa được cộng vào lệnh (F4.5 bỏ qua nháp),
// chưa ghi kho (F4.6 chỉ ghi khi kết luận) → xoá không làm lệch số nào. Phiếu đã kết luận thì giữ lại làm chứng từ.
export const xoaPhieuKiemDinh = async (req, res) => {
  const maKiemTra = await sequelize.transaction(async (t) => {
    // Khoá như khi sửa: người khác đang chuyển nháp này sang kết luận thì lần xoá phải chờ rồi thấy đã kết luận
    const [phieu] = await sequelize.query(
      'SELECT Id AS id, maKiemTra, ketQua, daGhiKho FROM dbo.KiemTraChatLuong WITH (UPDLOCK, HOLDLOCK) WHERE Id = :id',
      { replacements: { id: req.params.id }, type: QueryTypes.SELECT, transaction: t });
    if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu kiểm tra chất lượng');
    if (DA_KET_LUAN(phieu.ketQua) || phieu.daGhiKho) {
      throw new LoiNghiepVu(400, `Phiếu ${phieu.maKiemTra} đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)`);
    }
    await KiemTraChatLuong.destroy({ where: { id: phieu.id }, transaction: t }); // dòng chi tiết xoá theo (ON DELETE CASCADE)
    return phieu.maKiemTra;
  });
  res.json({ message: `Đã xoá phiếu nháp ${maKiemTra}` });
};
