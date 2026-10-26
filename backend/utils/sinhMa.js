// Mã chứng từ mới (KHSX-001, PDNX-0001…) từ SEQUENCE của SQL Server qua thủ tục dbo.sp_SinhMa (SRS D3).
// Luôn gọi BÊN TRONG transaction lưu chứng từ. Sequence không quay lại khi rollback → mã có thể nhảy cóc
// nhưng không bao giờ trùng (khác bản MongoDB "đếm + 1", xoá một phiếu rồi tạo mới là trùng mã).
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';

export async function sinhMa(loai, transaction) {
  const [dong] = await sequelize.query(
    'DECLARE @ma NVARCHAR(30); EXEC dbo.sp_SinhMa @loai = :loai, @ma = @ma OUTPUT; SELECT @ma AS ma;',
    { replacements: { loai }, type: QueryTypes.SELECT, transaction },
  );
  return dong.ma;
}
