/**
 * Bước 6 – Khâu 2 (khung "6 bước triển khai dự án phần mềm" của GVHD):
 * gộp hồ sơ Bước 1–5 thành MỘT file DATN/SRS.md và RÀ SOÁT TỰ ĐỘNG tính nhất quán
 * giữa các tài liệu với nhau, với CSDL (sql/schema.sql) và với code đang có (backend/routes).
 *
 *   node DATN/srs/build-srs.mjs
 *
 * Nguồn: srs/00-mo-dau.md (viết tay) + B1…B5 + sơ đồ diagrams/uf-*.mmd + sql/schema.sql.
 * KHÔNG sửa tay SRS.md — sửa file nguồn rồi chạy lại.
 * Thoát mã 1 nếu còn mục rà soát mức LỖI (dùng được như một bước kiểm tra trước khi code).
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRS_DIR = dirname(fileURLToPath(import.meta.url));
const DATN = join(SRS_DIR, '..');
const ROOT = join(DATN, '..');

const doc = (duongDan) => readFileSync(duongDan, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const docDATN = (f) => doc(join(DATN, f));

const PHAN = [
  { so: 1, file: 'B1-y-tuong-kha-thi.md' },
  { so: 2, file: 'B2-actor-behavior.md' },
  { so: 3, file: 'B3-user-stories.md' },
  { so: 4, file: 'B4-user-flow.md' },
  { so: 5, file: 'B5-module-ipo.md' },
];
const SO_DO_LUONG = ['uf-1a-dang-nhap', 'uf-1b-phien-lam-viec', 'uf-2-ke-hoach-san-xuat', 'uf-3-nghiem-thu-qc'];

/* ------------------------------------------------------------------
   1. ĐỌC NGUỒN
   ------------------------------------------------------------------ */
const moDau = doc(join(SRS_DIR, '00-mo-dau.md'));
const nguon = Object.fromEntries(PHAN.map((p) => [p.so, docDATN(p.file)]));
const b3 = nguon[3];
const b5 = nguon[5];
const m0 = docDATN('M0-phan-tich-thiet-ke.md');
const schema = docDATN('sql/schema.sql');
const testSchema = docDATN('sql/test_schema.sql');

/* ------------------------------------------------------------------
   2. PHÂN TÍCH
   ------------------------------------------------------------------ */

// 2.1 CSDL — đếm từ chính schema.sql, không tin con số ghi trong tài liệu
const csdl = {
  bang: [...schema.matchAll(/^CREATE TABLE dbo\.(\w+)\s*\(([\s\S]*?)^\);/gm)].map((m) => {
    const cot = [...m[2].matchAll(/^\s+([A-Za-z_]\w*)\s+([A-Z][A-Z0-9]*)/gm)]
      .map((c) => c[1])
      .filter((t) => !/^(CONSTRAINT|PRIMARY|FOREIGN|CHECK|UNIQUE|INDEX)$/i.test(t));
    const thamChieu = [...new Set([...m[2].matchAll(/REFERENCES\s+dbo\.(\w+)/g)].map((r) => r[1]))];
    return { ten: m[1], soCot: cot.length, thamChieu };
  }),
  soCheck: (schema.match(/\bCHECK\s*\(/gi) || []).length,
  soFK: (schema.match(/\bREFERENCES\s+dbo\./gi) || []).length,
  soTest: Math.max(0, ...[...testSchema.matchAll(/^-- (\d+)\./gm)].map((m) => Number(m[1]))),
};
const tenBang = new Set(csdl.bang.map((b) => b.ten));
const BANG_HE_THONG = new Set(['DanhMucMa']); // bảng phục vụ sinh mã, không thuộc module nghiệp vụ

// 2.2 Bước 3 — story & AC
const stories = new Map();
for (const khoi of b3.split(/^### /m).slice(1)) {
  const dau = khoi.match(/^(US-[A-Z]{2}-\d{2}) · (.+)/);
  if (!dau) continue;
  const meta = khoi.match(/^\*Use case: ([^\n]*?)· API: ([^\n]*)\*$/m);
  const ac = [...khoi.matchAll(/^\| (AC\d+) \| (Happy|Error)[^|]*\| (.+) \|$/gm)].map((m) => ({
    ma: m[1], loai: m[2], noiDung: m[3],
  }));
  stories.set(dau[1], {
    ten: dau[2].trim(),
    uc: meta ? meta[1].match(/UC\d{2}/g) || [] : [],
    api: meta ? meta[2].match(/\/api\/[\w\-/:]+/g) || [] : [],
    ac,
  });
}
const tongKhaiBao = b3.match(/\*\*Cộng[^|]*\|[^|]*\|[^|]*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\((\d+) happy · (\d+) error\)/);

// 2.3 Bước 5 — chức năng, ma trận truy vết, module ↔ bảng
const chucNang = new Map();
for (const khoi of b5.split(/^### /m).slice(1)) {
  const dau = khoi.match(/^(F\d\.\d) (.+)/);
  if (!dau) continue;
  const than = khoi.split(/^## /m)[0];
  const dongApi = than.split('\n')[1] || '';
  chucNang.set(dau[1], {
    ten: dau[2].trim(),
    than,
    api: [...dongApi.matchAll(/`([^`]*\/api\/[^`]*)`/g)].map((m) => m[1]),
    // API đánh dấu 🔧 ngay sau nó = API mới có chủ đích của bản đồ án (chưa có ở bản đang chạy)
    apiMoi: [...dongApi.matchAll(/`([^`]*\/api\/[^`]*)` 🔧/g)].map((m) => m[1]),
    story: (than.match(/Story: ([^\n]*)/)?.[1].match(/US-[A-Z]{2}-\d{2}/g)) || [],
  });
}
const khoiMaTran = b5.split(/^## 7\./m)[1]?.split(/^## /m)[0] || '';
const maTran = new Map();
for (const dong of khoiMaTran.split('\n').filter((d) => d.startsWith('|'))) {
  const o = dong.split('|').map((s) => s.trim());
  for (const [us, f] of [[o[1], o[2]], [o[4], o[5]]]) {
    if (/^US-/.test(us || '')) maTran.set(us, (f.match(/F\d\.\d/g) || []));
  }
}
const khoiModule = b5.split(/^### 1\.1/m)[1]?.split(/^### /m)[0] || '';
const bangTheoModule = new Map();
for (const dong of khoiModule.split('\n').filter((d) => d.startsWith('| **MOD'))) {
  const o = dong.split('|').map((s) => s.trim());
  const ds = [];
  for (const m of o[2].matchAll(/`(\w+)(\((_\w+)\))?`/g)) {
    ds.push(m[1]);
    if (m[3]) ds.push(m[1] + m[3]); // DinhMucBOM(_ChiTiet) → DinhMucBOM, DinhMucBOM_ChiTiet
  }
  bangTheoModule.set(o[1].replace(/\*/g, ''), ds);
}

// 2.4 Route thật trong code: bản gốc MongoDB (backend/_mongo — để biết API nào giữ nguyên, API nào mới)
//     và bản SQL Server mới (backend/app.js — để đo tiến độ hiện thực)
const chuanHoaDuongDan = (p) => p.replace(/\?.*$/, '').replace(/:\w+/g, ':p').replace(/\/+$/, '');
function docRoute(fileGoc, thuMucRoute) {
  const kq = new Set();
  if (!existsSync(fileGoc)) return kq;
  const goc = doc(fileGoc);
  const bienSangFile = Object.fromEntries(
    [...goc.matchAll(/^import (\w+) from '\.\/routes\/(\w+)\.js';/gm)].map((m) => [m[1], m[2]]),
  );
  for (const [, tienTo, bien] of goc.matchAll(/^app\.use\('(\/api\/[\w-]+)',\s*(\w+)\)/gm)) {
    const src = doc(join(thuMucRoute, bienSangFile[bien] + '.js'));
    const them = (pt, p) => kq.add(`${pt.toUpperCase()} ${chuanHoaDuongDan(tienTo + (p === '/' ? '' : p))}`);
    for (const m of src.matchAll(/router\.(get|post|put|patch|delete)\(\s*'([^']*)'/g)) them(m[1], m[2]);
    for (const m of src.matchAll(/router\.route\(\s*'([^']*)'\s*\)([\s\S]*?);/g)) {
      for (const pt of m[2].matchAll(/\.(get|post|put|patch|delete)\(/g)) them(pt[1], m[1]);
    }
  }
  return kq;
}
const routeCode = docRoute(join(ROOT, 'backend/_mongo/server.js'), join(ROOT, 'backend/_mongo/routes'));
const routeSQL = docRoute(join(ROOT, 'backend/app.js'), join(ROOT, 'backend/routes'));
const duongDanCode = new Set([...routeCode].map((r) => r.split(' ')[1]));

// "GET/POST /api/hanghoa" · "GET /api/phieunhapxuat(/:id)" · "/api/kho" → [{ pt: [..], p }]
function tachApi(chuoi) {
  const m = chuoi.match(/^((?:GET|POST|PUT|PATCH|DELETE)(?:\/(?:GET|POST|PUT|PATCH|DELETE))*)?\s*(\/api\/\S+)/);
  if (!m) return [];
  const pt = m[1] ? m[1].split('/') : [];
  const goc = m[2].replace(/\?.*$/, '');
  const bienThe = /\(([^)]*)\)$/.test(goc) ? [goc.replace(/\([^)]*\)$/, ''), goc.replace(/[()]/g, '')] : [goc];
  return bienThe.map((p) => ({ pt, p: chuanHoaDuongDan(p) }));
}
const apiSRS = [...chucNang.entries()].flatMap(([f, c]) =>
  c.api.flatMap((s) => tachApi(s).map((a) => ({ f, ...a, moi: c.apiMoi.includes(s) }))));
const duongDanSRS = new Set(apiSRS.map((a) => a.p));

/* ------------------------------------------------------------------
   3. RÀ SOÁT — mỗi mục: { ten, muc: 'ĐẠT' | 'CẢNH BÁO' | 'LỖI', chiTiet: [] }
   ------------------------------------------------------------------ */
const ketQua = [];
const kiem = (ten, mucKhiCo, chiTiet, ghiChuDat = '') =>
  ketQua.push({ ten, muc: chiTiet.length ? mucKhiCo : 'ĐẠT', chiTiet: chiTiet.length ? chiTiet : [ghiChuDat].filter(Boolean) });

// R1. Mỗi story ≥ 1 AC happy và ≥ 1 AC error (yêu cầu "100% đầy đủ AC" của GVHD)
{
  const loi = [];
  for (const [ma, s] of stories) {
    const h = s.ac.filter((a) => a.loai === 'Happy').length;
    const e = s.ac.filter((a) => a.loai === 'Error').length;
    if (!h || !e) loi.push(`${ma}: ${h} happy / ${e} error`);
  }
  kiem('R1. Mỗi story có cả AC happy lẫn AC error', 'LỖI', loi, `${stories.size}/${stories.size} story đủ cả hai loại`);
}

// R2. Con số tổng hợp khai báo ở Bước 3 khớp số đếm thật
{
  const dem = { story: stories.size, ac: 0, happy: 0, error: 0 };
  for (const s of stories.values()) for (const a of s.ac) { dem.ac++; dem[a.loai.toLowerCase()]++; }
  const loi = [];
  if (!tongKhaiBao) loi.push('Không đọc được dòng "Cộng" ở bảng Tổng hợp của Bước 3');
  else {
    const [, st, ac, h, e] = tongKhaiBao.map(Number);
    if (st !== dem.story) loi.push(`Khai báo ${st} story, đếm được ${dem.story}`);
    if (ac !== dem.ac) loi.push(`Khai báo ${ac} AC, đếm được ${dem.ac}`);
    if (h !== dem.happy || e !== dem.error) loi.push(`Khai báo ${h} happy · ${e} error, đếm được ${dem.happy} · ${dem.error}`);
  }
  kiem('R2. Số story / AC khai báo khớp số đếm', 'LỖI', loi, `${dem.story} story · ${dem.ac} AC (${dem.happy} happy · ${dem.error} error)`);
}

// R3. Truy vết hai chiều Story ↔ ma trận ở Bước 5
{
  const loi = [];
  for (const ma of stories.keys()) if (!maTran.has(ma)) loi.push(`${ma} chưa có trong ma trận truy vết (B5 mục 7)`);
  for (const ma of maTran.keys()) if (!stories.has(ma)) loi.push(`${ma} có trong ma trận nhưng không có ở Bước 3`);
  kiem('R3. Mọi story đều có chức năng hiện thực (ma trận truy vết)', 'LỖI', loi, `${maTran.size}/${stories.size} story được truy vết`);
}

// R4. Chức năng nêu trong ma trận phải được đặc tả; chức năng đặc tả phải được dùng
{
  const loi = [];
  const dungTrongMaTran = new Set([...maTran.values()].flat());
  for (const f of dungTrongMaTran) if (!chucNang.has(f)) loi.push(`${f} có trong ma trận nhưng chưa đặc tả I-P-O`);
  for (const [f, c] of chucNang) {
    const duocGoi = [...chucNang.values()].some((k) => k !== c && new RegExp(`\\b${f.replace('.', '\\.')}\\b`).test(k.than));
    if (!dungTrongMaTran.has(f) && !duocGoi) loi.push(`${f} ${c.ten} không thuộc story nào và không được chức năng khác gọi`);
  }
  kiem('R4. Chức năng (F) đặc tả đủ và không thừa', 'LỖI', loi, `${chucNang.size} chức năng, tất cả đều được dùng`);
}

// R5. Dòng "Story:" trong từng chức năng khớp ma trận
{
  const loi = [];
  for (const [f, c] of chucNang) {
    for (const us of c.story) {
      if (!stories.has(us)) loi.push(`${f} ghi ${us} — story không tồn tại`);
      else if (!(maTran.get(us) || []).includes(f)) loi.push(`${f} ghi phục vụ ${us} nhưng ma trận dòng ${us} không có ${f}`);
    }
  }
  kiem('R5. Ghi chú "Story:" trong chức năng khớp ma trận', 'CẢNH BÁO', loi);
}

// R6. Use case ở Bước 3 có trong danh sách UC của M0
{
  const ucM0 = new Set(m0.match(/^\| (UC\d{2}) \|/gm)?.map((s) => s.slice(2, 6)) || []);
  const loi = [];
  for (const [ma, s] of stories) for (const uc of s.uc) if (!ucM0.has(uc)) loi.push(`${ma}: ${uc} không có trong M0 mục 4.2`);
  kiem('R6. Use case dẫn chiếu tồn tại', 'LỖI', loi, `${ucM0.size} use case trong M0`);
}

// R7. Bảng CSDL ở Bước 5 ↔ schema.sql
{
  const loi = [];
  const daGan = new Set([...bangTheoModule.values()].flat());
  for (const b of daGan) if (!tenBang.has(b)) loi.push(`Bước 5 nhắc bảng ${b} nhưng schema.sql không có`);
  for (const b of tenBang) if (!daGan.has(b) && !BANG_HE_THONG.has(b)) loi.push(`Bảng ${b} chưa thuộc module nào`);
  kiem('R7. Bảng CSDL của các module khớp schema.sql', 'LỖI', loi,
    `${tenBang.size} bảng (${tenBang.size - BANG_HE_THONG.size} nghiệp vụ + ${[...BANG_HE_THONG].join(', ')})`);
}

// R8. API ở Bước 3 được đặc tả ở Bước 5
{
  const loi = [];
  for (const [ma, s] of stories) {
    for (const p of s.api.map(chuanHoaDuongDan)) if (!duongDanSRS.has(p)) loi.push(`${ma}: ${p} không có chức năng nào ở Bước 5`);
  }
  kiem('R8. API nêu trong story có đặc tả I-P-O', 'LỖI', loi);
}

// R9. API của SRS ↔ route thật (bản đồ án giữ đường dẫn API để tái dùng giao diện)
{
  const thieu = [];
  const moiCoChuDich = [];
  for (const a of apiSRS) {
    const coRoute = a.pt.length ? a.pt.every((pt) => routeCode.has(`${pt} ${a.p}`)) : duongDanCode.has(a.p);
    const ten = `${a.f}: ${(a.pt.join('/') + ' ' + a.p).trim()}`;
    if (!coRoute) (a.moi ? moiCoChuDich : thieu).push(ten);
  }
  kiem('R9. API trong SRS có route ở bản đang chạy, hoặc được đánh dấu 🔧 là API mới', 'CẢNH BÁO',
    thieu.map((t) => `${t} — không có ở bản đang chạy, cũng chưa đánh dấu 🔧`),
    `${new Set(apiSRS.map((a) => (a.pt.join('/') + ' ' + a.p).trim())).size} API giữ nguyên đường dẫn`
    + (moiCoChuDich.length ? `; API mới: ${moiCoChuDich.join(', ')}` : ''));

  // Route có ở code nhưng không thuộc chức năng nào: chấp nhận nếu Phần 0 đã ghi quyết định cho nó (ngoài phạm vi / làm sau)
  const daQuyetDinh = new Set([...moDau.matchAll(/`((?:GET|POST|PUT|PATCH|DELETE) \/api\/[^`\s]+)`/g)]
    .map((m) => { const [pt, p] = m[1].split(' '); return `${pt} ${chuanHoaDuongDan(p)}`; }));
  const ngoaiSRS = [...routeCode].filter((r) => !duongDanSRS.has(r.split(' ')[1])).sort();
  const chuaXet = ngoaiSRS.filter((r) => !daQuyetDinh.has(r));
  kiem('R10. Route ở bản đang chạy mà SRS không đặc tả đều đã có quyết định', 'CẢNH BÁO',
    chuaXet.map((r) => `\`${r}\` — chưa có quyết định ở Phần 0`),
    `${ngoaiSRS.length} route ngoài phạm vi, đã ghi quyết định ở Phần 0 mục 0.4`);
}

// R14 (theo dõi tiến độ — không bao giờ là lỗi): API của SRS đã có route trên bản SQL Server mới
{
  const tatCa = [...new Map(apiSRS.flatMap((a) => (a.pt.length ? a.pt : ['*']).map((pt) => [`${pt} ${a.p}`, a.f]))).entries()];
  const daCo = tatCa.filter(([k]) => (k.startsWith('* ')
    ? [...routeSQL].some((r) => r.split(' ')[1] === k.slice(2)) : routeSQL.has(k)));
  const theoModule = {};
  for (const [, f] of tatCa) theoModule[f[1]] = (theoModule[f[1]] || 0) + 1;
  const daCoModule = {};
  for (const [, f] of daCo) daCoModule[f[1]] = (daCoModule[f[1]] || 0) + 1;
  ketQua.push({
    ten: 'R14. Tiến độ: API đã hiện thực trên bản SQL Server (`backend/app.js`)',
    muc: 'ĐẠT',
    chiTiet: [`${daCo.length}/${tatCa.length} API — ` + Object.keys(theoModule).sort()
      .map((m) => `MOD-${m}: ${daCoModule[m] || 0}/${theoModule[m]}`).join(' · ')],
  });
}

// R11. Thông báo lỗi nguyên văn trong AC phải xuất hiện ở đầu ra (Output) của Bước 5
{
  // Đưa ví dụ cụ thể và chỗ giữ chỗ về cùng một dạng: "[VT-001] Vải simili:" ≈ "[ma] ten:", 477 ≈ N, PDNX-0012 ≈ …
  const chuan = (s) => s
    .replace(/\[[^\]]*\][^:"]*:/g, '#:')
    .replace(/\b[A-Z]{2,5}-\d+\b/g, '#')
    .replace(/[\d.,]+/g, '#')
    .replace(/(^|[^\p{L}])[A-Za-z](?=[^\p{L}]|$)/gu, '$1#')
    .replace(/…|\.\.\./g, '#')
    .replace(/\s+/g, ' ')
    .toLowerCase();
  const b5Chuan = chuan(b5);
  // Thông báo mẫu ở Bước 5 → biểu thức chính quy: chỗ giữ chỗ (…, X, Y, N, [ma], ten, { cách ly}) khớp chuỗi bất kỳ
  const mau = [...b5.matchAll(/\*"([^"]+)"\*/g)].map(([, t]) => new RegExp('^' + t
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\[ma\\\]|\bten\b|…|\\\{[^}]*\\\}|(?<![\p{L}])[XYNn](?![\p{L}])/gu, '.+?') + '$', 'u'));
  const loi = [];
  for (const [ma, s] of stories) {
    for (const a of s.ac) {
      for (const [, tb] of a.noiDung.matchAll(/\*"([^"]{15,})"\*/g)) {
        if (mau.some((r) => r.test(tb))) continue;
        const manh = chuan(tb).split('#').map((x) => x.replace(/^[\s:,()—-]+|[\s:,()—.-]+$/g, '')).filter((x) => x.length >= 6);
        if (manh.some((x) => !b5Chuan.includes(x))) loi.push(`${ma} ${a.ma}: "${tb}"`);
      }
    }
  }
  kiem('R11. Thông báo lỗi trong AC có ở đầu ra của chức năng', 'CẢNH BÁO', loi);
}

// R12. Con số về CSDL ghi trong tài liệu khớp số đếm thật
{
  const loi = [];
  const tatCa = [['00-mo-dau.md', moDau], ...PHAN.map((p) => [p.file, nguon[p.so]])];
  for (const [file, noiDung] of tatCa) {
    noiDung.split('\n').forEach((dong, i) => {
      const viTri = `${file}:${i + 1}`;
      for (const m of dong.matchAll(/(\d+) bảng( nghiệp vụ)?/g)) {
        const n = Number(m[1]);
        const dung = m[2] ? n === tenBang.size - BANG_HE_THONG.size : n === tenBang.size;
        if (n > 5 && !dung) loi.push(`${viTri} ghi "${m[0]}" — thực tế ${tenBang.size} (${tenBang.size - BANG_HE_THONG.size} nghiệp vụ)`);
      }
      for (const m of dong.matchAll(/(\d+) (?:ràng buộc )?CHECK/g)) if (Number(m[1]) !== csdl.soCheck) loi.push(`${viTri} ghi "${m[0]}" — thực tế ${csdl.soCheck}`);
      for (const m of dong.matchAll(/(\d+) FK\b|(\d+) khoá ngoại/g)) if (Number(m[1] || m[2]) !== csdl.soFK) loi.push(`${viTri} ghi "${m[0]}" — thực tế ${csdl.soFK}`);
      for (const m of dong.matchAll(/(\d+)\/(\d+)\*{0,2} (?:ca )?(?:kiểm thử )?(?:ràng buộc )?đạt/g)) {
        if (Number(m[2]) !== csdl.soTest) loi.push(`${viTri} ghi "${m[0]}" — test_schema.sql có ${csdl.soTest} ca`);
      }
    });
  }
  kiem('R12. Số liệu CSDL trong tài liệu khớp schema.sql / test_schema.sql', 'CẢNH BÁO', loi,
    `${tenBang.size} bảng · ${csdl.soFK} FK · ${csdl.soCheck} CHECK · ${csdl.soTest} ca kiểm thử`);
}

// R13. Đường dẫn file được nhắc tới có tồn tại
{
  const THU_MUC = ['', 'backend', 'backend/controllers', 'backend/routes', 'backend/utils', 'backend/middleware',
    'backend/validators', 'backend/models', 'backend/seeder', 'frontend/src', 'frontend/src/pages', 'frontend/src/components',
    'frontend/src/context', 'frontend/src/services', 'DATN', 'DATN/diagrams', 'DATN/sql', 'DATN/srs',
    // tên file của bản gốc (đang nằm trong _mongo, sẽ được viết lại đúng chỗ khi chuyển module đó)
    'backend/_mongo', 'backend/_mongo/controllers', 'backend/_mongo/routes', 'backend/_mongo/utils',
    'backend/_mongo/middleware', 'backend/_mongo/models', 'backend/_mongo/validators', 'backend/_mongo/seeder'];
  const coFile = (p) => THU_MUC.some((t) => existsSync(join(ROOT, t, p)));
  // File chưa có nhưng đã khai báo là SẼ TẠO trong cấu trúc thư mục ở Phần 0 (dòng có chữ "sẽ tạo") thì không tính
  const seTao = new Set(moDau.split('\n').filter((d) => /sẽ tạo/.test(d))
    .flatMap((d) => [...d.matchAll(/`([\w./-]+)`/g)].map((m) => m[1].replace(/^backend\//, ''))));
  const SINH_RA = new Set(['SRS.md']);
  const thieu = new Set();
  for (const [file, noiDung] of [['00-mo-dau.md', moDau], ...PHAN.map((p) => [p.file, nguon[p.so]])]) {
    for (const [, p] of noiDung.matchAll(/`([\w./-]+\.(?:md|sql|mmd|png|js|mjs|jsx|json))`/g)) {
      if (p.includes('*') || SINH_RA.has(p) || seTao.has(p) || coFile(p)) continue;
      thieu.add(`${file}: \`${p}\``);
    }
  }
  kiem('R13. File được dẫn chiếu tồn tại hoặc đã khai báo "sẽ tạo"', 'CẢNH BÁO', [...thieu]);
}

/* ------------------------------------------------------------------
   4. GHÉP SRS.md
   ------------------------------------------------------------------ */

// Hạ một cấp tiêu đề (# → ##) — bỏ qua các dòng trong khối mã ```
function haCapTieuDe(md) {
  let trongKhoiMa = false;
  return md.split('\n').map((d) => {
    if (/^```/.test(d)) trongKhoiMa = !trongKhoiMa;
    return !trongKhoiMa && /^#{1,5} /.test(d) ? '#' + d : d;
  }).join('\n');
}

const phanThan = PHAN.map((p) => {
  let md = nguon[p.so].trim();
  if (p.so === 4) {
    md += '\n\n## Mã nguồn sơ đồ luồng (Mermaid — đọc trực tiếp được, không cần ảnh)\n';
    for (const ten of SO_DO_LUONG) {
      const mmd = docDATN(`diagrams/${ten}.mmd`).trim();
      const tieuDe = mmd.match(/^title:\s*"?(.+?)"?$/m)?.[1] || ten;
      md += `\n### ${tieuDe}\n\n\`\`\`mermaid\n${mmd}\n\`\`\`\n`;
    }
  }
  return haCapTieuDe(md);
});

const BIEU = { 'ĐẠT': '✅', 'CẢNH BÁO': '⚠️', 'LỖI': '❌' };
const phuLucA = [
  '## Phụ lục A — Kết quả rà soát tự động',
  '',
  `> Sinh bởi \`srs/build-srs.mjs\` khi ghép tài liệu. ❌ LỖI = phải sửa trước khi code · ⚠️ CẢNH BÁO = đã xem xét, cách xử lý ở **Phần 0 mục 0.4**.`,
  '',
  '| Mục kiểm tra | Kết quả | Chi tiết |',
  '|---|:-:|---|',
  ...ketQua.map((k) => `| ${k.ten} | ${BIEU[k.muc]} ${k.muc} | ${k.chiTiet.length > 1 ? k.chiTiet.length + ' mục (xem dưới)' : (k.chiTiet[0] || '').replace(/\|/g, '\\|')} |`),
  '',
  ...ketQua.filter((k) => k.chiTiet.length > 1).flatMap((k) => [
    `**${k.ten}**`, '', ...k.chiTiet.map((c) => `- ${c}`), '',
  ]),
].join('\n');

const phuLucB = [
  '## Phụ lục B — Khung CSDL (đọc từ `sql/schema.sql`)',
  '',
  `> ${tenBang.size} bảng · ${csdl.soFK} khoá ngoại · ${csdl.soCheck} ràng buộc CHECK. Kiểu dữ liệu, ràng buộc và chú thích từng cột:`
  + ' `sql/schema.sql` (nguồn duy nhất) và `M0-tu-dien-du-lieu.md`.',
  '',
  '| Bảng | Số cột | Tham chiếu tới (FK) |',
  '|---|:-:|---|',
  ...csdl.bang.map((b) => `| \`${b.ten}\` | ${b.soCot} | ${b.thamChieu.join(', ') || '—'} |`),
].join('\n');

let srs = [moDau.trim(), ...phanThan, phuLucA, phuLucB].join('\n\n---\n\n') + '\n';

// Mục lục: các tiêu đề cấp 2
const mucLuc = srs.split('\n')
  .filter((d) => /^## /.test(d) && !/Mục lục/.test(d))
  .map((d) => `- ${d.slice(3)}`)
  .join('\n');
srs = srs.replace('<!-- MUC-LUC -->', mucLuc);

writeFileSync(join(DATN, 'SRS.md'), srs, 'utf8');

/* ------------------------------------------------------------------
   5. BÁO CÁO RA MÀN HÌNH
   ------------------------------------------------------------------ */
console.log(`Đã ghi DATN/SRS.md — ${(Buffer.byteLength(srs) / 1024).toFixed(0)} KB, ${srs.split('\n').length} dòng\n`);
for (const k of ketQua) {
  console.log(`${BIEU[k.muc]} ${k.ten}`);
  for (const c of k.chiTiet.slice(0, 12)) console.log(`     ${c}`);
  if (k.chiTiet.length > 12) console.log(`     … và ${k.chiTiet.length - 12} mục nữa (xem Phụ lục A)`);
}
const soLoi = ketQua.filter((k) => k.muc === 'LỖI').length;
console.log(`\n${soLoi ? `❌ ${soLoi} mục LỖI` : '✅ Không có lỗi nhất quán'} · ${ketQua.filter((k) => k.muc === 'CẢNH BÁO').length} mục cảnh báo`);
process.exitCode = soLoi ? 1 : 0;
