// Chụp ảnh giao diện cho báo cáo (M8 mục 4) — đi lại 4 luồng B4 bằng tài khoản demo, ghi DATN/anh-giao-dien/.
//
//   npm run chup:anh (trong backend) = node DATN/kiem-thu/chup-giao-dien.mjs
//                                                  → dựng môi trường riêng, chụp toàn bộ, ghi *.png + README.md
//   node DATN/kiem-thu/chup-giao-dien.mjs --giu    → chỉ dựng môi trường rồi giữ chạy (để dò giao diện bằng tay)
//
// Môi trường RIÊNG, không đụng CSDL demo / cổng đang dùng:
//   CSDL QLSX_XuongGT_Anh_Test (tạo lại từ schema + bom_mrp + sample_data) · backend :5098 · frontend (vite) :5176
//   Trình duyệt: Microsoft Edge có sẵn trên Windows, chạy headless, điều khiển qua Chrome DevTools Protocol
//   (WebSocket có sẵn trong Node ≥ 22) → không cài thêm gói nào, ảnh đúng kích thước KHUNG bất kể cửa sổ đang mở.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BACKEND = path.join(GOC, 'backend');
const FRONTEND = path.join(GOC, 'frontend');
const THU_MUC_ANH = path.join(GOC, 'DATN', 'anh-giao-dien');
const CSDL = 'QLSX_XuongGT_Anh_Test';
const CONG_API = 5098;
const CONG_WEB = 5176;
const CONG_CDP = 9233;
const WEB = `http://localhost:${CONG_WEB}`;
const API = `http://localhost:${CONG_API}`;
const KHUNG = { width: 1600, height: 900, deviceScaleFactor: 1 };   // màn hình văn phòng phổ biến; 1366 làm bảng xuống dòng chật
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
  .find((p) => fs.existsSync(p));

// Tài khoản demo lấy từ chính helper kiểm thử — không chép mật khẩu ra chỗ khác
const helper = fs.readFileSync(path.join(BACKEND, 'tests/helpers/api.js'), 'utf8');
const MAT_KHAU = helper.match(/MAT_KHAU_DEMO = '([^']+)'/)[1];
const TK = Object.fromEntries([...helper.matchAll(/^\s+([A-Z_]+): '([^']+@demo\.local)'/gm)].map((m) => [m[1], m[2]]));

const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const conChay = [];
let dangDong = false;
function dongHet() {
  dangDong = true;
  for (const p of conChay.reverse()) { try { p.kill(); } catch { /* đã thoát */ } }
}
process.on('exit', dongHet);
process.on('SIGINT', () => process.exit(130));

function chayNen(ten, lenh, thamSo, tuyChon) {
  const p = spawn(lenh, thamSo, { stdio: ['ignore', 'ignore', 'pipe'], ...tuyChon });
  let loi = '';
  p.stderr.on('data', (d) => { loi = (loi + d).slice(-2000); });
  p.on('exit', (ma) => {
    if (dangDong) return;
    console.error(`!! ${ten} thoát giữa chừng (mã ${ma})\n${loi}`);
    process.exit(1);
  });
  conChay.push(p);
  return p;
}

async function choCong(url, ten, giay = 60) {
  for (let i = 0; i < giay * 4; i++) {
    try { const r = await fetch(url); if (r.status < 500) return; } catch { /* chưa lên */ }
    await ngu(250);
  }
  throw new Error(`${ten} không lên sau ${giay} s (${url})`);
}

async function dungMoiTruong() {
  console.log(`== Tạo lại CSDL ${CSDL}`);
  const sql = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(GOC, 'DATN/sql/chay-sql.ps1'),
    '-CSDL', CSDL, '-TaoLai', 'schema.sql', 'bom_mrp.sql', 'sample_data.sql'], { encoding: 'utf8' });
  if (sql.status !== 0) throw new Error(`Tạo CSDL lỗi:\n${sql.stdout}\n${sql.stderr}`);

  chayNen('Backend', process.execPath, ['server.js'], {
    cwd: BACKEND,
    env: { ...process.env, NODE_ENV: 'test', DB_NAME_TEST: CSDL, PORT: String(CONG_API), CORS_ORIGINS: WEB },
  });
  chayNen('Frontend', process.execPath, [path.join(FRONTEND, 'node_modules/vite/bin/vite.js'), '--port', String(CONG_WEB), '--strictPort'], {
    cwd: FRONTEND,
    env: { ...process.env, VITE_API_URL: API },
  });
  await choCong(`${API}/api/health`, 'Backend');
  await choCong(WEB, 'Frontend');
  console.log(`== Backend ${API} · frontend ${WEB} (CSDL ${CSDL})`);
}

// ---------- Chrome DevTools Protocol tối giản ----------
class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.cho = new Map(); this.nghe = new Map();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.cho.has(m.id)) {
        const { ok, loi } = this.cho.get(m.id); this.cho.delete(m.id);
        if (m.error) loi(new Error(`${m.error.message} ${m.error.data ?? ''}`)); else ok(m.result);
      } else if (m.method) (this.nghe.get(m.method) ?? []).forEach((f) => f(m.params));
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((ok, loi) => this.cho.set(id, { ok, loi }));
  }
  on(method, f) { this.nghe.set(method, [...(this.nghe.get(method) ?? []), f]); }
}

async function moTrinhDuyet() {
  if (!EDGE) throw new Error('Không thấy Microsoft Edge');
  const hoSo = fs.mkdtempSync(path.join(os.tmpdir(), 'qlsx-chup-'));
  chayNen('Edge', EDGE, ['--headless=new', `--remote-debugging-port=${CONG_CDP}`, `--user-data-dir=${hoSo}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--lang=vi-VN',
    `--window-size=${KHUNG.width},${KHUNG.height}`, 'about:blank'], {});
  let trang;
  for (let i = 0; i < 80 && !trang; i++) {
    try { trang = (await (await fetch(`http://127.0.0.1:${CONG_CDP}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* chưa lên */ }
    if (!trang) await ngu(250);
  }
  if (!trang) throw new Error('Edge headless không mở được cổng điều khiển');
  const ws = new WebSocket(trang.webSocketDebuggerUrl);
  await new Promise((ok, loi) => { ws.onopen = ok; ws.onerror = loi; });
  const cdp = new Cdp(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { ...KHUNG, mobile: false });
  // window.confirm / prompt của trang (duyệt kế hoạch, từ chối phiếu, lý do huỷ…) → bấm OK như người dùng; câu trả lời prompt đặt được
  const hopThoai = { traLoi: 'Thiếu chứng từ' };
  cdp.on('Page.javascriptDialogOpening', () => cdp.send('Page.handleJavaScriptDialog', { accept: true, promptText: hopThoai.traLoi }));
  const loiTrang = [];
  cdp.on('Runtime.exceptionThrown', (p) => loiTrang.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
  cdp.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') loiTrang.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
  return { cdp, loiTrang, hoSo, hopThoai };
}

// ---------- Thao tác trên trang (chạy trong trình duyệt, tìm theo CHỮ hiển thị như người dùng nhìn) ----------
function trinhTaoBoThaoTac(cdp) {
  const danhGia = async (fn, ...thamSo) => {
    const r = await cdp.send('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(thamSo)})`, awaitPromise: true, returnByValue: true,
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  // Hàm dùng chung, nạp vào trang mỗi lần gọi (trang SPA đổi route không mất, tải lại thì nạp lại)
  const TIEN_ICH = `
    const hien = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const chu = (el) => (el.innerText ?? el.textContent ?? '').replace(/\\s+/g, ' ').trim();
    const timTheoChu = (text, chon = 'button, a, [role="tab"], [role="button"], li, label, span, div, td, th, p, h1, h2, h3, h4, option') => {
      const ds = [...document.querySelectorAll(chon)].filter((el) => hien(el) && chu(el).includes(text));
      ds.sort((a, b) => chu(a).length - chu(b).length);   // phần tử nhỏ nhất chứa đúng chữ đó
      return ds[0];
    };
    const datGiaTri = (el, v) => {
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const oCuaNhan = (nhan, goc = document) => {
      const lb = [...goc.querySelectorAll('label')].filter((l) => hien(l) && chu(l).includes(nhan))
        .sort((a, b) => chu(a).length - chu(b).length)[0];
      if (!lb) return null;
      if (lb.htmlFor) return document.getElementById(lb.htmlFor);
      for (let p = lb; p && p !== document.body; p = p.parentElement) {
        const o = p.querySelector('input:not([type=hidden]), select, textarea');
        if (o) return o;
      }
      return null;
    };`;
  const trongTrang = (than) => `(...a) => { ${TIEN_ICH} return (${than})(...a); }`;

  const self = {
    danhGia,
    async cho(dieuKien, thongBao, giay = 15, ...thamSo) {
      for (let i = 0; i < giay * 5; i++) {
        if (await danhGia(trongTrang(dieuKien), ...thamSo)) return;
        await ngu(200);
      }
      throw new Error(`Hết giờ chờ: ${thongBao}`);
    },
    choChu: (text, giay) => self.cho(`(t) => document.body && document.body.innerText.includes(t)`, `chữ "${text}"`, giay, text),
    async choYen() {   // chờ trang tải xong + hết chữ "Đang tải"
      await self.cho(`() => document.readyState === 'complete'`, 'trang tải xong');
      await ngu(400);
      await self.cho(`() => !/Đang tải/i.test(document.body.innerText)`, 'hết "Đang tải"', 20);
      await ngu(300);
    },
    async moTrang(duongDan) {
      await cdp.send('Page.navigate', { url: WEB + duongDan });
      await self.choYen();
    },
    async bam(text, chon) {
      const ok = await danhGia(trongTrang(`(t, c) => { const el = timTheoChu(t, c || undefined); if (!el) return false;
        el.scrollIntoView({ block: 'center' }); el.click(); return true; }`), text, chon ?? null);
      if (!ok) throw new Error(`Không thấy chỗ bấm "${text}"`);
      await ngu(500);
    },
    async dien(nhan, giaTri) {
      const ok = await danhGia(trongTrang(`(n, v) => { const o = oCuaNhan(n); if (!o) return false; o.focus(); datGiaTri(o, v); return true; }`), nhan, String(giaTri));
      if (!ok) throw new Error(`Không thấy ô "${nhan}"`);
      await ngu(150);
    },
    async dienChon(selector, giaTri, thu = 0) {   // ô không có nhãn → theo CSS selector (thứ tự thu)
      const ok = await danhGia(trongTrang(`(s, v, i) => { const o = [...document.querySelectorAll(s)].filter(hien)[i]; if (!o) return false;
        o.focus(); datGiaTri(o, v); return true; }`), selector, String(giaTri), thu);
      if (!ok) throw new Error(`Không thấy ô ${selector}[${thu}]`);
      await ngu(150);
    },
    async chonTheoNhan(nhan, chuTuyChon) {   // <select> theo nhãn, chọn tuỳ chọn có chứa chữ
      const ok = await danhGia(trongTrang(`(n, t) => { const o = oCuaNhan(n); if (!o || o.tagName !== 'SELECT') return false;
        const op = [...o.options].find((x) => x.text.includes(t)); if (!op) return false; datGiaTri(o, op.value); return true; }`), nhan, chuTuyChon);
      if (!ok) throw new Error(`Không chọn được "${chuTuyChon}" ở ô "${nhan}"`);
      await ngu(300);
    },
    async chonO(selector, chuTuyChon, thu = 0) {
      const ok = await danhGia(trongTrang(`(s, t, i) => { const o = [...document.querySelectorAll(s)].filter(hien)[i]; if (!o) return false;
        const op = [...o.options].find((x) => x.text.includes(t)); if (!op) return false; datGiaTri(o, op.value); return true; }`), selector, chuTuyChon, thu);
      if (!ok) throw new Error(`Không chọn được "${chuTuyChon}" ở ${selector}[${thu}]`);
      await ngu(300);
    },
    async chonCoTuyChon(chuTuyChon, thu = 0) {   // <select> không nhãn: ô thứ "thu" trong các ô có tuỳ chọn chứa chữ này
      const ok = await danhGia(trongTrang(`(t, i) => { const o = [...document.querySelectorAll('select')].filter((s) => hien(s)
          && [...s.options].some((x) => x.text.includes(t)))[i]; if (!o) return false;
        datGiaTri(o, [...o.options].find((x) => x.text.includes(t)).value); return true; }`), chuTuyChon, thu);
      if (!ok) throw new Error(`Không có ô chọn nào có tuỳ chọn "${chuTuyChon}"`);
      await ngu(300);
    },
    // Ô trong cùng hàng bảng với dòng chữ (vd: ô "Đã làm" của sản phẩm GT01-10014)
    async dienTrongHang(chuHang, selector, giaTri) {
      const ok = await danhGia(trongTrang(`(c, s, v) => { const tr = [...document.querySelectorAll('tr')].filter((r) => hien(r) && chu(r).includes(c))
          .sort((a, b) => chu(a).length - chu(b).length)[0]; const o = tr?.querySelector(s); if (!o) return false; datGiaTri(o, v); return true; }`),
      chuHang, selector, String(giaTri));
      if (!ok) throw new Error(`Không thấy ô ${selector} ở hàng "${chuHang}"`);
      await ngu(150);
    },
    async bamTrongHang(chuHang, chuNut) {   // nút trong hàng bảng có chứa chữ chuHang
      const ok = await danhGia(trongTrang(`(c, n) => { const tr = [...document.querySelectorAll('tr')].filter((r) => hien(r) && chu(r).includes(c))
          .sort((a, b) => chu(a).length - chu(b).length)[0]; if (!tr) return false;
        const b = [...tr.querySelectorAll('button, a')].find((x) => chu(x).includes(n) || (x.title || '').includes(n)); if (!b) return false; b.click(); return true; }`),
      chuHang, chuNut);
      if (!ok) throw new Error(`Không thấy nút "${chuNut}" ở hàng "${chuHang}"`);
      await ngu(500);
    },
    cuon: (y) => danhGia(`(y) => { window.scrollTo(0, y); document.querySelectorAll('main, .main-content, [style*="overflow"]').forEach((e) => { e.scrollTop = y; }); }`, y),
    cuonToi: (text) => danhGia(trongTrang(`(t) => { const el = timTheoChu(t); if (el) el.scrollIntoView({ block: 'start' }); return !!el; }`), text),
    // Đăng nhập nhanh qua API như trang Login làm (lưu userInfo) — dùng khi chuyển vai trò giữa các luồng
    async dangNhapNhanh(vaiTro) {
      await danhGia(`async (api, email, mk) => {
        const r = await fetch(api + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, matKhau: mk }) });
        if (!r.ok) throw new Error('Đăng nhập ' + email + ': ' + r.status);
        localStorage.setItem('userInfo', JSON.stringify(await r.json())); }`, API, TK[vaiTro], MAT_KHAU);
    },
    dangXuat: () => danhGia(`() => localStorage.removeItem('userInfo')`),
    // Gọi API bằng token đang đăng nhập (chuẩn bị dữ liệu không cần chụp)
    goiApi: (phuongThuc, url, than) => danhGia(`async (api, pt, url, than) => {
      const u = JSON.parse(localStorage.getItem('userInfo'));
      const r = await fetch(api + url, { method: pt, headers: { Authorization: 'Bearer ' + u.token, 'Content-Type': 'application/json' }, body: than ? JSON.stringify(than) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) }; }`, API, phuongThuc, url, than ?? null),
    // Gọi API bằng vai trò KHÁC mà không đổi phiên đang mở (vd: Quản trị khoá tài khoản người đang dùng)
    goiApiVoi: (vaiTro, phuongThuc, url, than) => danhGia(`async (api, email, mk, pt, url, than) => {
      const dn = await (await fetch(api + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, matKhau: mk }) })).json();
      const r = await fetch(api + url, { method: pt, headers: { Authorization: 'Bearer ' + dn.token, 'Content-Type': 'application/json' }, body: than ? JSON.stringify(than) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) }; }`, API, TK[vaiTro], MAT_KHAU, phuongThuc, url, than ?? null),
  };
  return self;
}

// ---------- Chụp ----------
const danhSachAnh = [];
let soThuTu = 0;
async function chup(cdp, ten, moTa, luong) {
  soThuTu += 1;
  const tep = `${String(soThuTu).padStart(2, '0')}-${ten}.png`;
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(THU_MUC_ANH, tep), Buffer.from(data, 'base64'));
  danhSachAnh.push({ tep, moTa, luong });
  console.log(`   📷 ${tep} — ${moTa}`);
}

// Phiếu in khổ A4: lấy đúng phần tử xem trước bản in, dựng lại trên trang trắng rộng 794 px (A4 ở 96 dpi) rồi chụp trọn chiều cao
async function chupA4(cdp, selector, ten, moTa, luong) {
  const r = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
    const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return 0;
    const html = el.innerHTML;
    document.head.querySelectorAll('style, link[rel=stylesheet]').forEach((s) => s.remove());
    document.body.className = ''; document.body.removeAttribute('style');
    document.body.innerHTML = '<div style="width:794px;background:#fff;margin:0">' + html + '</div>';
    document.documentElement.style.background = '#fff'; document.body.style.margin = '0'; document.body.style.background = '#fff';
    return document.body.scrollHeight; })()` });
  const cao = r.result.value;
  if (!cao) throw new Error(`Không thấy bản in ${selector}`);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 794, height: cao, deviceScaleFactor: 1, mobile: false });
  await ngu(400);
  await chup(cdp, ten, moTa, luong);
  await cdp.send('Emulation.setDeviceMetricsOverride', { ...KHUNG, mobile: false });
}

// Kịch bản (từng luồng B4) để file riêng cho dễ đọc
import { KICH_BAN } from './chup-giao-dien.kichban.mjs';

async function main() {
  await dungMoiTruong();
  if (process.argv.includes('--giu')) {
    console.log('== Đang giữ môi trường chạy — Ctrl+C để dừng');
    await new Promise(() => {});
  }
  fs.mkdirSync(THU_MUC_ANH, { recursive: true });
  for (const f of fs.readdirSync(THU_MUC_ANH)) if (/^\d+-.+\.png$/.test(f)) fs.unlinkSync(path.join(THU_MUC_ANH, f));

  const { cdp, loiTrang, hoSo, hopThoai } = await moTrinhDuyet();
  const t = trinhTaoBoThaoTac(cdp);
  t.traLoiHopThoai = (text) => { hopThoai.traLoi = text; };
  for (const { luong, buoc } of KICH_BAN) {
    console.log(`== ${luong}`);
    const chupLuong = (ten, moTa) => chup(cdp, ten, moTa, luong);
    chupLuong.a4 = (selector, ten, moTa) => chupA4(cdp, selector, ten, moTa, luong);
    try {
      await buoc(t, chupLuong, { TK, MAT_KHAU });
    } catch (e) {   // để lại ảnh + trạng thái trang lúc hỏng cho dễ sửa kịch bản
      const tep = path.join(os.tmpdir(), 'qlsx-chup-loi.png');
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(tep, Buffer.from(data, 'base64'));
      const tt = await t.danhGia(`() => location.pathname + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 400)`).catch(() => '?');
      throw new Error(`${e.message}\n   trang: ${tt}\n   ảnh lúc lỗi: ${tep}${loiTrang.length ? `\n   console: ${loiTrang.slice(-3).join(' | ')}` : ''}`);
    }
  }

  const dong = ['# Ảnh giao diện — QLSX Xưởng GT (bản SQL Server)', '',
    `> Sinh bởi \`DATN/kiem-thu/chup-giao-dien.mjs\` lúc **${new Date().toISOString().slice(0, 19).replace('T', ' ')} (UTC)** — **không chụp tay**.`,
    `> Chạy lại: \`npm run chup:anh\` trong \`backend\` (CSDL riêng \`${CSDL}\` tạo lại từ dữ liệu mẫu, Edge headless ${KHUNG.width}×${KHUNG.height}).`,
    '> Kịch bản: `DATN/kiem-thu/chup-giao-dien.kichban.mjs` — thao tác như người dùng (bấm theo chữ trên nút, nhập vào ô theo nhãn).', ''];
  let luongTruoc = '';
  for (const a of danhSachAnh) {
    if (a.luong !== luongTruoc) { dong.push(`## ${a.luong}`, ''); luongTruoc = a.luong; }
    dong.push(`**${a.tep}** — ${a.moTa}`, '', `![${a.moTa}](${a.tep})`, '');
  }
  if (loiTrang.length) dong.push('## Lỗi console ghi nhận khi chụp', '', ...loiTrang.map((l) => `- \`${String(l).slice(0, 200)}\``), '');
  fs.writeFileSync(path.join(THU_MUC_ANH, 'README.md'), dong.join('\n'));
  console.log(`== Xong: ${danhSachAnh.length} ảnh → ${THU_MUC_ANH}${loiTrang.length ? ` · ${loiTrang.length} lỗi console (xem README)` : ' · 0 lỗi console'}`);
  dongHet();
  await ngu(1500);   // chờ Edge nhả file rồi mới xoá hồ sơ tạm
  try { fs.rmSync(hoSo, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* còn khoá thì để hệ điều hành dọn %TEMP% */ }
  process.exit(0);
}

main().catch((e) => { console.error('!!', e.message); process.exit(1); });
