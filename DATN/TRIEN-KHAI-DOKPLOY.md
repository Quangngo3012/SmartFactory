# Triển khai SmartFactory lên Dokploy

Hai service trong cùng một project Dokploy:

| Service | Loại | Nguồn | Ra internet? |
|---|---|---|---|
| `smartfactory-sql` | Application, provider **Docker** | image `mcr.microsoft.com/mssql/server:2022-latest` | **Không** — chỉ app gọi qua mạng nội bộ |
| `smartfactory-app` | Application, provider **GitHub** | repo này, **Build Type = Dockerfile** | Có — tên miền + HTTPS |

Image của app ([`Dockerfile`](../Dockerfile)) chứa cả giao diện React đã build lẫn máy chủ API: một container, một tên miền,
giao diện gọi API cùng nguồn (`/api/...`) nên không phải cấu hình CORS hay địa chỉ API.

> Yêu cầu máy chủ: CPU **x86_64** (image SQL Server không có bản ARM), còn trống **≥ 2 GB RAM** cho SQL Server.

---

## 1. Service SQL Server

1. Project → **Create Service → Application**, đặt tên `smartfactory-sql`.
2. Tab **General → Provider: Docker** → Docker Image: `mcr.microsoft.com/mssql/server:2022-latest` → Save.
3. Tab **Environment**:
   ```env
   ACCEPT_EULA=Y
   MSSQL_PID=Express
   MSSQL_SA_PASSWORD=<mật khẩu sa mạnh: ≥ 8 ký tự, có hoa, thường, số, ký tự đặc biệt>
   TZ=Asia/Ho_Chi_Minh
   ```
   `TZ` bắt buộc: các cột thời gian mặc định `SYSDATETIME()` lấy giờ máy chủ SQL, ứng dụng ghi giờ +07:00 —
   để SQL Server chạy giờ UTC thì thời điểm do CSDL tự điền sẽ lệch 7 tiếng.
4. Tab **Advanced → Volumes**: thêm **Volume Mount**, tên `smartfactory-mssql`, mount path `/var/opt/mssql`
   (không có volume thì xoá / deploy lại container là **mất toàn bộ dữ liệu**).
5. **Không** thêm domain, **không** mở cổng 1433 ra ngoài. **Deploy**.
6. Ghi lại **App Name** ở tab General (dạng `smartfactory-sql-xxxxxx`) — đây là `DB_HOST` của app.

## 2. Service ứng dụng

1. **Create Service → Application**, tên `smartfactory-app`.
2. **Provider: GitHub** → repo `Quangngo3012/SmartFactory`, branch `main`.
3. **Build Type: Dockerfile** — Docker File: `Dockerfile`, Docker Context Path: `.` (để trống Docker Build Stage).
4. Tab **Environment** — lần deploy ĐẦU TIÊN (có bước khởi tạo CSDL):
   ```env
   DB_HOST=<App Name của smartfactory-sql>
   DB_PORT=1433
   DB_NAME=SmartFactory
   DB_USER=smartfactory_app
   DB_PASSWORD=<mật khẩu mới cho login ứng dụng — KHÔNG dùng lại mật khẩu sa>
   JWT_SECRET=<chuỗi ngẫu nhiên dài>

   # Chỉ cho lần đầu: tạo CSDL, bảng, login ứng dụng
   KHOI_TAO_CSDL=1
   DB_ADMIN_USER=sa
   DB_ADMIN_PASSWORD=<MSSQL_SA_PASSWORD ở bước 1>

   # Cách A — dữ liệu mẫu để demo (5 tài khoản @demo.local, ĐỔI mật khẩu thành giá trị dưới đây)
   DU_LIEU_MAU=1
   MAT_KHAU_TAI_KHOAN_MAU=<mật khẩu ≥ 8 ký tự cho các tài khoản demo>

   # Cách B — CSDL trống để dùng thật: bỏ 2 dòng cách A, thay bằng
   # QUAN_TRI_EMAIL=<email quản trị>
   # QUAN_TRI_MAT_KHAU=<mật khẩu ≥ 8 ký tự>
   ```
   Sinh `JWT_SECRET` (và mật khẩu ngẫu nhiên) trên máy bất kỳ có Node:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
   ```
   ⚠️ Repo để công khai, mật khẩu mẫu `Demo@...` trong `sample_data.sql` ai cũng đọc được — vì vậy bước khởi tạo
   **bắt buộc** `MAT_KHAU_TAI_KHOAN_MAU` và đổi mật khẩu mọi tài khoản mẫu.
5. Tab **Domains** → Add Domain: tên miền của bạn, **Container Port `5002`**, bật **HTTPS**, Certificate: **Let's Encrypt**.
   (Trỏ bản ghi DNS `A` của tên miền về IP máy chủ Dokploy trước.)
6. **Deploy**, mở tab **Logs**. Thấy lần lượt:
   ```
   == Đã tạo CSDL SmartFactory (Vietnamese_CI_AS, AUTO_CLOSE OFF)
   == Login ứng dụng smartfactory_app đã sẵn sàng
   == Đã chạy schema.sql / bom_mrp.sql / sample_data.sql
   == Đã cấp quyền đọc / ghi / EXECUTE trên SmartFactory cho smartfactory_app
   == Khởi tạo CSDL xong
   ```
   rồi máy chủ chạy. Mở `https://<tên miền>` → đăng nhập `admin@demo.local` / `MAT_KHAU_TAI_KHOAN_MAU` (cách A)
   hoặc `QUAN_TRI_EMAIL` / `QUAN_TRI_MAT_KHAU` (cách B).
7. **Sau khi chạy được — gỡ quyền quản trị SQL khỏi app**: tab Environment **xoá** `KHOI_TAO_CSDL`, `DB_ADMIN_USER`,
   `DB_ADMIN_PASSWORD`, `MAT_KHAU_TAI_KHOAN_MAU`, `QUAN_TRI_*` → **Redeploy**. Từ đây app chỉ dùng login
   `smartfactory_app` (đọc / ghi / EXECUTE, không tạo / xoá bảng được — nguyên tắc quyền tối thiểu như bản chạy máy).

Bước khởi tạo chạy lại nhiều lần vẫn an toàn: CSDL **đã có bảng** thì không chạy lại `schema.sql`
(file này xoá rồi tạo lại bảng), chỉ cập nhật mật khẩu login và cấp lại quyền.

## 2b. Dùng SQL Server có sẵn (server dùng chung, quản lý bằng CloudBeaver) thay cho bước 1

Bỏ qua service `smartfactory-sql`; `DB_HOST` trỏ tới SQL Server đang có (SQL Server 2017 trở lên, kể cả 2025).
Đưa dữ liệu lên bằng MỘT trong hai tệp xuất từ máy dev:

**Cách 1 — `SmartFactory_CloudBeaver.sql` (chạy được hoàn toàn trong CloudBeaver):**
1. SQL Editor (kết nối `master`): `CREATE DATABASE SmartFactory COLLATE Vietnamese_CI_AS;`
2. Mở editor mới, chọn CSDL `SmartFactory` làm CSDL hiện hành → mở / dán nội dung tệp → **Execute script** (Alt+X).
   Mỗi khối trong tệp là một câu `EXEC (N'...')` độc lập nên CloudBeaver tách theo `;` hay `GO` đều chạy đúng.
3. Câu `SELECT` cuối tệp in số dòng từng bảng để đối chiếu (HangHoa 828, TheKho 501, TonKho 755…).

**Cách 2 — `SmartFactory.bak`:** tệp phải nằm trên ổ của máy chủ SQL (CloudBeaver không tải tệp lên được).
SQL Server chạy trong Docker:
```bash
docker exec -u 0 <container-sql> mkdir -p /var/opt/mssql/backup
docker cp SmartFactory.bak <container-sql>:/var/opt/mssql/backup/
docker exec -u 0 <container-sql> chown mssql /var/opt/mssql/backup/SmartFactory.bak
```
rồi chạy trong CloudBeaver (kết nối `master`):
```sql
RESTORE DATABASE SmartFactory FROM DISK = N'/var/opt/mssql/backup/SmartFactory.bak'
WITH MOVE N'SmartFactory'     TO N'/var/opt/mssql/data/SmartFactory.mdf',
     MOVE N'SmartFactory_log' TO N'/var/opt/mssql/data/SmartFactory_log.ldf',
     RECOVERY, STATS = 10;
```

**Sau đó**, ở service ứng dụng (bước 2) đặt `DB_HOST` / `DB_PORT` của server dùng chung, chạy một lần với
`KHOI_TAO_CSDL=1` + `DB_ADMIN_USER` / `DB_ADMIN_PASSWORD` (tài khoản có quyền tạo login), **không** đặt `DU_LIEU_MAU`.
Bước khởi tạo thấy CSDL đã có bảng nên giữ nguyên dữ liệu, chỉ tạo login `smartfactory_app`, gắn lại user của CSDL
(tệp `.bak` mang theo user `smartfactory_app` "mồ côi" từ máy cũ) và cấp quyền. Xong thì gỡ các biến khởi tạo như bước 2.7.

⚠️ Dữ liệu xuất kèm 5 tài khoản `@demo.local` với **mật khẩu mẫu công khai** trong repo → đăng nhập `admin@demo.local`
và **đặt lại mật khẩu cả 5 tài khoản** (Người dùng → Sửa) ngay sau khi lên server. Tệp còn chứa danh mục, BOM, tồn kho
thật của xưởng — chỉ cấp quyền xem CSDL này cho người cần trên server dùng chung.

## 3. Biến môi trường của image

| Biến | Mặc định trong image | Ý nghĩa |
|---|---|---|
| `PORT` | `5002` | Cổng trong container — khai báo ở Domains → Container Port |
| `NODE_ENV` | `production` | Ẩn chi tiết lỗi khỏi phản hồi API |
| `TZ` | `Asia/Ho_Chi_Minh` | Giờ của tiến trình Node (log, ngày tính kỳ báo cáo) |
| `TRUST_PROXY` | `1` | Sau Traefik: lấy IP thật của người dùng cho giới hạn đăng nhập theo IP |
| `THU_MUC_GIAO_DIEN` | `/app/public` | Backend phục vụ giao diện từ thư mục này |
| `THU_MUC_SQL` | `/app/sql` | Kịch bản SQL dùng cho bước khởi tạo |
| `CORS_ORIGINS` | — | Chỉ cần khi có trang ở **tên miền khác** gọi API; cùng tên miền thì tự được phép |
| `DB_TIMEZONE` | `+07:00` | Múi giờ ghi `DATETIME2` (phải trùng `TZ` của SQL Server) |

## 4. Vận hành

- **Cập nhật phiên bản**: push lên `main` → Dokploy → Deploy (hoặc bật Autodeploy). CSDL giữ nguyên trong volume.
- **Dữ liệu thật** (danh mục, BOM, tồn kho): không nằm trong repo. Nạp bằng chính chức năng của hệ thống —
  Hàng hoá → Import Excel, Định mức BOM → Import Excel, Tồn kho → Import kiểm kê.
- **Sao lưu CSDL** (tab Terminal của `smartfactory-sql`, hoặc Schedules):
  ```bash
  mkdir -p /var/opt/mssql/backup
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C \
    -Q "BACKUP DATABASE SmartFactory TO DISK = N'/var/opt/mssql/backup/SmartFactory.bak' WITH INIT, CHECKSUM"
  ```
  (Bản Express không hỗ trợ `WITH COMPRESSION` — thêm vào sẽ báo lỗi.)
  Tệp `.bak` nằm trong volume — chép ra ngoài máy chủ định kỳ.
- **Kiểm tra sống**: `GET /api/health` → `{"trangThai":"ok","csdl":"ok"}`. Image có sẵn `HEALTHCHECK` gọi địa chỉ này.

## 5. Sự cố thường gặp

| Hiện tượng (Logs của app) | Nguyên nhân / cách xử lý |
|---|---|
| `.. chờ SQL Server (n/30)` rồi `Không kết nối được SQL Server` | `DB_HOST` sai App Name, hoặc service SQL chưa chạy (thiếu RAM, CPU ARM) — xem Logs của `smartfactory-sql` |
| `Login failed for user 'sa'` | `DB_ADMIN_PASSWORD` khác `MSSQL_SA_PASSWORD` |
| `Login failed for user 'smartfactory_app'` sau khi đã gỡ biến khởi tạo | Đổi `DB_PASSWORD` mà không chạy khởi tạo lại → bật tạm `KHOI_TAO_CSDL=1` + `DB_ADMIN_*` một lần |
| SQL Server dừng ngay, log báo password | `MSSQL_SA_PASSWORD` chưa đủ mạnh theo chính sách SQL Server |
| Giờ tạo phiếu lệch 7 tiếng | Thiếu `TZ=Asia/Ho_Chi_Minh` ở service SQL |
| Build lỗi ở `npm ci` | Đổi `package.json` mà chưa cập nhật `package-lock.json` — chạy `npm install` trên máy rồi commit lockfile |
