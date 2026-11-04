/* ============================================================
   Đối chiếu sau khi chuyển: bóc tách BOM trên SQL Server  ==  bóc tách trên dữ liệu Mongo gốc?
   ------------------------------------------------------------
   Chạy (sau npm run db:demo:that):  node DATN/chuyen-du-lieu/doi-chieu.mjs
   Với MỌI thành phẩm có BOM đang dùng, ở CẢ HAI chế độ (nổ hết / chỉ cấp 1):
     - SQL : dbo.fn_BocTachBOM trên CSDL QLSX_XuongGT (đọc qua login ứng dụng trong backend/.env)
     - Mongo: tính lại bằng JS ngay trên snapshot/mongo.json — dữ liệu GỐC, chưa gộp dòng trùng, chưa làm tròn
   So từng vật tư, lệch > 1e-6 là báo. Bắt được: gộp dòng sai, làm tròn sai, nối sai Id, mất dòng.
   Thoát mã 1 nếu có lệch.
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DATN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = path.resolve(DATN, '../backend');
process.chdir(BACKEND);   // config/db.js đọc .env theo thư mục chạy
const sequelize = (await import(pathToFileURL(path.join(BACKEND, 'config/db.js')))).default;
const { QueryTypes } = (await import(pathToFileURL(path.join(BACKEND, 'node_modules/sequelize/lib/index.mjs'))));
const goc = JSON.parse(fs.readFileSync(path.join(DATN, 'chuyen-du-lieu/snapshot/mongo.json'), 'utf8'));

const hang = new Map(goc.hangHoa.map((h) => [h._id, h]));
const bom = new Map(goc.bom
  .filter((b) => b.trangThai !== 'NGUNG_SU_DUNG' && !/^UAT/i.test(hang.get(b.thanhPhamId).maHangHoa))   // rác UAT không chuyển
  .map((b) => [b.thanhPhamId, b]));

// Cùng quy tắc với fn_BocTachBOM: cần = SL cha × định mức × (1 + hao hụt%), lá = món không còn BOM (hoặc chạm cấp 1)
const boTach = (id, soLuong, chiCapMot, kq = new Map()) => {
  for (const v of bom.get(id).danhSachVatTu) {
    const can = soLuong * v.soLuong * (1 + (v.haoHut_PhanTram || 0) / 100);
    if (!chiCapMot && bom.has(v.vatTuId)) boTach(v.vatTuId, can, chiCapMot, kq);
    else {
      const ma = hang.get(v.vatTuId).maHangHoa.toUpperCase();   // SQL không phân biệt hoa thường
      kq.set(ma, (kq.get(ma) || 0) + can);
    }
  }
  return kq;
};

let soLan = 0;
let soLech = 0;
try {
  for (const chiCapMot of [0, 1]) {
    for (const tpId of bom.keys()) {
      const ma = hang.get(tpId).maHangHoa;
      const dong = await sequelize.query(
        `DECLARE @ds dbo.DanhSachSanXuat;
         INSERT @ds SELECT Id, 1 FROM dbo.HangHoa WHERE maHangHoa = :ma;
         SELECT UPPER(h.maHangHoa) AS ma, bt.tongCanThiet
         FROM dbo.fn_BocTachBOM(@ds, :chiCapMot) bt JOIN dbo.HangHoa h ON h.Id = bt.vatTuId`,
        { replacements: { ma, chiCapMot }, type: QueryTypes.SELECT });
      const sql = new Map(dong.map((r) => [r.ma, Number(r.tongCanThiet)]));
      const mongo = boTach(tpId, 1, chiCapMot);
      soLan++;
      const lech = [...new Set([...sql.keys(), ...mongo.keys()])]
        .filter((k) => Math.abs((sql.get(k) || 0) - (mongo.get(k) || 0)) > 1e-6);
      if (lech.length) {
        soLech++;
        console.log(`!! ${chiCapMot ? 'chỉ cấp 1' : 'nổ hết'} ${ma}: ${lech.slice(0, 5).map((k) => `${k} mongo=${mongo.get(k)} sql=${sql.get(k)}`).join('; ')}`);
      }
    }
  }
} finally {
  await sequelize.close();
}
console.log(`== Đối chiếu ${soLan} lần bóc tách (${bom.size} thành phẩm × 2 chế độ) → lệch ${soLech}`);
if (soLech) process.exit(1);
