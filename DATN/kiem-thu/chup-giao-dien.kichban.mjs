// Kịch bản chụp ảnh — đi theo đúng 4 user flow của B4 trên dữ liệu mẫu sample_data.sql.
// Mỗi luồng: { luong, buoc: async (t, chup, { TK, MAT_KHAU }) => {...} } — t = bộ thao tác trong chup-giao-dien.mjs.
// Dữ liệu mẫu: tổ May bọc làm "Lưng ghế 135 nho" (GT01-10014) từ phôi composite → simili nho chỉ còn 40 m
// nên kế hoạch 60 cái phải mua thêm — đúng tình huống bóc tách cần minh hoạ.
const TP = 'GT01-10014';
const SL_KH = 60;
const ds = (body) => (Array.isArray(body) ? body : body?.data ?? []);

// Giữ mã chứng từ sinh ra ở luồng trước cho luồng sau
const nho = {};

export const KICH_BAN = [
  {
    luong: 'UF1a — Đăng nhập và menu theo vai trò',
    buoc: async (t, chup, { MAT_KHAU, TK }) => {
      await t.moTrang('/login');
      await t.dangXuat();
      await t.moTrang('/login');
      await chup('dang-nhap', 'Trang đăng nhập');

      await t.dien('Email', TK.ADMIN);
      await t.dien('Mật khẩu', 'sai-mat-khau');
      await t.bam('Đăng nhập', 'button');
      await t.choChu('không hợp lệ');
      await chup('dang-nhap-sai', 'Sai mật khẩu — báo lỗi chung, không nói rõ sai email hay mật khẩu');

      await t.dien('Mật khẩu', MAT_KHAU);
      await t.bam('Đăng nhập', 'button');
      await t.choChu('Tổng Quan');
      await t.choYen();
      await chup('menu-quan-tri', 'Quản trị — trang chủ và menu đầy đủ 12 mục');

      for (const [vaiTro, ten, moTa] of [
        ['THU_KHO', 'menu-thu-kho', 'Thủ kho — kho, phiếu đề nghị, danh mục đối tác'],
        ['QUAN_DOC', 'menu-quan-doc', 'Quản đốc — BOM, sản xuất, tiến độ tổ'],
        ['QA_QC', 'menu-qc', 'QA/QC — kiểm định, xem tồn và sản xuất'],
        ['TO_TRUONG', 'menu-to-truong', 'Tổ trưởng — chỉ phiếu đề nghị và tiến độ của tổ mình'],
      ]) {
        await t.dangNhapNhanh(vaiTro);
        await t.moTrang('/');
        await chup(ten, moTa);
      }
    },
  },

  {
    luong: 'UF1b — Phiên làm việc',
    buoc: async (t, chup, { MAT_KHAU }) => {
      await t.dangNhapNhanh('ADMIN');
      await t.moTrang('/settings');
      await t.bam('Tài khoản', 'button');
      await t.dien('Mật khẩu hiện tại', MAT_KHAU);
      await t.dien('Mật khẩu mới', 'MatKhauMoi@2026');
      await t.dien('Xác nhận mật khẩu mới', 'MatKhauMoi@2026');
      await t.bam('Đổi mật khẩu', 'button');
      await t.choChu('Đổi mật khẩu thành công');
      await chup('doi-mat-khau', 'Đổi mật khẩu của chính mình (Cài đặt → Tài khoản)');
      // trả lại mật khẩu demo cho các luồng sau
      const tra = await t.goiApi('PUT', '/api/auth/doi-mat-khau', { matKhauCu: 'MatKhauMoi@2026', matKhauMoi: MAT_KHAU });
      if (tra.status !== 200) throw new Error(`Không trả lại được mật khẩu demo: ${tra.status}`);

      // Tài khoản bị khoá khi đang dùng: QC đang mở trang thì Quản trị khoá
      await t.dangNhapNhanh('QA_QC');
      await t.moTrang('/qaqc');
      const qc = ds((await t.goiApiVoi('ADMIN', 'GET', '/api/auth/users')).body).find((u) => u.email === 'qc@demo.local');
      const khoa = await t.goiApiVoi('ADMIN', 'PUT', `/api/auth/users/${qc.id}/status`);   // bật / tắt khoá
      if (khoa.body?.trangThai !== 'TamKhoa') throw new Error(`Khoá tài khoản QC: ${khoa.status} ${khoa.body?.message}`);
      await t.bam('Tồn Kho', 'a');                       // thao tác kế tiếp → API trả 401 → tự về trang đăng nhập
      await t.cho(`() => location.pathname === '/login'`, 'tự về trang đăng nhập');
      await t.dien('Email', 'qc@demo.local');
      await t.dien('Mật khẩu', MAT_KHAU);
      await t.bam('Đăng nhập', 'button');
      await t.choChu('bị khóa');
      await chup('bi-khoa-giua-phien', 'Bị khoá giữa phiên → tự đăng xuất; đăng nhập lại bị từ chối');
      await t.goiApiVoi('ADMIN', 'PUT', `/api/auth/users/${qc.id}/status`);                // mở khoá lại
    },
  },

  {
    luong: 'UF2 — Lập kế hoạch, bóc tách vật tư, duyệt',
    buoc: async (t, chup) => {
      await t.dangNhapNhanh('QUAN_DOC');
      await t.moTrang('/production');
      await chup('ke-hoach-danh-sach', 'Danh sách kế hoạch sản xuất (Quản đốc)');

      await t.bam('Lập Kế hoạch mới', 'button');
      await t.chonTheoNhan('Tổ Sản Xuất', 'Tổ May bọc');
      await t.chonCoTuyChon(TP);
      await t.dienChon('input[placeholder="Số lượng"]', SL_KH);
      await t.bam('Nổ hết tới NVL', 'button');
      await t.bam('Bóc tách Vật Tư', 'button');
      await t.choChu('Lưu Kế Hoạch');
      await t.cuonToi('1. Danh sách Thành phẩm');
      await chup('boc-tach-nvl', `Bóc tách ${SL_KH} lưng ghế 135 tới NVL gốc — trừ phần kế hoạch khác đã giữ chỗ, đỏ = cần mua`);

      await t.bam('Chỉ cấp 1 (mục chính)', 'button');
      await t.bam('Bóc tách Vật Tư', 'button');
      await t.choChu('Lưu Kế Hoạch');
      await chup('boc-tach-cap-1', 'Cùng kế hoạch, chỉ bóc cấp 1 — phôi composite là mục cần làm thêm');

      await t.bam('Lưu Kế Hoạch', 'button');
      await t.choChu('Đã lưu kế hoạch');
      await chup('ke-hoach-cho-duyet', 'Lưu kế hoạch → trạng thái Chờ duyệt');

      const kh = ds((await t.goiApi('GET', '/api/khsx')).body).sort((a, b) => b.id - a.id)[0];
      nho.maKeHoach = kh.maKeHoach;

      await t.dangNhapNhanh('ADMIN');
      await t.moTrang('/production');
      await t.bamTrongHang(nho.maKeHoach, 'Duyệt');
      await t.choChu('Đã phê duyệt');
      await chup('ke-hoach-da-duyet', `Quản trị duyệt ${nho.maKeHoach} — vật tư của kế hoạch chuyển sang "đã cam kết"`);
    },
  },

  {
    luong: 'UF3 — Phát lệnh, báo tiến độ, QC nghiệm thu',
    buoc: async (t, chup) => {
      await t.dangNhapNhanh('QUAN_DOC');
      await t.moTrang('/production');
      await t.bam('Lệnh Sản Xuất', 'button');
      await t.bam('Phát Lệnh Sản Xuất', 'button');
      await t.chonTheoNhan('Từ Kế Hoạch đã duyệt', nho.maKeHoach);
      await t.dien('Ngày yêu cầu hoàn thành', '2026-11-20');
      await t.dien('Ghi chú', 'Giao đợt 1 cho đại lý');
      await chup('phat-lenh', `Phát lệnh từ kế hoạch ${nho.maKeHoach} — sản phẩm lấy nguyên từ kế hoạch`);
      await t.bam('Phát Lệnh', 'button');
      await t.choChu('Đã phát lệnh');

      const lenh = ds((await t.goiApi('GET', '/api/lenhsx')).body).sort((a, b) => b.id - a.id)[0];
      nho.maLenh = lenh.maLenh;
      await t.bamTrongHang(nho.maLenh, 'Tiến độ');
      await t.dienTrongHang(TP, 'input[type=number]', SL_KH);
      await chup('bao-tien-do', 'Quản đốc ghi số tổ đã làm đủ');
      await t.bam('Lưu tiến độ', 'button');
      await t.choChu('Đã cập nhật tiến độ');
      await t.bam('Đóng', 'button');
      await chup('lenh-cho-qc', 'Làm đủ số → lệnh sang Chờ QC (không tự Hoàn thành)');

      await t.dangNhapNhanh('QA_QC');
      await t.moTrang('/qaqc');
      await t.bam('Lập Phiếu Mới', 'button');
      await t.chonTheoNhan('Loại Kiểm Định', 'Đầu ra');
      await t.chonTheoNhan('Lệnh sản xuất cần nghiệm thu', nho.maLenh);
      await t.chonTheoNhan('Hàng Hoá', TP);
      await t.dien('SL Kiểm', SL_KH);
      await t.dien('SL Huỷ', 2);                         // form tự bù ô "đạt" = kiểm − sửa lại − huỷ
      await t.dien('Loại lỗi', 'Rách simili đường may');
      await chup('qc-dau-ra', `Phiếu QC đầu ra gắn lệnh ${nho.maLenh}: đạt ${SL_KH - 2}, huỷ 2`);
      await t.bam('Lưu Phiếu', 'button');
      await t.choChu('Đã lưu phiếu kiểm định');
      await chup('qc-danh-sach', 'Danh sách phiếu kiểm định');

      await t.dangNhapNhanh('QUAN_DOC');
      await t.moTrang('/production');
      await t.bam('Lệnh Sản Xuất', 'button');
      await t.bamTrongHang(nho.maLenh, 'Tiến độ');
      await chup('lenh-hoan-thanh', 'QC kết luận hết số đã làm → lệnh tự Hoàn thành, ghi rõ đạt / huỷ');
    },
  },

  {
    luong: 'Bổ sung — Quản trị và danh mục',
    buoc: async (t, chup) => {
      await t.dangNhapNhanh('ADMIN');
      await t.moTrang('/users');
      await chup('tai-khoan', 'Danh sách tài khoản (Quản trị)');
      await t.bamTrongHang('thukho@demo.local', 'Sửa tài khoản');
      await chup('tai-khoan-sua', 'Sửa tài khoản / đặt lại mật khẩu');

      await t.moTrang('/hanghoa');
      await chup('hang-hoa', 'Danh mục hàng hoá');

      await t.moTrang('/bom');
      await t.bam('GT01-10004');
      await t.choYen();
      await t.bam('Mở rộng', 'button').catch(() => {});
      await chup('bom-da-cap', 'Định mức BOM nhiều cấp — lưng ghế 90 → phôi composite → NVL');

      await t.moTrang('/settings');
      await t.bam('Thông tin hệ thống', 'button');
      await t.choChu('SQL Server');
      await chup('thong-tin-he-thong', 'Cài đặt → Thông tin hệ thống');

      await t.dangNhapNhanh('THU_KHO');
      await t.moTrang('/catalog');
      await chup('danh-muc-thu-kho', 'Thủ kho quản lý đối tác — không có tab Tổ, không có nút xoá');
    },
  },

  {
    luong: 'Bổ sung — Phiếu đề nghị và kho',
    buoc: async (t, chup) => {
      // Tổ trưởng lập phiếu xin NVL cho lệnh vừa làm (qua API — form đã chụp riêng)
      await t.dangNhapNhanh('TO_TRUONG');
      const lap = await t.goiApi('POST', '/api/phieudenghi', {
        loaiPhieu: 'XUAT_NVL', khoXuatId: 1, lyDo: `Xuất NVL cho lệnh ${nho.maLenh}`,
        danhSachHang: [{ hangHoaId: 11, slCan: 48 }, { hangHoaId: 13, slCan: 420 }, { hangHoaId: 14, slCan: 60 }],
      });
      if (lap.status !== 201) throw new Error(`Lập phiếu đề nghị: ${lap.status} ${lap.body?.message}`);
      nho.maPDN = lap.body.maPhieu;
      await t.moTrang('/phieudenghi');
      await t.bam('Tạo phiếu mới', 'button');
      await t.choYen();
      await chup('phieu-de-nghi-form', 'Tổ trưởng lập phiếu đề nghị — bộ phận khoá theo tổ của mình');
      await t.moTrang('/phieudenghi');
      await chup('phieu-de-nghi-to-truong', 'Tổ trưởng chỉ thấy phiếu của tổ mình');

      await t.dangNhapNhanh('THU_KHO');
      await t.moTrang('/phieudenghi');
      await t.bam(nho.maPDN);
      await t.choYen();
      await chup('phieu-de-nghi-chi-tiet', `Thủ kho mở ${nho.maPDN} — ghi thực xuất rồi duyệt`);
      await t.bam('Duyệt', 'button');
      await t.choChu('Đã duyệt phiếu');
      await t.bam(nho.maPDN);
      await t.choYen();
      await t.bam('Hoàn tất', 'button');
      await t.choChu('Đã hoàn tất phiếu');
      await chup('phieu-de-nghi-hoan-tat', 'Hoàn tất → trừ kho trong một giao dịch, sinh phiếu kho');

      await t.bam(nho.maPDN);
      await t.choYen();
      await t.bam('In', 'button');
      await t.choYen();
      await chup.a4('div[style*="z-index: 10000"] > div:last-child', 'phieu-de-nghi-in-a4', `Bản in A4 của ${nho.maPDN}`);

      await t.moTrang('/inventory');
      await chup('ton-kho', 'Tồn kho hiện tại — số lượng, giá vốn bình quân, giá trị tồn');
      await t.bam('Thẻ Kho', 'button');
      await t.dien('Mã Hàng Hoá', 'GT05-10010');
      await t.bam('Tra cứu', 'button');
      await t.choYen();
      await chup('the-kho', 'Thẻ kho Mouse 8ly — tồn trước / sau từng giao dịch');
      await t.bam('Báo Cáo N-X-T', 'button');
      await t.bam('Lấy Báo Cáo', 'button');
      await t.choYen();
      await t.cuonToi('3. TỒN KHO VẬT TƯ');               // kỳ này chỉ vật tư có biến động
      await chup('bao-cao-nxt', 'Báo cáo nhập – xuất – tồn theo kỳ');

      await t.moTrang('/warehouse');
      await chup('phieu-kho', 'Danh sách phiếu nhập – xuất kho (gồm phiếu sinh từ phiếu đề nghị)');
    },
  },

  {
    luong: 'Bổ sung — Trang chủ và tiến độ tổ',
    buoc: async (t, chup) => {
      await t.dangNhapNhanh('ADMIN');
      await t.moTrang('/');
      await chup('trang-chu', 'Trang chủ sau các luồng — KPI kế hoạch, tỷ lệ đạt QC, cảnh báo kho');
      await t.dangNhapNhanh('TO_TRUONG');
      await t.moTrang('/tien-do-to');
      await chup('tien-do-to', 'Tổ trưởng xem tiến độ lệnh và phiếu của tổ mình');
    },
  },

  {
    // 04/11 — bổ sung sửa / xoá theo yêu cầu SV (US-QC-05, US-QD-06 AC7–9, US-QD-04 AC5–7, US-AD-06) — để CUỐI cho số ảnh 01–37 không đổi
    luong: 'Bổ sung — Sửa / xoá chứng từ',
    buoc: async (t, chup) => {
      // QC: lưu nháp → sửa → kết luận (phiếu đã kết luận thì hết nút Xoá)
      await t.dangNhapNhanh('QA_QC');
      await t.moTrang('/qaqc');
      await t.bam('Lập Phiếu Mới', 'button');
      await t.chonTheoNhan('Hàng Hoá', 'GT05-50001');
      await t.dien('SL Kiểm', 20);
      await t.bam('Lưu nháp', 'button');
      await t.choChu('Đã lưu nháp');
      const nhap = ds((await t.goiApi('GET', '/api/qaqc?page=1&limit=5')).body)[0];
      await chup('qc-luu-nhap', `Lưu nháp ${nhap.maKiemTra} (Chờ kiểm tra) — chưa cộng vào lệnh / kho, có nút Sửa và Xoá`);
      await t.bamTrongHang(nhap.maKiemTra, 'Sửa');
      await t.dien('SL Huỷ', 1);
      await t.dien('Loại lỗi', 'Keo vón cục');
      await chup('qc-sua-nhap', `Sửa phiếu nháp ${nhap.maKiemTra} rồi kết luận`);
      await t.bam('Lưu Phiếu', 'button');
      await t.choChu('Đã cập nhật phiếu');
      await chup('qc-da-ket-luan', 'Phiếu đã kết luận — không còn nút Xoá (chỉ phiếu nháp xoá được)');

      // Phiếu đề nghị chờ duyệt: người lập xoá được
      await t.dangNhapNhanh('QUAN_DOC');
      const to = ds((await t.goiApi('GET', '/api/tosanxuat')).body).find((x) => x.maTo === 'TO-MAY');
      const pdn = await t.goiApi('POST', '/api/phieudenghi', {
        loaiPhieu: 'XUAT_NVL', toSanXuatId: to.id, khoXuatId: 1, lyDo: 'Lập nhầm — trùng phiếu',
        danhSachHang: [{ hangHoaId: 12, slCan: 100 }],
      });
      if (pdn.status !== 201) throw new Error(`Lập phiếu đề nghị: ${pdn.status} ${pdn.body?.message}`);
      await t.moTrang('/phieudenghi');
      await t.bam(pdn.body.maPhieu);
      await t.choYen();
      await chup('phieu-de-nghi-xoa', `Người lập mở ${pdn.body.maPhieu} còn Chờ duyệt — có nút Xoá`);
      await t.bam('Xoá', 'button');
      await t.choChu('Đã xoá phiếu');
      await chup('phieu-de-nghi-da-xoa', `Đã xoá ${pdn.body.maPhieu} — chưa duyệt nên chưa động kho`);

      // Lệnh chưa thực hiện: sửa hạn và số lượng
      const lenh = await t.goiApi('POST', '/api/lenhsx', {
        toSanXuatId: to.id, ngayYeuCau: '2026-11-25', danhSachSanPham: [{ sanPhamId: 1, soLuongYeuCau: 20 }],
      });
      if (lenh.status !== 201) throw new Error(`Phát lệnh: ${lenh.status} ${lenh.body?.message}`);
      await t.moTrang('/production');
      await t.bam('Lệnh Sản Xuất', 'button');
      await t.bamTrongHang(lenh.body.maLenh, 'Sửa');
      await t.dien('Ngày yêu cầu hoàn thành', '2026-11-30');
      await t.dienChon('input[placeholder="SL"]', 25);
      await chup('sua-lenh', `Sửa lệnh độc lập ${lenh.body.maLenh} khi còn Chưa thực hiện — đổi hạn và số lượng`);
      await t.bam('Lưu thay đổi', 'button');
      await t.choChu('Đã cập nhật lệnh');

      // Huỷ phiếu nhập lập sai bằng phiếu đảo
      await t.dangNhapNhanh('ADMIN');
      const pn = await t.goiApi('POST', '/api/phieunhapxuat', {
        loaiPhieu: 'NHAP_MUA', ghiChu: 'Nhập simili đợt 2', danhSachHang: [{ hangHoaId: 9, soLuong: 20, donGia: 52000 }],
      });
      if (pn.status !== 201) throw new Error(`Lập phiếu nhập: ${pn.status} ${pn.body?.message}`);
      await t.moTrang('/warehouse');
      await t.bamTrongHang(pn.body.maPhieu, 'Xem');
      await chup('huy-phieu-kho', `Quản trị mở ${pn.body.maPhieu} (nhập sai giá 52.000) — nút Huỷ phiếu`);
      t.traLoiHopThoai('Nhập sai đơn giá — giá đúng 45.000');
      await t.bam('Huỷ phiếu', 'button');
      await t.choChu('Đã huỷ');
      await chup('huy-phieu-kho-ds', 'Phiếu gốc ghi "Đã huỷ → PX-…", phiếu xuất đảo ghi "Đảo của PN-…" — sổ không xoá dòng nào');
      await t.moTrang('/inventory');
      await t.bam('Thẻ Kho', 'button');
      await t.dien('Mã Hàng Hoá', 'GT05-20009');
      await t.bam('Tra cứu', 'button');
      await t.choYen();
      await chup('huy-phieu-the-kho', 'Thẻ kho simili vàng: nhập 20 × 52.000 rồi xuất đảo đúng 20 × 52.000 — tồn và giá trị về như cũ');
    },
  },
];
