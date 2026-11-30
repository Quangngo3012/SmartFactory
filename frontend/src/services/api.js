// Cấu hình API tập trung cho toàn bộ ứng dụng
// - Chạy dev (npm run dev): mặc định gọi backend http://localhost:5002 (hoặc theo VITE_API_URL trong frontend/.env)
// - Bản build không đặt VITE_API_URL (Docker / Dokploy): gọi cùng nguồn '/api/...' — backend phục vụ luôn giao diện
// - Giao diện và API ở hai tên miền khác nhau: build với VITE_API_URL=https://api.ten-mien.vn

const cauHinh = import.meta.env.VITE_API_URL;
export const API_BASE_URL = cauHinh !== undefined ? cauHinh : (import.meta.env.DEV ? 'http://localhost:5002' : '');

/**
 * Helper function để tạo headers chuẩn với token xác thực
 * @returns {Object} Headers object với Content-Type và Authorization
 */
export const getAuthHeaders = () => {
  const userInfo = localStorage.getItem('userInfo');
  const token = userInfo ? JSON.parse(userInfo).token : null;
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
  };
};
