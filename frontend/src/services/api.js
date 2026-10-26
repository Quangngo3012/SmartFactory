// Cấu hình API tập trung cho toàn bộ ứng dụng
// Khi deploy lên cloud, chỉ cần đổi VITE_API_URL trong file .env
// Ví dụ: VITE_API_URL=https://smartfactory-api.onrender.com

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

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
