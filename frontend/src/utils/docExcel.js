// Chuyển bảng 2 chiều đọc từ file Excel (dòng 1 = tiêu đề) thành danh sách dòng gửi lên API import.
// Hàm thuần (không đụng trình duyệt) để kiểm thử được từ backend/tests như docCSV.js.
//   cot: [{ khoa, tieuDe, batBuoc }] — khoa là tên trường API, tieuDe là chữ ở dòng tiêu đề của file mẫu
// → { items: [{ dong, ...giá trị }], loiFile }   (dong = số dòng trong Excel, để máy chủ báo lỗi đúng dòng)

const chuan = (s) => String(s ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi').replace(/\s*\(.*\)\s*$/, '');

export function bangThanhDong(bang, cot) {
  if (!Array.isArray(bang) || bang.length === 0) return { items: [], loiFile: 'File trống' };
  const tieuDe = bang[0].map(chuan);
  // Nhận cả tiêu đề tiếng Việt của file mẫu lẫn tên trường (maHangHoa…) — người dùng xuất từ nơi khác vẫn nạp được
  const viTri = cot.map((c) => tieuDe.findIndex((t) => t === chuan(c.tieuDe) || t === chuan(c.khoa)));
  const thieu = cot.filter((c, i) => c.batBuoc && viTri[i] < 0).map((c) => `"${c.tieuDe}"`);
  if (thieu.length) return { items: [], loiFile: `File thiếu cột ${thieu.join(', ')} — hãy dùng file mẫu` };

  const items = [];
  bang.slice(1).forEach((hang, i) => {
    const giaTri = {};
    cot.forEach((c, j) => {
      const o = viTri[j] < 0 ? null : hang[viTri[j]];
      if (o !== null && o !== undefined && String(o).trim() !== '') giaTri[c.khoa] = typeof o === 'string' ? o.trim() : o;
    });
    if (Object.keys(giaTri).length) items.push({ dong: i + 2, ...giaTri });   // bỏ dòng trống hẳn
  });
  if (!items.length) return { items, loiFile: 'File chỉ có dòng tiêu đề, chưa có dữ liệu' };
  return { items, loiFile: null };
}
