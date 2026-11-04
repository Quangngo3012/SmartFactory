// Sinh bảng ca kiểm thử cho báo cáo (M8) từ KẾT QUẢ CHẠY THẬT — không gõ tay.
//
//   node DATN/kiem-thu/bang-ca-kiem-thu.mjs          → chỉ sinh lại bảng từ 2 file JSON đã có
//   node DATN/kiem-thu/bang-ca-kiem-thu.mjs --chay   → tạo lại CSDL test, chạy toàn bộ kiểm thử, rồi sinh bảng
//   (trong backend: npm run test:baocao = lệnh thứ hai)
//
// Nguồn:
//   B3-user-stories.md          — danh sách AC (Given – When – Then)
//   kiem-thu/ket-qua-api.json   — từng ca node:test (reporter backend/tests/helpers/baoCaoJson.js)
//   kiem-thu/ket-qua-csdl.json  — từng ca test_schema.sql (chay-sql.ps1 -XuatJson)
// Ghép AC ↔ ca kiểm thử bằng mã trong tên ca: "US-TT-01 AC3 · ..." (ở tên it hoặc tên describe).
// Đích: DATN/M8-bang-ca-kiem-thu.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const THU_MUC = path.dirname(fileURLToPath(import.meta.url));
const DATN = path.resolve(THU_MUC, '..');
const BACKEND = path.resolve(DATN, '..', 'backend');
const FILE_API = path.join(THU_MUC, 'ket-qua-api.json');
const FILE_CSDL = path.join(THU_MUC, 'ket-qua-csdl.json');
const FILE_RA = path.join(DATN, 'M8-bang-ca-kiem-thu.md');

// ---------------------------------------------------------------- 1. Chạy kiểm thử (--chay)
let maThoat = 0;
if (process.argv.includes('--chay')) {
  const chay = (lenh, thamSo, tuyChon = {}) =>
    spawnSync(lenh, thamSo, { cwd: BACKEND, stdio: 'inherit', ...tuyChon }).status ?? 1;

  if (chay('npm run db:test', [], { shell: true }) !== 0) {
    console.error('!! Không tạo được CSDL kiểm thử — dừng.');
    process.exit(1);
  }
  const maApi = chay(process.execPath, [
    '--test', '--test-concurrency=1', '--import', './tests/helpers/moiTruongTest.js',
    '--test-reporter=spec', '--test-reporter-destination=stdout',
    '--test-reporter=./tests/helpers/baoCaoJson.js', `--test-reporter-destination=${FILE_API}`,
    'tests/**/*.test.js',
  ]);
  const maCsdl = chay('powershell', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(DATN, 'sql', 'chay-sql.ps1'),
    '-CSDL', 'QLSX_XuongGT_Test', '-XuatJson', FILE_CSDL, 'test_schema.sql',
  ]);
  maThoat = maApi || maCsdl;
}

// ---------------------------------------------------------------- 2. Đọc nguồn
const docJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const api = docJson(FILE_API);
const csdl = docJson(FILE_CSDL);

// Có ca hỏng → CẤT RIÊNG bản kết quả lần này (lần chạy sau ghi đè ket-qua-api.json) + in rõ chi tiết ra màn hình
const caHong = api.ketQua.filter((c) => !c.dat && !c.boQua);
if (caHong.length) {
  const thuMucHong = path.join(THU_MUC, 'lan-hong');
  fs.mkdirSync(thuMucHong, { recursive: true });
  const tep = path.join(thuMucHong, `ket-qua-api-${api.thoiDiem.replace(/[:.]/g, '-')}.json`);
  fs.copyFileSync(FILE_API, tep);
  console.error(`\n!! ${caHong.length} ca hỏng — đã cất bản kết quả lần này: ${path.relative(DATN, tep)}`);
  for (const c of caHong.slice(0, 10)) {
    console.error(`   ✖ ${c.file} › ${c.duongDan.join(' › ')}\n     ${c.loi}`);
    const ct = c.chiTiet;
    if (ct) {
      console.error(`     loại: ${ct.loai} · mã thoát: ${ct.maThoat} · tín hiệu: ${ct.tinHieu}`);
      for (const d of ct.stderrCuoi.slice(-8)) console.error(`     | ${d}`);
    }
  }
}

// B3: nhóm tác nhân → story → AC
const nhom = [];
let nhomHienTai = null;
let story = null;
for (const dong of fs.readFileSync(path.join(DATN, 'B3-user-stories.md'), 'utf8').split(/\r?\n/)) {
  if (/^## Khác biệt/.test(dong)) break;   // hết phần story
  let m;
  if ((m = dong.match(/^## (Nhóm dùng chung.*|Tác nhân: .*)$/))) {
    nhomHienTai = { ten: m[1].replace(/`/g, '').replace(/^Tác nhân: /, ''), stories: [] };
    nhom.push(nhomHienTai);
  } else if ((m = dong.match(/^### (US-[A-Z]{2}-\d{2}) · (.+)$/)) && nhomHienTai) {
    story = { ma: m[1], ten: m[2], acs: [] };
    nhomHienTai.stories.push(story);
  } else if ((m = dong.match(/^\|\s*(AC\d+)\s*\|\s*(Happy|Error)( 🔧)?\s*\|\s*(.+?)\s*\|\s*$/)) && story) {
    // 🔧 = AC bản đang chạy của xưởng không đạt, đồ án sửa
    const [vao, mongDoi] = m[4].split(/\s*\*\*Then\*\*\s*/);
    story.acs.push({ ma: `${story.ma} ${m[1]}`, so: m[1], loai: m[2], sua: Boolean(m[3]), vao: vao.replace(/;\s*$/, ''), mongDoi: mongDoi ?? '' });
  }
}

// Mã AC trong tên ca: "US-QD-03 AC5 🔧 ·", có thể "AC1–AC3" hoặc "AC1, AC2"
function maACCuaCa(duongDan) {
  for (let i = duongDan.length - 1; i >= 0; i--) {
    const m = duongDan[i].match(/(US-[A-Z]{2}-\d{2})\s+(AC\d+(?:\s*(?:[–-]|,|và)\s*(?:AC)?\d+)*)/);
    if (!m) continue;
    const so = [];
    for (const doan of m[2].split(/\s*(?:,|và)\s*/)) {
      const [a, b] = doan.split(/\s*[–-]\s*/).map((x) => Number(x.replace('AC', '')));
      for (let k = a; k <= (b ?? a); k++) so.push(`${m[1]} AC${k}`);
    }
    return so;
  }
  return [];
}

const caTheoAC = new Map();
const caBoSung = [];
for (const ca of api.ketQua) {
  const ma = maACCuaCa(ca.duongDan);
  if (!ma.length) { caBoSung.push(ca); continue; }
  for (const m of ma) {
    if (!caTheoAC.has(m)) caTheoAC.set(m, []);
    caTheoAC.get(m).push(ca);
  }
}

// ---------------------------------------------------------------- 3. Sinh markdown
const o = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const tenCa = (ca) => ca.duongDan[ca.duongDan.length - 1];
const ketQuaCa = (ca) => (ca.boQua ? '⏭️ Bỏ qua' : ca.dat ? '✅ Đạt' : '❌ Hỏng');
const ketQuaNhieu = (dsCa) =>
  !dsCa?.length ? '⚠️ Chưa có ca' : dsCa.every((c) => c.dat) ? '✅ Đạt' : '❌ Hỏng';

const tatCaAC = nhom.flatMap((n) => n.stories.flatMap((s) => s.acs));
const acDat = tatCaAC.filter((ac) => caTheoAC.get(ac.ma)?.every((c) => c.dat)).length;
const acCoCa = tatCaAC.filter((ac) => caTheoAC.has(ac.ma)).length;
const apiDat = api.ketQua.filter((c) => c.dat).length;
const bangCsdl = csdl.bang.find((b) => b.cot.includes('ketQua') && b.cot.includes('ca'));
const caCsdl = bangCsdl?.dong ?? [];
const csdlDat = caCsdl.filter((d) => d.ketQua === 'ĐẠT').length;
const tongMs = api.ketQua.reduce((t, c) => t + c.thoiGianMs, 0);
const caLaMoCoi = [...caTheoAC.keys()].filter((m) => !tatCaAC.some((ac) => ac.ma === m));

// Mô tả từng ca CSDL lấy từ chú thích "-- N. ..." trong test_schema.sql
const moTaCsdl = new Map();
for (const dong of fs.readFileSync(path.join(DATN, 'sql', 'test_schema.sql'), 'utf8').split(/\r?\n/)) {
  const m = dong.match(/^--\s*(\d+)\.\s*(.+)$/);
  if (m) moTaCsdl.set(Number(m[1]), m[2]);
}
const rangBuocTrongLoi = (s) =>
  (s?.match(/(?:constraint|index) ["']([^"']+)["']/i) ?? s?.match(/object ["']([^"']+)["']/i))?.[1] ?? (s ? s.slice(0, 70) : '—');

const r = [];
r.push('# M8 — Bảng ca kiểm thử (sinh tự động)');
r.push('');
r.push(`> Sinh bởi \`DATN/kiem-thu/bang-ca-kiem-thu.mjs\` từ kết quả chạy lúc **${api.thoiDiem.slice(0, 19).replace('T', ' ')} (UTC)**,`);
r.push(`> Node ${api.node}, CSDL \`QLSX_XuongGT_Test\` tạo mới từ \`schema.sql\` + dữ liệu mẫu. **Không sửa tay** — chạy lại:`);
r.push('> `cd backend && npm run test:baocao`.');
r.push('');
r.push('## 1. Tổng hợp');
r.push('');
r.push('| Nhóm kiểm thử | Nguồn | Số ca | Đạt | Không đạt |');
r.push('|---|---|---:|---:|---:|');
r.push(`| Kiểm thử chấp nhận (AC của B3) | \`backend/tests/*.test.js\` | ${tatCaAC.length} AC | ${acDat} | ${tatCaAC.length - acDat} |`);
r.push(`| Toàn bộ ca API + đơn vị (gồm cả ca bổ sung) | \`backend/tests/*.test.js\` | ${api.ketQua.length} | ${apiDat} | ${api.ketQua.length - apiDat} |`);
r.push(`| Ràng buộc CSDL + thuật toán bóc tách | \`DATN/sql/test_schema.sql\` | ${caCsdl.length} | ${csdlDat} | ${caCsdl.length - csdlDat} |`);
r.push('');
r.push(`- **K1** (mỗi AC có ít nhất một ca kiểm thử tự động và đạt): **${acDat}/${tatCaAC.length}** AC — ${acCoCa} AC có ca, ${tatCaAC.length - acCoCa} AC chưa có ca.`);
r.push(`- **K5** (CSDL tự chặn dữ liệu sai nghiệp vụ): **${csdlDat}/${caCsdl.length}** ca.`);
r.push(`- Tổng thời gian chạy các ca API: ${(tongMs / 1000).toFixed(1)} giây (chạy tuần tự, một CSDL thật).`);
if (caLaMoCoi.length) r.push(`- ⚠️ Ca ghi mã AC không có trong B3: ${caLaMoCoi.join(', ')}`);
r.push('');
r.push('### 1.1. Theo tác nhân');
r.push('');
r.push('| Tác nhân | Story | AC | Happy | Error | AC có ca | AC đạt |');
r.push('|---|---:|---:|---:|---:|---:|---:|');
for (const n of nhom) {
  const acs = n.stories.flatMap((s) => s.acs);
  r.push(`| ${o(n.ten)} | ${n.stories.length} | ${acs.length} | ${acs.filter((a) => a.loai === 'Happy').length} | ${acs.filter((a) => a.loai === 'Error').length} | ${acs.filter((a) => caTheoAC.has(a.ma)).length} | ${acs.filter((a) => caTheoAC.get(a.ma)?.every((c) => c.dat)).length} |`);
}
r.push(`| **Cộng** | **${nhom.reduce((t, n) => t + n.stories.length, 0)}** | **${tatCaAC.length}** | **${tatCaAC.filter((a) => a.loai === 'Happy').length}** | **${tatCaAC.filter((a) => a.loai === 'Error').length}** | **${acCoCa}** | **${acDat}** |`);
r.push('');
r.push('### 1.2. Theo file kiểm thử');
r.push('');
r.push('| File | Số ca | Đạt | Thời gian (giây) |');
r.push('|---|---:|---:|---:|');
const theoFile = new Map();
for (const ca of api.ketQua) {
  const f = theoFile.get(ca.file) ?? { so: 0, dat: 0, ms: 0 };
  f.so++; f.dat += ca.dat ? 1 : 0; f.ms += ca.thoiGianMs;
  theoFile.set(ca.file, f);
}
for (const [f, v] of theoFile) r.push(`| \`${f}\` | ${v.so} | ${v.dat} | ${(v.ms / 1000).toFixed(1)} |`);
r.push('');

r.push('## 2. Ca kiểm thử chấp nhận — theo user story (B3)');
r.push('');
r.push('Cột *Dữ liệu vào* = Given + When, *Kết quả mong đợi* = Then của AC; *Thực tế* = kết quả chạy ca kiểm thử mang đúng mã AC.');
r.push('');
for (const n of nhom) {
  r.push(`### ${n.ten}`);
  r.push('');
  for (const s of n.stories) {
    r.push(`#### ${s.ma} · ${s.ten}`);
    r.push('');
    r.push('| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |');
    r.push('|---|---|---|---|---|---|');
    for (const ac of s.acs) {
      const ds = caTheoAC.get(ac.ma) ?? [];
      const moTaCa = ds.map((c) => `\`${c.file}\` · ${o(tenCa(c))}`).join('<br>') || '—';
      r.push(`| ${ac.so} | ${ac.loai}${ac.sua ? " 🔧" : ""} | ${o(ac.vao)} | ${o(ac.mongDoi)} | ${moTaCa} | ${ketQuaNhieu(ds)} |`);
    }
    r.push('');
  }
}

r.push('## 3. Ca bổ sung (ngoài AC)');
r.push('');
r.push('Các ca kiểm chức năng chi tiết (F*x.y* của B5), phân quyền gọi thẳng API (K7), toàn vẹn kho (K4), nền tảng (M1)…');
r.push('không gắn với một AC cụ thể. Nhóm theo khối `describe`.');
r.push('');
let khoiTruoc = null;
let stt = 0;
for (const ca of caBoSung) {
  const khoi = `${ca.file} › ${ca.duongDan.slice(0, -1).join(' › ') || '(cấp file)'}`;
  if (khoi !== khoiTruoc) {
    if (khoiTruoc) r.push('');
    r.push(`**\`${ca.file}\`** › ${o(ca.duongDan.slice(0, -1).join(' › ') || '(cấp file)')}`);
    r.push('');
    r.push('| # | Ca kiểm thử | Thực tế |');
    r.push('|---:|---|---|');
    khoiTruoc = khoi;
  }
  r.push(`| ${++stt} | ${o(tenCa(ca))} | ${ketQuaCa(ca)}${ca.loi ? ` — ${o(ca.loi)}` : ''} |`);
}
r.push('');

r.push('## 4. Kiểm thử ràng buộc CSDL (`test_schema.sql`)');
r.push('');
r.push('Mỗi ca chạy một câu lệnh SQL trực tiếp (bỏ qua backend). *Phải chặn* = đạt khi CSDL báo lỗi;');
r.push('*phải cho* = đạt khi KHÔNG lỗi. Toàn bộ chạy trong một transaction và ROLLBACK ở cuối.');
r.push('');
r.push('| # | Ca kiểm thử | Mong đợi | Ràng buộc / lỗi CSDL trả về | Thực tế |');
r.push('|---:|---|---|---|---|');
for (const d of caCsdl) {
  const moTa = moTaCsdl.get(d.stt) ?? d.ca;
  r.push(`| ${d.stt} | ${o(moTa)} | ${d.mongDoi === 'PHẢI_CHẶN' ? 'Phải chặn' : 'Phải cho'} | ${o(d.mongDoi === 'PHẢI_CHẶN' ? rangBuocTrongLoi(d.chiTiet) : d.chiTiet || '—')} | ${d.ketQua === 'ĐẠT' ? '✅ Đạt' : '❌ Hỏng'} |`);
}
r.push('');

fs.writeFileSync(FILE_RA, r.join('\n'));
console.log(`== ${path.relative(DATN, FILE_RA)}: AC ${acDat}/${tatCaAC.length} · ca API ${apiDat}/${api.ketQua.length} · CSDL ${csdlDat}/${caCsdl.length}`);
const khongDat = tatCaAC.length - acDat + (api.ketQua.length - apiDat) + (caCsdl.length - csdlDat);
process.exit(maThoat || (khongDat ? 1 : 0));
