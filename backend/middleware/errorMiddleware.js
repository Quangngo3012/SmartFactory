// Xử lý lỗi tập trung (SRS Bước 5 mục 0 — bảng mã phản hồi).
// Controller chỉ cần `throw` (Express 5 tự chuyển lỗi của hàm async tới đây) hoặc `next(err)`.
import logger from '../utils/logger.js';
import { LoiNghiepVu } from '../utils/loi.js';

// Câu dễ hiểu cho các ràng buộc CHECK hay gặp. Ràng buộc là lớp chặn CUỐI (SRS D1, chỉ số K5):
// backend kiểm trước với thông báo nguyên văn AC; tới được đây nghĩa là backend còn sót một trường hợp.
const THONG_BAO_RANG_BUOC = {
  CK_TonKho_khongAm: 'Tồn kho không được âm',
  CK_TheKho_lienHoan: 'Thẻ kho không liên hoàn: tồn sau phải bằng tồn trước ± số lượng giao dịch',
  CK_QC_lenhChiDauRa: 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất',
  CK_PDN_traLaiBatBuoc: 'Phiếu trả lại phải ghi lý do / mô tả lỗi và chọn phiếu xuất gốc',
};

const tenRangBuoc = (thongDiep = '') => thongDiep.match(/constraint ["']([^"']+)["']/i)?.[1];

// Lỗi bất kỳ → { status, message }. Tách riêng để kiểm thử được không cần HTTP.
export function anhXaLoi(err) {
  if (err instanceof LoiNghiepVu) return { status: err.status, message: err.message };

  // Lỗi đọc thân request của express.json()
  if (err.type === 'entity.parse.failed') return { status: 400, message: 'Dữ liệu gửi lên không phải JSON hợp lệ' };
  if (err.type === 'entity.too.large') return { status: 400, message: 'Dữ liệu gửi lên vượt quá 1 MB' };

  const goc = err.parent || err.original; // lỗi gốc từ SQL Server (tedious)
  switch (err.name) {
    case 'SequelizeUniqueConstraintError':
      return { status: 400, message: `Dữ liệu bị trùng (${tenRangBuoc(goc?.message) || 'ràng buộc duy nhất'})` };
    case 'SequelizeForeignKeyConstraintError':
      return { status: 400, message: `Dữ liệu đang được tham chiếu hoặc tham chiếu tới bản ghi không tồn tại (${tenRangBuoc(goc?.message) || 'khoá ngoại'})` };
    case 'SequelizeValidationError':
      return { status: 400, message: err.errors?.map((e) => e.message).join('; ') || 'Dữ liệu không hợp lệ' };
    case 'SequelizeConnectionError':
    case 'SequelizeConnectionRefusedError':
    case 'SequelizeAccessDeniedError':
    case 'SequelizeHostNotFoundError':
    case 'SequelizeConnectionTimedOutError':
      return { status: 503, message: 'Không kết nối được cơ sở dữ liệu, vui lòng thử lại sau' };
    case 'SequelizeDatabaseError': {
      if (goc?.number === 547) { // vi phạm CHECK (FK cũng mang số 547 nhưng Sequelize đã tách ở trên)
        const ten = tenRangBuoc(goc.message);
        return { status: 400, message: THONG_BAO_RANG_BUOC[ten] || `Dữ liệu vi phạm ràng buộc ${ten || 'của CSDL'}` };
      }
      // THROW 50001… trong thủ tục / hàm của đồ án mang sẵn câu tiếng Việt (vd sp_SinhMa)
      if (goc?.number >= 50000) return { status: 400, message: goc.message };
      break;
    }
    default:
      break;
  }

  // Lỗi HTTP có sẵn mã 4xx (vd CORS)
  const ma = err.status || err.statusCode;
  if (ma >= 400 && ma < 500) return { status: ma, message: err.message };

  return { status: 500, message: 'Lỗi máy chủ, vui lòng thử lại sau' };
}

export const notFound = (req, res) => {
  res.status(404).json({ message: `Không tìm thấy API: ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars -- Express nhận ra middleware lỗi nhờ đủ 4 tham số
export const errorHandler = (err, req, res, next) => {
  const { status, message } = anhXaLoi(err);
  if (status >= 500) logger.error(`${req.method} ${req.originalUrl} — ${err.message}`, { stack: err.stack });
  else logger.warn(`${status} ${req.method} ${req.originalUrl} — ${message}`);

  const than = { message };
  // Chi tiết kỹ thuật chỉ hiện khi KHÔNG phải production (SRS D10) — tránh lộ cấu trúc CSDL ra ngoài
  if (status >= 500 && process.env.NODE_ENV !== 'production') than.chiTiet = err.message;
  res.status(status).json(than);
};
