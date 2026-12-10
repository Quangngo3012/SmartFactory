# Hồ sơ đồ án — SmartFactory

Tài liệu phân tích, thiết kế, kiểm thử và triển khai của đồ án. Giới thiệu dự án và cách chạy nhanh: [README ở thư mục gốc](../README.md).

## Phân tích theo 6 bước

| Tài liệu | Nội dung |
|---|---|
| [B1](B1-y-tuong-kha-thi.md) | Ý tưởng và đánh giá khả thi |
| [B2](B2-actor-behavior.md) | Tác nhân và hành vi |
| [B3](B3-user-stories.md) | User story và tiêu chí chấp nhận |
| [B4](B4-user-flow.md) | Sơ đồ luồng người dùng |
| [B5](B5-module-ipo.md) | Thiết kế module, đặc tả Input – Processing – Output |
| [SYSTEM-PROMPT](SYSTEM-PROMPT.md) | Bước 6: quy tắc giao cho AI khi hỗ trợ lập trình |
| [SRS](SRS.md) | Đặc tả yêu cầu, gộp từ B1–B5 |

## Các module

| Tài liệu | Nội dung |
|---|---|
| [M0](M0-phan-tich-thiet-ke.md) · [từ điển dữ liệu](M0-tu-dien-du-lieu.md) | Use case, phân quyền, ERD, kiến trúc |
| [M1](M1-nen-tang-du-an.md) | Nền tảng dự án, kết nối SQL Server |
| [M2](M2-xac-thuc-phan-quyen.md) | Xác thực và phân quyền |
| [M3](M3-ho-so-danh-muc-tai-lieu.md) | Quản lý danh mục |
| [M4](M4-vong-doi-thoi-han-phi.md) | Định mức BOM và kế hoạch sản xuất |
| [M5](M5-nhac-han-thong-bao.md) | Lệnh sản xuất và kiểm soát chất lượng |
| [M6](M6-tra-cuu-bao-cao-nhap-xuat.md) | Kho, nhập – xuất, giá vốn, báo cáo |
| [M7](M7-tri-thuc-ai.md) | Ý tưởng ứng dụng AI (tuỳ chọn) |
| [M8](M8-kiem-thu-hoan-thien-trien-khai.md) · [bảng ca kiểm thử](M8-bang-ca-kiem-thu.md) · [hiệu năng](M8-do-hieu-nang.md) | Kiểm thử, hoàn thiện, triển khai |
| [M9](M9-bao-cao-bao-ve.md) | Báo cáo và bảo vệ |

## Cài đặt và triển khai

| Tài liệu | Nội dung |
|---|---|
| [HUONG-DAN-CAI-DAT](HUONG-DAN-CAI-DAT.md) | Cài đặt và chạy trên máy Windows |
| [TRIEN-KHAI-DOKPLOY](TRIEN-KHAI-DOKPLOY.md) | Triển khai bằng Docker / Dokploy |

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `sql/` | Lược đồ, hàm bóc tách, dữ liệu mẫu, kiểm thử ràng buộc |
| `diagrams/` | Nguồn và ảnh sơ đồ ([cách xuất lại](diagrams/README.md)) |
| `anh-giao-dien/` | [Ảnh chụp giao diện](anh-giao-dien/README.md) |
| `kiem-thu/` | Công cụ sinh bảng ca kiểm thử, chụp giao diện và kết quả đã chạy |
| `chuyen-du-lieu/` | Script chuyển dữ liệu của xưởng vào CSDL demo (dữ liệu không kèm trong repo) |
| `srs/` | Nguồn để dựng file SRS |

## Tài liệu làm việc ban đầu

[OVERVIEW](OVERVIEW.md), [TECH_STACK](TECH_STACK.md), [DATABASE](DATABASE.md), [PLAN](PLAN.md), [TASKS](TASKS.md) và
[TONG-KET-PHIEN](TONG-KET-PHIEN.md) ghi lại quá trình thực hiện. Chỗ nào khác với SRS hoặc mã nguồn thì theo SRS và mã nguồn.
