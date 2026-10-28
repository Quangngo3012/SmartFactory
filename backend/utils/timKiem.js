// Mẫu tìm kiếm "chứa từ khoá" cho LIKE của SQL Server (SRS Bước 5 mục 0).
// %, _ và [ là ký tự đặc biệt của LIKE: không thoát thì gõ "50%" sẽ khớp mọi chuỗi bắt đầu bằng 50, gõ "[" có thể lỗi câu lệnh.
// Bọc trong [ ] để SQL Server hiểu đúng là ký tự thường. Giá trị vẫn đi qua tham số (replacements) → không SQL injection.
export const mauLike = (tuKhoa) => `%${String(tuKhoa).trim().replace(/[%_[]/g, '[$&]')}%`;
