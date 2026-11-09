/* ============================================================
   Bước 1/2 chuyển dữ liệu thật: CHỈ ĐỌC MongoDB của xưởng → file JSON
   ------------------------------------------------------------
   Chạy:  node DATN/chuyen-du-lieu/xuat-mongo.mjs
   Ra:    DATN/chuyen-du-lieu/snapshot/mongo.json   (git bỏ qua — dữ liệu kinh doanh thật)

   Vì sao tách làm hai bước:
   - Bản đồ án KHÔNG có chuỗi kết nối MongoDB (cố ý không copy backend/.env của app thật).
     Script này chỉ mượn chuỗi kết nối + driver của app thật lúc chạy, không lưu lại ở đâu.
   - Chỉ gọi find() — không có lệnh ghi nào chạm tới dữ liệu của xưởng.
   - Bước 2 (tao-sql.mjs) đọc file JSON, chạy lại bao nhiêu lần cũng không cần mạng / Atlas.

   Phạm vi (SV chốt 04/11 + 09/11/2026): danh mục + BOM + tồn kho hiện tại — không lấy người dùng, chứng từ, thẻ kho.
   ============================================================ */
import { createRequire } from 'node:module';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_THAT = 'D:/2. MYDATA/QLSX/Xưởng GT/backend';
const THU_MUC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'snapshot');

// Tên collection = tên model Mongoose viết thường + "s"
const COLLECTION = {
  hangHoa: 'hanghoas',
  bom: 'dinhmucboms',
  toSanXuat: 'tosanxuats',
  kho: 'khos',
  doiTac: 'doitacs',
  cauHinh: 'cauhinhhethongs',
  tonKho: 'tonkhos',
};

// Đọc đúng 1 khoá MONGODB_URI từ .env của app thật — không in ra, không ghi lại
function docChuoiKetNoi() {
  const dong = fs.readFileSync(path.join(APP_THAT, '.env'), 'utf8').split(/\r?\n/)
    .find((d) => /^\s*MONGODB_URI\s*=/.test(d));
  if (!dong) throw new Error('Không thấy MONGODB_URI trong .env của app thật');
  return dong.split('=').slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
}

// Driver lấy từ node_modules của app thật → bản đồ án không phải cài thêm gói MongoDB
const { MongoClient } = createRequire(path.join(APP_THAT, 'package.json'))('mongodb');
dns.setServers(['8.8.8.8', '1.1.1.1']);   // giống server.js của app thật (DNS SRV của Atlas)

const client = new MongoClient(docChuoiKetNoi(), { readPreference: 'secondaryPreferred', serverSelectionTimeoutMS: 20000 });
try {
  await client.connect();
  const db = client.db();
  const coSan = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  const thieu = Object.values(COLLECTION).filter((c) => !coSan.has(c));
  if (thieu.length) throw new Error(`MongoDB không có collection: ${thieu.join(', ')}`);

  const duLieu = {};
  for (const [khoa, ten] of Object.entries(COLLECTION)) {
    duLieu[khoa] = await db.collection(ten).find({}).toArray();
    console.log(`${ten.padEnd(18)} ${String(duLieu[khoa].length).padStart(5)} bản ghi`);
  }

  fs.mkdirSync(THU_MUC, { recursive: true });
  const file = path.join(THU_MUC, 'mongo.json');
  // ObjectId → chuỗi hex, Date → ISO (cả hai tự có toJSON)
  fs.writeFileSync(file, JSON.stringify({ thoiDiem: new Date().toISOString(), csdl: db.databaseName, ...duLieu }, null, 1));
  console.log(`== Đã ghi ${path.relative(process.cwd(), file)} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
} finally {
  await client.close();
}
