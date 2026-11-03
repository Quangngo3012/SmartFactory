// MOD-2 · Kho, tổ sản xuất, đối tác — SRS Bước 5 F2.3, story US-AD-05.
// Ba danh mục cùng một khuôn (mã duy nhất + tên + đang dùng / ngừng dùng) → viết MỘT hàm tạo bộ controller,
// mỗi danh mục chỉ khai báo phần khác nhau: trường, cách đếm "đang được dùng ở đâu".
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { Kho, ToSanXuat, DoiTac } from '../models/DanhMuc.js';
import { LoiNghiepVu } from '../utils/loi.js';

function taoDanhMuc({ model, nhan, nhanMa = nhan, truongMa, truongTen, vietHoaMa = false, cacTruong, sapXep, sqlDangDung }) {
  const chuanMa = (ma) => (vietHoaMa ? String(ma).trim().toUpperCase() : String(ma).trim());
  const Nhan = nhan[0].toUpperCase() + nhan.slice(1);

  async function tim(id) {
    const banGhi = await model.findByPk(id);
    if (!banGhi) throw new LoiNghiepVu(404, `Không tìm thấy ${nhan}`);
    return banGhi;
  }
  async function chanMaTrung(ma) {
    if (await model.count({ where: { [truongMa]: ma } })) throw new LoiNghiepVu(400, `Mã ${nhanMa} đã tồn tại`);
  }
  const layTruong = (than) => Object.fromEntries(cacTruong.filter((t) => than[t] !== undefined).map((t) => [t, than[t]]));

  return {
    // Trả CẢ danh mục ngừng dùng (trang quản lý cần thấy); ô chọn trên phiếu tự lọc trangThai = true
    getDanhSach: async (req, res) => {
      res.json(await model.findAll({ order: sapXep }));
    },

    tao: async (req, res) => {
      const ma = chuanMa(req.body[truongMa]);
      await chanMaTrung(ma);
      const banGhi = await model.create({ ...layTruong(req.body), [truongMa]: ma });
      res.status(201).json(banGhi);
    },

    // Cho đổi cả mã lẫn tên. Chứng từ trỏ tới kho / tổ bằng khoá ngoại (S4) → tên mới hiện ngay trên mọi phiếu
    capNhat: async (req, res) => {
      const banGhi = await tim(req.params.id);
      const thayDoi = layTruong(req.body);
      if (req.body[truongMa] !== undefined) {
        const ma = chuanMa(req.body[truongMa]);
        if (ma !== banGhi[truongMa]) await chanMaTrung(ma);
        thayDoi[truongMa] = ma;
      }
      await banGhi.update(thayDoi);
      res.json(banGhi);
    },

    // Đang được chứng từ / danh mục khác dùng → không xoá, gợi ý ngừng sử dụng (US-AD-05 AC4)
    xoa: async (req, res) => {
      const banGhi = await tim(req.params.id);
      const noiDung = (await sequelize.query(sqlDangDung, {
        replacements: { ten: banGhi[truongTen], id: banGhi.id }, type: QueryTypes.SELECT,
      })).filter((d) => d.so > 0);
      const thongBao = (chiTiet) => `${Nhan} "${banGhi[truongTen]}" đang được sử dụng${chiTiet}, hãy chuyển sang Ngừng sử dụng`;
      if (noiDung.length) throw new LoiNghiepVu(400, thongBao(` (${noiDung.map((d) => `${d.so} ${d.noi}`).join(', ')})`));

      try {
        await banGhi.destroy();
      } catch (err) {
        if (err.name === 'SequelizeForeignKeyConstraintError') throw new LoiNghiepVu(400, thongBao(''));
        throw err;
      }
      res.json({ message: `Đã xóa ${nhan}` });
    },
  };
}

// Kho & tổ: chứng từ trỏ bằng KHOÁ NGOẠI (S4, schema v5) → đếm theo id. Riêng TonKho.viTri là ô ghi chú vị trí
// (chuỗi tự do) → vẫn đếm theo tên, so sánh "=" theo collation Vietnamese_CI_AS: không phân biệt hoa thường.
export const kho = taoDanhMuc({
  model: Kho, nhan: 'kho', truongMa: 'maKho', truongTen: 'tenKho', vietHoaMa: true,
  cacTruong: ['tenKho', 'diaChi', 'moTa', 'trangThai'], sapXep: [['createdAt', 'ASC'], ['id', 'ASC']],
  sqlDangDung: `
    SELECT N'phiếu đề nghị' AS noi, COUNT(*) AS so FROM dbo.PhieuDeNghi WHERE khoXuatId = :id OR khoNhapId = :id
    UNION ALL SELECT N'dòng tồn kho', COUNT(*) FROM dbo.TonKho WHERE viTri = :ten`,
});

export const toSanXuat = taoDanhMuc({
  model: ToSanXuat, nhan: 'tổ sản xuất', nhanMa: 'tổ', truongMa: 'maTo', truongTen: 'tenTo', vietHoaMa: true,
  cacTruong: ['tenTo', 'moTa', 'trangThai'], sapXep: [['createdAt', 'ASC'], ['id', 'ASC']],
  sqlDangDung: `
    SELECT N'kế hoạch sản xuất' AS noi, COUNT(*) AS so FROM dbo.KeHoachSanXuat WHERE toSanXuatId = :id
    UNION ALL SELECT N'lệnh sản xuất', COUNT(*) FROM dbo.LenhSanXuat WHERE toSanXuatId = :id
    UNION ALL SELECT N'mặt hàng', COUNT(*) FROM dbo.HangHoa WHERE toSanXuatId = :id
    UNION ALL SELECT N'phiếu nhập / xuất', COUNT(*) FROM dbo.PhieuNhapXuat WHERE toSanXuatId = :id
    UNION ALL SELECT N'phiếu đề nghị (bộ phận)', COUNT(*) FROM dbo.PhieuDeNghi WHERE toSanXuatId = :id
    UNION ALL SELECT N'tài khoản tổ trưởng', COUNT(*) FROM dbo.NguoiDung WHERE toSanXuatId = :id`,
});

// Đối tác: phiếu kho lưu TÊN (chuỗi), phiếu QC trả hàng lưu KHOÁ NGOẠI nhaCungCapId → đếm cả hai
export const doiTac = taoDanhMuc({
  model: DoiTac, nhan: 'đối tác', truongMa: 'maDoiTac', truongTen: 'tenDoiTac',
  cacTruong: ['tenDoiTac', 'loaiDoiTac', 'soDienThoai', 'diaChi', 'email', 'ghiChu', 'trangThai'],
  sapXep: [['createdAt', 'DESC'], ['id', 'DESC']],
  sqlDangDung: `
    SELECT N'phiếu nhập / xuất' AS noi, COUNT(*) AS so FROM dbo.PhieuNhapXuat WHERE doiTac = :ten
    UNION ALL SELECT N'phiếu kiểm tra chất lượng', COUNT(*) FROM dbo.KiemTraChatLuong WHERE nhaCungCapId = :id`,
});
