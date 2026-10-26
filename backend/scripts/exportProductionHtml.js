// Xuất báo cáo HTML Quản lý Sản xuất (KHSX + Lệnh SX)
// Chạy: node scripts/exportProductionHtml.js
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtDate = (d) => d ? new Date(d).toLocaleString('vi-VN', { hour12: false }) : '—';
const fmtDay = (d) => d ? new Date(d).toLocaleDateString('vi-VN') : '—';

const TRANG_THAI_KHSX = {
  DANG_LAP: ['Đang lập', '#64748b'], CHO_DUYET: ['Chờ duyệt', '#d97706'],
  DA_DUYET: ['Đã duyệt', '#2563eb'], HOAN_THANH: ['Hoàn thành', '#16a34a'], DA_HUY: ['Đã hủy', '#dc2626'],
};
const TRANG_THAI_LSX = {
  MOI: ['Mới', '#64748b'], DANG_SAN_XUAT: ['Đang sản xuất', '#d97706'],
  CHO_DUYET: ['Chờ duyệt', '#d97706'], DA_DUYET: ['Đã duyệt', '#2563eb'], HOAN_THANH: ['Hoàn thành', '#16a34a'], DA_HUY: ['Đã hủy', '#dc2626'],
};
const badge = (map, key) => {
  const [label, color] = map[key] || [key || '—', '#64748b'];
  return `<span class="badge" style="background:${color}1a;color:${color};border:1px solid ${color}55">${esc(label)}</span>`;
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const [khsx, lenh, hanghoa, users, tos, cauhinh] = await Promise.all([
    db.collection('kehoachsanxuats').find({}).sort({ createdAt: -1 }).toArray(),
    db.collection('lenhsanxuats').find({}).sort({ createdAt: -1 }).toArray(),
    db.collection('hanghoas').find({}, { projection: { maHangHoa: 1, tenHangHoa: 1, donViTinh: 1 } }).toArray(),
    db.collection('nguoidungs').find({}, { projection: { hoTen: 1, maNhanVien: 1 } }).toArray(),
    db.collection('tosanxuats').find({}).toArray(),
    db.collection('cauhinhhethongs').findOne({}),
  ]);

  const hh = new Map(hanghoa.map((h) => [String(h._id), h]));
  const usr = new Map(users.map((u) => [String(u._id), u]));
  const toMap = new Map(tos.map((t) => [t.maTo, t.tenTo]));
  const khsxMap = new Map(khsx.map((k) => [String(k._id), k]));

  const hhName = (id) => { const h = hh.get(String(id)); return h ? `${h.tenHangHoa}` : String(id); };
  const hhCode = (id) => { const h = hh.get(String(id)); return h ? h.maHangHoa : ''; };
  const hhUnit = (id) => { const h = hh.get(String(id)); return h ? (h.donViTinh || '') : ''; };
  const userName = (id) => { const u = usr.get(String(id)); return u ? u.hoTen : (id ? '—' : '—'); };
  const toName = (code) => toMap.get(code) || code || '—';

  const congTy = cauhinh?.tenCongTy || 'CÔNG TY TNHH GIA THÁI';
  const now = new Date().toLocaleString('vi-VN', { hour12: false });

  // ---- Tổng hợp KHSX theo trạng thái ----
  const khsxStats = {};
  khsx.forEach((k) => { khsxStats[k.trangThai] = (khsxStats[k.trangThai] || 0) + 1; });
  const lenhStats = {};
  lenh.forEach((l) => { lenhStats[l.trangThai] = (lenhStats[l.trangThai] || 0) + 1; });

  // ---- Render KHSX cards ----
  const khsxHtml = khsx.map((k) => {
    const tp = (k.danhSachThanhPham || []).map((d) => `
      <tr><td>${esc(hhCode(d.thanhPham))}</td><td>${esc(hhName(d.thanhPham))}</td>
      <td class="num">${fmt(d.soLuongSanXuat)}</td><td>${esc(hhUnit(d.thanhPham))}</td></tr>`).join('');
    const vt = (k.bangVatTuCanThiet || []);
    const canMua = vt.filter((v) => (v.canMuaThem || 0) > 0);
    const vtRows = vt.map((v) => `
      <tr class="${(v.canMuaThem||0)>0?'warn':''}">
        <td>${esc(hhCode(v.vatTu))}</td><td>${esc(hhName(v.vatTu))}</td>
        <td class="num">${fmt(v.tongCanThiet)}</td><td class="num">${fmt(v.tonKhoHienTai)}</td>
        <td class="num">${(v.canMuaThem||0)>0?`<b style="color:#dc2626">${fmt(v.canMuaThem)}</b>`:'0'}</td>
        <td>${esc(hhUnit(v.vatTu))}</td></tr>`).join('');
    return `
    <div class="card">
      <div class="card-head">
        <div><span class="code">${esc(k.maKeHoach)}</span> ${badge(TRANG_THAI_KHSX, k.trangThai)}</div>
        <div class="meta">Tổ SX: <b>${esc(toName(k.toSanXuat))}</b></div>
      </div>
      <div class="meta-row">
        <span>Người lập: <b>${esc(userName(k.nguoiLap))}</b></span>
        <span>Ngày lập: <b>${fmtDay(k.ngayLap)}</b></span>
        <span>Người duyệt: <b>${esc(k.nguoiDuyet ? userName(k.nguoiDuyet) : '—')}</b></span>
        <span>Ngày duyệt: <b>${fmtDay(k.ngayDuyet)}</b></span>
      </div>
      <h4>Thành phẩm cần sản xuất</h4>
      <table><thead><tr><th>Mã</th><th>Tên thành phẩm</th><th class="num">SL</th><th>ĐVT</th></tr></thead><tbody>${tp}</tbody></table>
      <h4>Bảng vật tư cần thiết <span class="sub">(${vt.length} dòng${canMua.length?` — <b style="color:#dc2626">${canMua.length} cần mua thêm</b>`:''})</span></h4>
      <table><thead><tr><th>Mã VT</th><th>Tên vật tư</th><th class="num">Cần</th><th class="num">Tồn kho</th><th class="num">Mua thêm</th><th>ĐVT</th></tr></thead><tbody>${vtRows}</tbody></table>
    </div>`;
  }).join('');

  // ---- Render Lệnh SX ----
  const lenhHtml = lenh.map((l) => {
    const sp = (l.danhSachSanPham || []).map((s) => {
      const yc = s.soLuongYeuCau || 0, dl = s.soLuongDaLam || 0;
      const pct = yc > 0 ? Math.round((dl / yc) * 100) : 0;
      return `<tr><td>${esc(hhCode(s.sanPham))}</td><td>${esc(hhName(s.sanPham))}</td>
        <td class="num">${fmt(yc)}</td><td class="num">${fmt(dl)}</td>
        <td><div class="bar"><span style="width:${pct}%"></span></div><small>${pct}%</small></td></tr>`;
    }).join('');
    const kh = khsxMap.get(String(l.keHoach));
    return `
    <div class="card">
      <div class="card-head">
        <div><span class="code">${esc(l.maLenh)}</span> ${badge(TRANG_THAI_LSX, l.trangThai)}</div>
        <div class="meta">Tổ SX: <b>${esc(toName(l.toSanXuat))}</b></div>
      </div>
      <div class="meta-row">
        <span>Từ KHSX: <b>${esc(kh ? kh.maKeHoach : '—')}</b></span>
        <span>Người phát lệnh: <b>${esc(userName(l.nguoiPhatLenh))}</b></span>
        <span>Ngày phát: <b>${fmtDay(l.ngayPhatLenh)}</b></span>
        ${l.ghiChu ? `<span>Ghi chú: <b>${esc(l.ghiChu)}</b></span>` : ''}
      </div>
      <table><thead><tr><th>Mã</th><th>Sản phẩm</th><th class="num">Yêu cầu</th><th class="num">Đã làm</th><th>Tiến độ</th></tr></thead><tbody>${sp}</tbody></table>
    </div>`;
  }).join('');

  const statChip = (map, stats) => Object.entries(stats).map(([k, v]) =>
    `<span class="chip">${badge(map, k)} <b>${v}</b></span>`).join('');

  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Báo cáo Quản lý Sản xuất</title>
<style>
  *{box-sizing:border-box}
  body{font-family:'Segoe UI',Roboto,Arial,sans-serif;margin:0;background:#f1f5f9;color:#0f172a;line-height:1.5}
  .wrap{max-width:1100px;margin:0 auto;padding:24px}
  header{background:#fff;border-radius:14px;padding:24px 28px;box-shadow:0 1px 3px rgba(0,0,0,.08);margin-bottom:20px}
  header h1{margin:0 0 4px;font-size:22px}
  header .company{color:#2563eb;font-weight:700;font-size:15px;letter-spacing:.3px}
  header .gen{color:#64748b;font-size:13px;margin-top:6px}
  .summary{display:flex;flex-wrap:wrap;gap:20px;margin-top:16px}
  .sumbox{flex:1;min-width:240px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px}
  .sumbox h3{margin:0 0 10px;font-size:14px;color:#334155;display:flex;justify-content:space-between}
  .sumbox h3 .tot{color:#2563eb}
  .chips{display:flex;flex-wrap:wrap;gap:8px}
  .chip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px}
  section h2{font-size:17px;margin:26px 0 12px;padding-bottom:8px;border-bottom:2px solid #e2e8f0}
  .card{background:#fff;border-radius:12px;padding:18px 20px;box-shadow:0 1px 3px rgba(0,0,0,.06);margin-bottom:16px}
  .card-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px}
  .code{font-size:16px;font-weight:800;color:#0f172a}
  .badge{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;margin-left:6px}
  .meta{color:#64748b;font-size:13px}
  .meta-row{display:flex;flex-wrap:wrap;gap:16px;font-size:13px;color:#475569;background:#f8fafc;border-radius:8px;padding:8px 12px;margin-bottom:6px}
  .meta-row b{color:#0f172a}
  h4{margin:14px 0 6px;font-size:13.5px;color:#334155}
  h4 .sub{font-weight:400;color:#64748b;font-size:12.5px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th{background:#f1f5f9;text-align:left;padding:7px 10px;font-weight:600;color:#475569;border-bottom:1px solid #e2e8f0}
  td{padding:6px 10px;border-bottom:1px solid #f1f5f9}
  .num{text-align:right;font-variant-numeric:tabular-nums}
  tr.warn td{background:#fef2f2}
  .bar{display:inline-block;width:90px;height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden;vertical-align:middle;margin-right:6px}
  .bar span{display:block;height:100%;background:#16a34a}
  small{color:#64748b}
  footer{text-align:center;color:#94a3b8;font-size:12px;margin:24px 0}
  @media print{body{background:#fff}.card,header{box-shadow:none;border:1px solid #e2e8f0}.wrap{padding:0}}
</style></head>
<body><div class="wrap">
  <header>
    <div class="company">${esc(congTy)}</div>
    <h1>Báo cáo Quản lý Sản xuất</h1>
    <div class="gen">Xuất lúc: ${esc(now)}</div>
    <div class="summary">
      <div class="sumbox"><h3>Kế hoạch sản xuất <span class="tot">${khsx.length} phiếu</span></h3><div class="chips">${statChip(TRANG_THAI_KHSX, khsxStats) || '<i>Không có</i>'}</div></div>
      <div class="sumbox"><h3>Lệnh sản xuất <span class="tot">${lenh.length} lệnh</span></h3><div class="chips">${statChip(TRANG_THAI_LSX, lenhStats) || '<i>Không có</i>'}</div></div>
    </div>
  </header>
  <section><h2>1. Kế hoạch sản xuất (KHSX)</h2>${khsxHtml || '<p>Chưa có kế hoạch nào.</p>'}</section>
  <section><h2>2. Lệnh sản xuất (LSX)</h2>${lenhHtml || '<p>Chưa có lệnh nào.</p>'}</section>
  <footer>Hệ thống QLSX Xưởng GT — ${esc(congTy)}</footer>
</div></body></html>`;

  const outDir = path.join(__dirname, '..', '..', 'exports');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `BaoCao-QuanLySanXuat-${new Date().toISOString().slice(0, 10)}.html`);
  fs.writeFileSync(outFile, html, 'utf8');
  console.log('OK ->', outFile);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
