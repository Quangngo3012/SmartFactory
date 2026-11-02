// MOD-5 · Phiếu nhập / xuất kho trực tiếp — SRS Bước 5 F5.1, story US-TK-01, TK-02.
// Ghi kho KHÔNG làm ở đây mà gọi services/khoService.ghiBienDongKho() (F5.0) cho từng dòng.
import { Op } from 'sequelize';
import sequelize from '../config/db.js';
import NguoiDung from '../models/NguoiDung.js';
import HangHoa from '../models/HangHoa.js';
import { ToSanXuat } from '../models/DanhMuc.js';
import {
  PhieuNhapXuat, PhieuNhapXuatChiTiet, LOAI_PHIEU_NHAP, LOAI_PHIEU_XUAT, LOAI_PHIEU_HE_THONG,
} from '../models/NhapXuatTon.js';
import { ghiBienDongKho } from '../services/khoService.js';
import { r4 } from '../services/giaVon.js';
import { LoiNghiepVu } from '../utils/loi.js';
import { layToSanXuat } from '../utils/danhMucHopLe.js';
import { sinhMa } from '../utils/sinhMa.js';
import { mauLike } from '../utils/timKiem.js';

// Ngày theo giờ máy chủ dạng YYYY-MM-DD (en-CA cho đúng thứ tự năm-tháng-ngày)
const ngayDiaPhuong = (d) => d.toLocaleDateString('en-CA');

// Ngày chứng từ: cho ghi LÙI ngày (phiếu giấy nhập máy sau), KHÔNG cho ngày tương lai.
// Thẻ kho sắp theo thứ tự ghi sổ chứ không theo ngày này → tồn trước / tồn sau luôn liên hoàn.
function docNgayPhieu(giaTri) {
  if (!giaTri) return new Date();
  const s = String(giaTri);
  const homNay = ngayDiaPhuong(new Date());
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    if (s > homNay) throw new LoiNghiepVu(400, 'Ngày phiếu không được ở tương lai');
    return s === homNay ? new Date() : new Date(`${s}T00:00:00`);
  }
  const ngay = new Date(s);
  if (ngay.getTime() > Date.now() + 60 * 1000) throw new LoiNghiepVu(400, 'Ngày phiếu không được ở tương lai');
  return ngay;
}

// Chuẩn hoá một dòng hàng. Máy chủ là NGUỒN CHUẨN của số lượng và đơn giá cơ sở — không tin số trình duyệt tự tính.
function chuanHoaDong(dong, hh, loaiPhieu) {
  if (!hh) throw new LoiNghiepVu(400, `Không tìm thấy hàng hoá ID ${dong.hangHoaId}`);
  // Làm tròn 4 số lẻ = đúng kiểu DECIMAL(18,4): nếu không, sai số số thực có thể làm CSDL bắt oan CK_TheKho_lienHoan
  const soLuong = r4(dong.soLuong);
  if (!(soLuong > 0)) throw new LoiNghiepVu(400, 'Số lượng phải lớn hơn 0');
  const luu = { hangHoaId: hh.id, soLuong, donGia: r4(dong.donGia || 0) };
  let ghiChuQuyDoi = '';

  // Quy đổi đơn vị mua → đơn vị tồn (docs/DAC-TA-DON-VI-TINH-QUY-DOI.md). Vd mua 2 cuộn × 1.500.000 đ, đo được 98 m
  // → đơn giá cơ sở = 2 × 1.500.000 / 98 = 30.612,2449 đ/m (US-TK-01, B5 F5.1 bước 2).
  if (loaiPhieu === 'NHAP_MUA' && hh.kieuQuyDoi !== 'KHONG') {
    if (dong.soLuongMua > 0) {
      luu.soLuongMua = r4(dong.soLuongMua);
      luu.donGiaMua = r4(dong.donGiaMua || 0);
      luu.donViMua = dong.donViMua || hh.donViMua;
      if (dong.quyCachLo) luu.quyCachLo = dong.quyCachLo;
      if (luu.donGiaMua > 0) luu.donGia = r4((luu.soLuongMua * luu.donGiaMua) / soLuong);
      ghiChuQuyDoi = `Nhập ${luu.soLuongMua} ${luu.donViMua} → ${soLuong} ${hh.donViTinh}${luu.quyCachLo ? ` (${luu.quyCachLo})` : ''}`;
    } else if (hh.kieuQuyDoi === 'BIEN_THIEN') {
      throw new LoiNghiepVu(400,
        `[${hh.maHangHoa}] ${hh.tenHangHoa}: mua theo ${hh.donViMua}, mỗi ${hh.donViMua} một khác — phải ghi số ${hh.donViMua} mua và lượng thực đo`);
    }
  }
  if (loaiPhieu === 'NHAP_MUA' && !(luu.donGia > 0)) throw new LoiNghiepVu(400, 'Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0');
  return { luu, ghiChuQuyDoi };
}

const BAO_GOM = [
  { model: NguoiDung, as: 'nguoiThucHien', attributes: ['id', 'hoTen'] },
  { model: ToSanXuat, as: 'toSanXuat', attributes: ['id', 'maTo', 'tenTo'] },
  {
    model: PhieuNhapXuatChiTiet,
    as: 'danhSachHang',
    include: [{ model: HangHoa, as: 'hangHoa', attributes: ['id', 'maHangHoa', 'tenHangHoa', 'donViTinh'] }],
  },
];

async function taiPhieu(id) {
  const phieu = await PhieuNhapXuat.findByPk(id, {
    include: BAO_GOM,
    order: [[{ model: PhieuNhapXuatChiTiet, as: 'danhSachHang' }, 'id', 'ASC']],
  });
  if (!phieu) throw new LoiNghiepVu(404, 'Không tìm thấy phiếu');
  return phieu;
}

// F5.1 · POST /api/phieunhapxuat — ADMIN, THU_KHO
export const createPhieu = async (req, res) => {
  const { loaiPhieu, phieuThamChieu, ghiChu, toSanXuatId, doiTac, danhSachHang } = req.body;
  const laNhap = LOAI_PHIEU_NHAP.includes(loaiPhieu);
  const ngayThucHien = docNgayPhieu(req.body.ngayThucHien);

  const dsHangHoa = await HangHoa.findAll({ where: { id: [...new Set(danhSachHang.map((d) => d.hangHoaId))] } });
  const theoId = new Map(dsHangHoa.map((h) => [h.id, h]));
  const cacDong = danhSachHang.map((d) => chuanHoaDong(d, theoId.get(d.hangHoaId), loaiPhieu));
  // Tổ chỉ ghi cho phiếu nhập / xuất SẢN XUẤT (tuỳ chọn); loại khác bỏ qua giá trị gửi lên
  const to = loaiPhieu.endsWith('SAN_XUAT') ? await layToSanXuat(toSanXuatId, { batBuoc: false }) : null;

  // MỘT transaction cho cả phiếu: một dòng thiếu tồn → không dòng nào được ghi (US-TK-01 AC2, TK-02 AC3)
  const id = await sequelize.transaction(async (t) => {
    const maPhieu = await sinhMa(laNhap ? 'PN' : 'PX', t);
    const phieu = await PhieuNhapXuat.create({
      maPhieu, loaiPhieu, ngayThucHien, phieuThamChieu, ghiChu, doiTac,
      toSanXuatId: to?.id ?? null,
      nguoiThucHienId: req.user.id,
      trangThai: 'HOAN_THANH',
    }, { transaction: t });

    for (const { luu, ghiChuQuyDoi } of cacDong) {
      const { dongTheKho } = await ghiBienDongKho({
        hangHoaId: luu.hangHoaId,
        soLuong: luu.soLuong,
        laNhap,
        donGiaNhap: luu.donGia,
        phieuId: phieu.id,
        nguoiThucHienId: req.user.id,
        phieuThamChieu: maPhieu,
        dienGiai: [ghiChu || phieuThamChieu || '', ghiChuQuyDoi].filter(Boolean).join(' · '),
        ngayGiaoDich: ngayThucHien,
      }, t);
      // Dòng phiếu lưu ĐƠN GIÁ VỐN THỰC TẾ: nhập mua = giá mua; xuất / nhập khác = giá bình quân lúc ghi
      await PhieuNhapXuatChiTiet.create({ ...luu, phieuId: phieu.id, donGia: dongTheKho.donGiaVon }, { transaction: t });
    }
    return phieu.id;
  });

  res.status(201).json(await taiPhieu(id));
};

// F5.1 · GET /api/phieunhapxuat — ADMIN, THU_KHO, QUAN_DOC.
// ?loaiPhieu=NHAP | XUAT | <loại cụ thể> · ?keyword= (mã phiếu, tham chiếu, đối tác) · ?fromDate=&toDate= · ?page=
export const getPhieuList = async (req, res) => {
  const { loaiPhieu, keyword, fromDate, toDate } = req.query;
  const where = {};
  if (loaiPhieu === 'NHAP') where.loaiPhieu = { [Op.like]: 'NHAP[_]%' };
  else if (loaiPhieu === 'XUAT') where.loaiPhieu = { [Op.like]: 'XUAT[_]%' };
  else if ([...LOAI_PHIEU_NHAP, ...LOAI_PHIEU_XUAT, ...LOAI_PHIEU_HE_THONG].includes(loaiPhieu)) where.loaiPhieu = loaiPhieu;

  if (keyword) {
    const mau = mauLike(keyword);
    where[Op.or] = [{ maPhieu: { [Op.like]: mau } }, { phieuThamChieu: { [Op.like]: mau } }, { doiTac: { [Op.like]: mau } }];
  }
  if (fromDate && toDate && fromDate > toDate) throw new LoiNghiepVu(400, 'Khoảng thời gian không hợp lệ');
  if (fromDate || toDate) {
    where.ngayThucHien = {};
    if (fromDate) where.ngayThucHien[Op.gte] = new Date(`${fromDate.slice(0, 10)}T00:00:00`);
    if (toDate) {
      const sau = new Date(`${toDate.slice(0, 10)}T00:00:00`);
      sau.setDate(sau.getDate() + 1);
      where.ngayThucHien[Op.lt] = sau;
    }
  }
  const order = [['createdAt', 'DESC'], ['id', 'DESC'], [{ model: PhieuNhapXuatChiTiet, as: 'danhSachHang' }, 'id', 'ASC']];

  if (!req.query.page) return res.json(await PhieuNhapXuat.findAll({ where, include: BAO_GOM, order }));

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { count, rows } = await PhieuNhapXuat.findAndCountAll({
    where, include: BAO_GOM, order, limit, offset: (page - 1) * limit, distinct: true,
  });
  res.json({ data: rows, total: count, page, pages: Math.ceil(count / limit) });
};

// F5.1 · GET /api/phieunhapxuat/:id — ADMIN, THU_KHO, QUAN_DOC
export const getPhieuChiTiet = async (req, res) => {
  res.json(await taiPhieu(req.params.id));
};
