# SmartFactory — Giao diện web

Giao diện React 19 + Vite của [SmartFactory](../README.md), chạy ở cổng 5175. Cần backend chạy ở cổng 5002.

```powershell
npm install
npm run dev      # http://localhost:5175
```

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | Chạy chế độ phát triển |
| `npm run build` | Build ra `dist/` |
| `npm run preview` | Chạy thử bản build ở cổng 5175 |
| `npm run lint` | Kiểm tra mã bằng ESLint |

Địa chỉ API lấy từ `VITE_API_URL` trong `.env` (mẫu: `.env.example`). Không đặt thì chế độ phát triển gọi
`http://localhost:5002`, bản build gọi `/api` cùng nguồn.

| Thư mục trong `src/` | Nội dung |
|---|---|
| `pages/` | Các trang chức năng |
| `components/` | Khung trang, menu, hộp thoại dùng chung |
| `context/` | Phiên đăng nhập |
| `services/` | Địa chỉ API và header xác thực |
| `utils/` | Đọc file CSV / Excel khi import |
