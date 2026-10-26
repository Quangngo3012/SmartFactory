// Lỗi nghiệp vụ có chủ đích: controller / service `throw new LoiNghiepVu(400, 'Mã hàng hoá đã tồn tại')`,
// middleware lỗi tập trung trả đúng mã HTTP + câu thông báo (nguyên văn AC). Express 5 tự bắt lỗi của hàm async.
export class LoiNghiepVu extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'LoiNghiepVu';
    this.status = status;
  }
}
