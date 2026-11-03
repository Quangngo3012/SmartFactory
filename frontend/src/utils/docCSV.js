// Đọc file CSV theo chuẩn RFC 4180 — thay cho cách tách thô `line.split(',')` của bản gốc (US-AD-04 AC5):
//  - ô bọc ngoặc kép được chứa dấu phẩy, xuống dòng, và "" (ngoặc kép kép = một dấu ngoặc kép)
//  - tự nhận dấu phân cách ',' hoặc ';' (Excel cài tiếng Việt hay xuất ';')
//  - bỏ ký tự BOM đầu file (Excel thêm khi lưu "CSV UTF-8")
// Không dùng thư viện ngoài. Hàm thuần (không đụng DOM) → backend kiểm thử được: backend/tests/mod2.hangHoa.test.js

// → [{ dong, cot: [...] }] — `dong` là số dòng trong file nơi bản ghi BẮT ĐẦU (để báo lỗi đúng dòng)
export function docCSV(vanBan) {
  const s = String(vanBan ?? '').replace(/^\uFEFF/, '');
  const dongDau = s.split(/\r?\n/, 1)[0] ?? '';
  const phanCach = (dongDau.match(/;/g)?.length ?? 0) > (dongDau.match(/,/g)?.length ?? 0) ? ';' : ',';

  const ketQua = [];
  let cot = [];
  let o = '';
  let trongNgoac = false;
  let dong = 1;
  let dongBatDau = 1;

  const ketThucBanGhi = () => {
    cot.push(o);
    if (!(cot.length === 1 && cot[0].trim() === '')) ketQua.push({ dong: dongBatDau, cot }); // bỏ dòng trống
    cot = [];
    o = '';
  };

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (trongNgoac) {
      if (c === '"' && s[i + 1] === '"') { o += '"'; i++; }
      else if (c === '"') trongNgoac = false;
      else { if (c === '\n') dong++; o += c; }
    } else if (c === '"') {
      trongNgoac = true;
    } else if (c === phanCach) {
      cot.push(o);
      o = '';
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      ketThucBanGhi();
      dong++;
      dongBatDau = dong;
    } else {
      o += c;
    }
  }
  if (o !== '' || cot.length > 0) ketThucBanGhi();
  return ketQua;
}

// Kiểm một ô giá vốn ở giao diện (xem trước khi gửi) — cùng quy tắc với docGiaVon() ở backend,
// backend vẫn kiểm lại vì không tin dữ liệu trình duyệt gửi lên.
export function kiemGiaVon(giaTri) {
  const s = String(giaTri ?? '').trim();
  if (!s) return 'Thiếu giá vốn';
  if (s.startsWith('-')) return `Giá vốn không được âm (${s})`;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return `"${s}" có dấu chấm phân cách hàng nghìn — hãy ghi số liền (vd 15000)`;
  if (!/^\d+(\.\d+)?$/.test(s)) return `Giá vốn không phải số ("${s}")`;
  return null;
}

// File giá vốn → { items: [{ dong, maHangHoa, giaVon }], loiDong: [{ dong, ma, lyDo }], loiFile }
// items giữ NGUYÊN mọi dòng có dữ liệu (kể cả dòng lỗi) để máy chủ trả báo cáo đầy đủ theo số dòng.
export function docBangGiaVon(vanBan) {
  const banGhi = docCSV(vanBan);
  if (banGhi.length < 2) return { items: [], loiDong: [], loiFile: 'File không có dữ liệu (cần dòng tiêu đề + ít nhất 1 dòng)' };

  const tieuDe = banGhi[0].cot.map((t) => t.trim().toLowerCase());
  const viTriMa = tieuDe.indexOf('mahanghoa');
  const viTriGia = tieuDe.indexOf('giavon');
  if (viTriMa === -1 || viTriGia === -1) return { items: [], loiDong: [], loiFile: 'File thiếu cột maHangHoa hoặc giaVon ở dòng tiêu đề' };

  const items = [];
  const loiDong = [];
  for (const { dong, cot } of banGhi.slice(1)) {
    const maHangHoa = (cot[viTriMa] ?? '').trim();
    const giaVon = (cot[viTriGia] ?? '').trim();
    items.push({ dong, maHangHoa, giaVon });
    const lyDo = !maHangHoa ? 'Thiếu mã hàng hoá' : kiemGiaVon(giaVon);
    if (lyDo) loiDong.push({ dong, ma: maHangHoa, lyDo });
  }
  return { items, loiDong, loiFile: null };
}
