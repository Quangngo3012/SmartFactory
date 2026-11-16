// Đọc giá trị từ file Excel / CSV người dùng nạp lên (import hàng hoá, BOM, kiểm kê tồn kho).
// Ô số trong Excel tới đây là kiểu number; ô gõ dạng chữ là string → phải kiểm kỹ, không ép Number() bừa.

// → { so } hoặc { loi }. Chặn "15.000" (dấu chấm phân cách nghìn kiểu Việt: Number("15.000") = 15 → sai 1.000 lần mà không ai biết).
//   duong: bắt buộc > 0 · choTrong: ô trống → { so: macDinh }
export function docSoFile(giaTri, ten, { duong = false, choTrong = false, macDinh = 0 } = {}) {
  const trong = giaTri === null || giaTri === undefined || String(giaTri).trim() === '';
  if (trong) return choTrong ? { so: macDinh } : { loi: `Thiếu ${ten}` };

  let so;
  if (typeof giaTri === 'number') so = giaTri;
  else {
    const s = String(giaTri).trim().replace(',', '.');   // "0,5" kiểu Việt → 0.5
    if (/^\d{1,3}(\.\d{3}){2,}$/.test(s) || /^\d{1,3}\.\d{3}$/.test(String(giaTri).trim())) {
      return { loi: `${ten} "${String(giaTri).trim()}" có dấu chấm phân cách hàng nghìn — hãy ghi số liền (vd 15000)` };
    }
    if (!/^-?\d+(\.\d+)?$/.test(s)) return { loi: `${ten} không phải số ("${String(giaTri).trim()}")` };
    so = Number(s);
  }
  if (!Number.isFinite(so)) return { loi: `${ten} không phải số` };
  if (so < 0) return { loi: `${ten} không được âm` };
  if (duong && !(so > 0)) return { loi: `${ten} phải lớn hơn 0` };
  if (so > 99999999999999) return { loi: `${ten} quá lớn` };
  return { so: Math.round(so * 10000) / 10000 };   // DECIMAL(18,4)
}

export const docChuoiFile = (giaTri) => String(giaTri ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');

// Khoá so sánh không phân biệt hoa thường (CSDL dùng Vietnamese_CI_AS)
export const khoaMa = (giaTri) => docChuoiFile(giaTri).toLocaleUpperCase('vi');

// Kiểm khung chung của thân import: { items: [...] } — ném câu lỗi, người gọi bọc LoiNghiepVu
export function kiemDanhSachImport(items, toiDa = 5000) {
  if (!Array.isArray(items) || items.length === 0) return 'File không có dòng dữ liệu nào';
  if (items.length > toiDa) return `Mỗi lần import tối đa ${toiDa.toLocaleString('vi-VN')} dòng`;
  return null;
}

// Số dòng trong file để báo lỗi (dòng 1 là tiêu đề)
export const soDong = (it, i) => (Number.isInteger(it?.dong) ? it.dong : i + 2);
