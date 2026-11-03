// Biểu đồ use-case UML vẽ bằng SVG (Mermaid không có loại biểu đồ này).
// Chạy trong trình duyệt (cần đo độ rộng chữ) — được index.html gọi.
// Phân quyền lấy theo backend/routes/*.js; riêng phiếu đề nghị vẽ theo phân quyền ĐÚNG NGHIỆP VỤ
// (bản gốc chưa chặn ở backend — xem DATN/M0-phan-tich-thiet-ke.md mục "Phát hiện").

const UC_SPECS = [
  {
    name: 'uc-0-tong-quat',
    title: 'Biểu đồ use-case tổng quát',
    left: [{ id: 'ad', name: 'Quản trị hệ thống' }, { id: 'qd', name: 'Quản đốc' }],
    right: [{ id: 'tk', name: 'Thủ kho' }, { id: 'qc', name: 'Nhân viên QA/QC' }, { id: 'tt', name: 'Tổ trưởng' }],
    ucs: [
      ['dn', 'Đăng nhập, đổi mật khẩu'],
      ['nd', 'Quản lý người dùng & phân quyền'],
      ['ch', 'Cấu hình hệ thống (công ty, kho, tổ SX)'],
      ['hh', 'Quản lý hàng hoá & đối tác'],
      ['bom', 'Quản lý định mức BOM đa cấp'],
      ['kh', 'Lập kế hoạch & bóc tách nhu cầu vật tư'],
      ['dkh', 'Duyệt kế hoạch sản xuất'],
      ['lsx', 'Phát lệnh & theo dõi tiến độ sản xuất'],
      ['qcu', 'Kiểm tra chất lượng (QC)'],
      ['nx', 'Nhập / xuất kho'],
      ['pdn', 'Lập phiếu đề nghị xuất / nhập / trả lại'],
      ['dpdn', 'Duyệt & hoàn tất phiếu đề nghị'],
      ['bc', 'Tra cứu tồn kho, báo cáo nhập – xuất – tồn'],
      ['tdt', 'Theo dõi tiến độ tổ'],
    ],
    links: [
      ['ad', 'dn'], ['qd', 'dn'], ['tk', 'dn'], ['qc', 'dn'], ['tt', 'dn'],
      ['ad', 'nd'], ['ad', 'ch'], ['ad', 'hh'], ['tk', 'hh'], ['ad', 'dkh'],
      ['qd', 'bom'], ['qd', 'kh'], ['qd', 'lsx'], ['qd', 'pdn'], ['qd', 'bc'],
      ['tk', 'nx'], ['tk', 'pdn'], ['tk', 'dpdn'], ['tk', 'bc'],
      ['qc', 'qcu'], ['qc', 'bc'],
      ['qd', 'tdt'], ['tt', 'pdn'], ['tt', 'tdt'],
    ],
    rels: [],
    note: 'Quản trị hệ thống được thực hiện mọi chức năng của các tác nhân khác (không vẽ để sơ đồ gọn).',
  },
  {
    name: 'uc-1-quan-tri',
    title: 'Use-case tác nhân Quản trị hệ thống',
    left: [{ id: 'ad', name: 'Quản trị hệ thống' }],
    right: [],
    ucs: [
      ['tk', 'Thêm tài khoản, gán vai trò'],
      ['kh', 'Khoá / mở khoá tài khoản'],
      ['xtk', 'Xoá tài khoản'],
      ['ct', 'Cấu hình thông tin công ty (in phiếu)'],
      ['kho', 'Quản lý danh mục kho'],
      ['to', 'Quản lý tổ sản xuất'],
      ['hh', 'Thêm / sửa / xoá hàng hoá'],
      ['gv', 'Import giá vốn từ file CSV'],
      ['dkh', 'Duyệt / huỷ kế hoạch sản xuất'],
      ['xbom', 'Xoá định mức BOM'],
      ['ht', 'Xem thông tin hệ thống'],
    ],
    links: [['ad', 'tk'], ['ad', 'kh'], ['ad', 'xtk'], ['ad', 'ct'], ['ad', 'kho'], ['ad', 'to'], ['ad', 'hh'], ['ad', 'gv'], ['ad', 'dkh'], ['ad', 'xbom'], ['ad', 'ht']],
    rels: [['gv', 'hh', 'extend']],
  },
  {
    name: 'uc-2-quan-doc',
    title: 'Use-case tác nhân Quản đốc',
    left: [{ id: 'qd', name: 'Quản đốc' }],
    right: [],
    ucs: [
      ['bom', 'Thêm / sửa định mức BOM'],
      ['ibom', 'Import BOM từ Excel'],
      ['kh', 'Lập kế hoạch sản xuất'],
      ['bt', 'Bóc tách nhu cầu vật tư (MRP)'],
      ['skh', 'Sửa / xoá kế hoạch chưa duyệt'],
      ['th', 'Xem tổng hợp nhu cầu vật tư toàn xưởng'],
      ['lsx', 'Phát lệnh sản xuất'],
      ['td', 'Cập nhật tiến độ sản xuất'],
      ['pdn', 'Lập phiếu đề nghị xuất NVL'],
      ['ptl', 'Lập phiếu trả lại NVL lỗi'],
      ['tc', 'Tra cứu tồn kho'],
      ['tdt', 'Xem tiến độ từng tổ'],
    ],
    links: [['qd', 'bom'], ['qd', 'kh'], ['qd', 'skh'], ['qd', 'th'], ['qd', 'lsx'], ['qd', 'td'], ['qd', 'pdn'], ['qd', 'ptl'], ['qd', 'tc'], ['qd', 'tdt']],
    rels: [['ibom', 'bom', 'extend'], ['kh', 'bt', 'include']],
  },
  {
    name: 'uc-3-thu-kho',
    title: 'Use-case tác nhân Thủ kho',
    left: [{ id: 'tk', name: 'Thủ kho' }],
    right: [],
    // Thứ tự có chủ ý: Duyệt (có «extend» Từ chối) ở trên cùng, 3 use case ghi kho liền nhau
    // để mũi tên «include» tới "Cập nhật tồn kho" không cắt qua «extend»
    ucs: [
      ['dpdn', 'Duyệt phiếu đề nghị'],
      ['tc', 'Từ chối phiếu đề nghị'],
      ['ht', 'Hoàn tất phiếu đề nghị'],
      ['nm', 'Lập phiếu nhập mua (có đơn giá)'],
      ['xk', 'Lập phiếu xuất kho'],
      ['gk', 'Cập nhật tồn kho & thẻ kho'],
      ['dt', 'Quản lý đối tác'],
      ['the', 'Xem thẻ kho, lịch sử nhập – xuất'],
      ['bc', 'Báo cáo nhập – xuất – tồn theo kỳ'],
      ['in', 'In phiếu A4'],
    ],
    links: [['tk', 'nm'], ['tk', 'xk'], ['tk', 'dpdn'], ['tk', 'ht'], ['tk', 'dt'], ['tk', 'the'], ['tk', 'bc'], ['tk', 'in']],
    rels: [['tc', 'dpdn', 'extend'], ['ht', 'gk', 'include'], ['nm', 'gk', 'include'], ['xk', 'gk', 'include']],
  },
  {
    name: 'uc-4-qa-qc',
    title: 'Use-case tác nhân Nhân viên QA/QC',
    left: [{ id: 'qc', name: 'Nhân viên QA/QC' }],
    right: [],
    ucs: [
      ['dv', 'Kiểm tra NVL đầu vào'],
      ['xk', 'Kiểm hàng xuất kho (toàn bộ / xác suất)'],
      ['nt', 'Nghiệm thu lệnh sản xuất (đầu ra)'],
      ['db', 'Cập nhật kết quả vào lệnh sản xuất'],
      ['tl', 'Xử lý NVL lỗi trả lại'],
      ['gk', 'Ghi kho kết luận: giải phóng / trả NCC / huỷ'],
      ['xl', 'Xem danh sách lệnh sản xuất'],
      ['tc', 'Tra cứu tồn kho'],
    ],
    links: [['qc', 'dv'], ['qc', 'xk'], ['qc', 'nt'], ['qc', 'tl'], ['qc', 'xl'], ['qc', 'tc']],
    rels: [['nt', 'db', 'include'], ['tl', 'gk', 'include']],
  },
  {
    // Q3 (v6): tổ trưởng chỉ làm việc với TỔ MÌNH — không xem tồn kho, kế hoạch, QC, không báo tiến độ
    name: 'uc-5-to-truong',
    title: 'Use-case tác nhân Tổ trưởng',
    left: [{ id: 'tt', name: 'Tổ trưởng' }],
    right: [],
    ucs: [
      ['pdn', 'Lập phiếu đề nghị xuất NVL cho tổ mình'],
      ['xb', 'Lập phiếu xuất bù hàng lỗi'],
      ['ptl', 'Lập phiếu trả lại NVL lỗi'],
      ['sua', 'Sửa phiếu đề nghị còn chờ duyệt'],
      ['tdp', 'Theo dõi phiếu đề nghị của tổ'],
      ['tdt', 'Xem tiến độ lệnh sản xuất của tổ'],
    ],
    links: [['tt', 'pdn'], ['tt', 'ptl'], ['tt', 'sua'], ['tt', 'tdp'], ['tt', 'tdt']],
    rels: [['xb', 'pdn', 'extend']],
  },
];

// ── Vẽ ─────────────────────────────────────────────────────────────────────
const FONT = 'Arial, Helvetica, sans-serif';
const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function doRong(text, size) {
  const c = doRong.c || (doRong.c = document.createElement('canvas').getContext('2d'));
  c.font = `${size}px ${FONT}`;
  return c.measureText(text).width;
}
// Ngắt dòng theo độ rộng tối đa
function ngatDong(text, size, max) {
  const tu = text.split(' '); const dong = []; let cur = '';
  for (const t of tu) {
    const thu = cur ? cur + ' ' + t : t;
    if (doRong(thu, size) > max && cur) { dong.push(cur); cur = t; } else cur = thu;
  }
  if (cur) dong.push(cur);
  return dong;
}

// Bố cục 3 cột để đường nối ít cắt elip:
//   cột trái  = use case chỉ tác nhân bên TRÁI dùng
//   cột giữa  = use case tác nhân CẢ HAI bên cùng dùng
//   cột phải  = use case chỉ tác nhân bên PHẢI dùng, hoặc chỉ nối bằng «include»/«extend»
function veUseCase(spec) {
  const nhieuTacNhan = spec.left.length + spec.right.length > 1;
  // Sơ đồ nhiều tác nhân: giãn hàng/cột rộng hơn để đường nối đi lọt khe giữa các elip
  const FS = 15, UC_W = 270, UC_H = 58, GAP = nhieuTacNhan ? 48 : 24, COL_GAP = nhieuTacNhan ? 110 : 70, ACTOR_COL = 170;
  const trai = new Set(spec.left.map((a) => a.id)), phai = new Set(spec.right.map((a) => a.id));
  const ben = (id) => {
    const ac = spec.links.filter((l) => l[1] === id).map((l) => l[0]);
    const t = ac.some((a) => trai.has(a)), p = ac.some((a) => phai.has(a));
    if (t && p) return 1;
    if (t) return 0;
    return 2; // chỉ tác nhân phải, hoặc không nối tác nhân (chỉ có quan hệ với use case khác)
  };
  const cot = [[], [], []];
  for (const [id] of spec.ucs) cot[ben(id)].push(id);
  const cotDung = [0, 1, 2].filter((c) => cot[c].length);  // bỏ cột rỗng

  // Thứ tự tác nhân ban đầu (rải đều) → sắp use case mỗi cột theo vị trí tác nhân nối tới
  const thuTu = {};
  [spec.left, spec.right].forEach((ds) => ds.forEach((a, i) => { thuTu[a.id] = (i + 0.5) / ds.length; }));
  const viTriCho = (id) => {
    const ac = spec.links.filter((l) => l[1] === id).map((l) => thuTu[l[0]]);
    if (ac.length) return ac.reduce((s, v) => s + v, 0) / ac.length;
    const r = spec.rels.find((q) => q[0] === id || q[1] === id);     // use case phụ: theo use case liên quan
    const doiTac = r && (r[0] === id ? r[1] : r[0]);
    return doiTac ? viTriCho(doiTac) + 0.001 : 1;
  };
  const top = 110;
  const x0 = ACTOR_COL + 40;
  const colX = {};
  cotDung.forEach((c, i) => { colX[c] = x0 + 40 + UC_W / 2 + i * (UC_W + COL_GAP); });
  const soDong = Math.max(...cotDung.map((c) => cot[c].length));
  const caoVung = soDong * (UC_H + GAP) - GAP;
  const boxW = cotDung.length * UC_W + (cotDung.length - 1) * COL_GAP + 80;
  const coPhai = spec.right.length > 0;
  const W = x0 + boxW + (coPhai ? ACTOR_COL + 40 : 40);

  // Điểm trên mép elip U theo hướng tới điểm (px, py)
  const mepElip = (U, px, py) => {
    const dx = px - U.x, dy = py - U.y, rx = UC_W / 2, ry = UC_H / 2;
    const k = 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    return [U.x + dx * k, U.y + dy * k];
  };

  // Tính toạ độ use case + tác nhân cho một cách xếp thứ tự các cột
  const datViTri = (thuTuCot) => {
    const pos = {};
    for (const c of cotDung) {
      const ds = thuTuCot[c];
      // Cột ít mục hơn: giãn đều theo chiều cao chung để đường nối ngắn, ít cắt nhau
      const buoc = ds.length > 1 ? Math.max(UC_H + GAP, (caoVung - UC_H) / (ds.length - 1)) : 0;
      const bd = ds.length > 1 ? top + UC_H / 2 : top + caoVung / 2;
      ds.forEach((id, i) => { pos[id] = { x: colX[c], y: bd + i * buoc }; });
    }
    // Cột phụ chỉ chứa use case «include»/«extend»: kéo về ngang hàng các use case liên quan
    if (cot[2].length && !spec.right.length) {
      let yMin = top + UC_H / 2;
      const ds = cot[2].map((id) => {
        const ys = spec.rels.filter((q) => q[0] === id || q[1] === id).map((q) => pos[q[0] === id ? q[1] : q[0]]).filter(Boolean).map((p) => p.y);
        return { id, y: ys.length ? ys.reduce((s, v) => s + v, 0) / ys.length : yMin };
      }).sort((p, q) => p.y - q.y);
      for (const d of ds) { const y = Math.max(d.y, yMin); pos[d.id].y = y; yMin = y + UC_H + GAP; }
    }
    // Tác nhân: y = trung bình các use case nối tới, rồi giãn để không chồng
    const datTacNhan = (ds, x) => {
      const kq = ds.map((a) => {
        const ys = spec.links.filter((l) => l[0] === a.id).map((l) => pos[l[1]].y);
        return { ...a, x, y: ys.reduce((s, v) => s + v, 0) / ys.length };
      }).sort((p, q) => p.y - q.y);
      for (let i = 1; i < kq.length; i++) kq[i].y = Math.max(kq[i].y, kq[i - 1].y + 170);
      return kq;
    };
    const actors = [...datTacNhan(spec.left, ACTOR_COL / 2 + 10), ...datTacNhan(spec.right, x0 + boxW + 40 + ACTOR_COL / 2)];
    return { pos, actors, aPos: Object.fromEntries(actors.map((a) => [a.id, a])) };
  };

  // Điểm phạt: số đường nối cắt (hoặc sượt) qua elip KHÁC + tổng độ dài đường nối
  const diem = ({ pos, aPos }) => {
    let cat = 0, dai = 0;
    for (const [a, u] of spec.links) {
      const A = aPos[a], U = pos[u];
      const ax = A.x + Math.sign(U.x - A.x) * 22, ay = A.y + 4;
      const [ex, ey] = mepElip(U, ax, ay);
      dai += Math.hypot(ex - ax, ey - ay);
      for (const [id] of spec.ucs) {
        if (id === u) continue;
        const E = pos[id], rx = UC_W / 2 + 14, ry = UC_H / 2 + 16;
        for (let t = 0.02; t < 1; t += 0.03) {
          const px = ax + (ex - ax) * t, py = ay + (ey - ay) * t;
          if (((px - E.x) ** 2) / (rx * rx) + ((py - E.y) ** 2) / (ry * ry) < 1) { cat++; break; }
        }
      }
    }
    return cat * 10000 + dai;
  };
  const hoanVi = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => hoanVi([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));

  // Thứ tự khởi đầu: theo vị trí tác nhân; rồi (nếu có ≥ 2 tác nhân) dò từng cột, giữ cách xếp ít cắt nhất
  const thuTuCot = {};
  for (const c of cotDung) thuTuCot[c] = cot[c].slice().sort((p, q) => viTriCho(p) - viTriCho(q));
  if (spec.left.length + spec.right.length > 1) {
    let tot = diem(datViTri(thuTuCot));
    for (let vong = 0; vong < 3; vong++) {
      for (const c of cotDung) {
        if (thuTuCot[c].length > 7) continue;
        for (const p of hoanVi(thuTuCot[c])) {
          const thu = { ...thuTuCot, [c]: p };
          const d = diem(datViTri(thu));
          if (d < tot - 1e-6) { tot = d; thuTuCot[c] = p; }
        }
      }
    }
  }
  const { pos, actors, aPos } = datViTri(thuTuCot);

  const yMax = Math.max(...Object.values(pos).map((p) => p.y)) + UC_H / 2;
  const boxH = yMax - top + 70;
  const noteDong = spec.note ? ngatDong('Ghi chú: ' + spec.note, 13, W - 2 * x0 + 2 * ACTOR_COL - 40) : [];
  const H = top + boxH + 20 + noteDong.length * 18 + 20;

  const out = [];
  out.push(`<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`);
  out.push(`<defs><marker id="mui" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#334155" stroke-width="1.5"/></marker></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  out.push(`<text x="${W / 2}" y="38" text-anchor="middle" font-size="20" font-weight="bold" fill="#0f172a">${esc(spec.title)}</text>`);
  out.push(`<rect x="${x0}" y="${top - 45}" width="${boxW}" height="${boxH}" rx="6" fill="#f8fafc" stroke="#334155" stroke-width="1.5"/>`);
  out.push(`<text x="${x0 + boxW / 2}" y="${top - 20}" text-anchor="middle" font-size="15" font-weight="bold" fill="#334155">${esc('Hệ thống quản lý sản xuất & kho')}</text>`);

  // Đoạn thẳng có cắt (hoặc sượt) elip nào khác ngoài các elip được bỏ qua không
  const catElip = (x1, y1, x2, y2, boQua) => spec.ucs.some(([id]) => {
    if (boQua.includes(id)) return false;
    const E = pos[id], rx = UC_W / 2 + 6, ry = UC_H / 2 + 8;
    for (let t = 0; t <= 1; t += 0.02) {
      const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
      if (((px - E.x) ** 2) / (rx * rx) + ((py - E.y) ** 2) / (ry * ry) < 1) return true;
    }
    return false;
  });
  // Đường nối tác nhân – use case (vẽ trước để nằm dưới elip). Đường thẳng mà cắt elip khác
  // → bẻ thành đường gấp khúc luồn qua KHE giữa các elip của cột nằm chắn giữa.
  const daDungKhe = {};
  for (const [a, u] of spec.links) {
    const A = aPos[a], U = pos[u];
    const ax = A.x + Math.sign(U.x - A.x) * 22, ay = A.y + 4;
    const [ex, ey] = mepElip(U, ax, ay);
    const cotChan = cotDung.filter((c) => (colX[c] - U.x) * (colX[c] - A.x) < 0 && colX[c] !== U.x);
    if (!catElip(ax, ay, ex, ey, [u]) || !cotChan.length) {
      out.push(`<line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="#334155" stroke-width="1.3"/>`);
      continue;
    }
    const c = cotChan.sort((p, q) => Math.abs(colX[p] - A.x) - Math.abs(colX[q] - A.x))[0];
    const ys = thuTuCot[c].map((id) => pos[id].y).sort((p, q) => p - q);
    // Khe giữa 2 elip liền nhau (không dùng khe sát mép khung hệ thống)
    const khe = ys.slice(1).map((y, i) => (y + ys[i]) / 2);
    const huong = Math.sign(U.x - A.x);
    const xVao = colX[c] - huong * (UC_W / 2 + 14), xRa = colX[c] + huong * (UC_W / 2 + 14);
    let tot = null;
    // Ưu tiên khe gần TÁC NHÂN: đoạn đầu gần nằm ngang, phần đổi độ cao dồn vào khoảng trống giữa hai cột
    for (const yk of khe.slice().sort((p, q) => Math.abs(p - ay) + Math.abs(p - U.y) * 0.3 - Math.abs(q - ay) - Math.abs(q - U.y) * 0.3)) {
      const lech = ((daDungKhe[`${c}:${yk}`] = (daDungKhe[`${c}:${yk}`] || 0) + 1) - 1) * 6; // nhiều dây chung khe → tách nhau 6px
      const y = yk + lech;
      const [ux, uy] = mepElip(U, xRa, y);
      if (!catElip(ax, ay, xVao, y, [u]) && !catElip(xRa, y, ux, uy, [u])) { tot = [y, ux, uy]; break; }
    }
    if (!tot) { out.push(`<line x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}" stroke="#334155" stroke-width="1.3"/>`); continue; }
    const [y, ux, uy] = tot;
    out.push(`<polyline points="${ax},${ay} ${xVao},${y} ${xRa},${y} ${ux},${uy}" fill="none" stroke="#334155" stroke-width="1.3" stroke-linejoin="round"/>`);
  }
  // «include» / «extend»: nét đứt, mũi tên hở; nhãn đặt gần ĐẦU NGUỒN để nhiều mũi tên chung đích không đè nhau
  for (const [tu, den, loai] of spec.rels) {
    const P = pos[tu], Q = pos[den];
    if (P.x === Q.x) {
      const xr = P.x + UC_W / 2, cx = xr + 60;
      out.push(`<path d="M${xr},${P.y} C${cx},${P.y} ${cx},${Q.y} ${xr},${Q.y}" fill="none" stroke="#334155" stroke-width="1.3" stroke-dasharray="6 4" marker-end="url(#mui)"/>`);
      out.push(`<text x="${cx + 4}" y="${(P.y + Q.y) / 2 + 5}" font-size="13" font-style="italic" fill="#334155">«${loai}»</text>`);
    } else {
      const [sx, sy] = mepElip(P, Q.x, Q.y), [ex, ey] = mepElip(Q, P.x, P.y);
      out.push(`<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="#334155" stroke-width="1.3" stroke-dasharray="6 4" marker-end="url(#mui)"/>`);
      const lx = sx + (ex - sx) * 0.3, ly = sy + (ey - sy) * 0.3;
      out.push(`<text x="${lx}" y="${ly - 7}" text-anchor="middle" font-size="13" font-style="italic" fill="#334155" stroke="#f8fafc" stroke-width="4" paint-order="stroke">«${loai}»</text>`);
    }
  }
  for (const [id, ten] of spec.ucs) {
    const p = pos[id];
    out.push(`<ellipse cx="${p.x}" cy="${p.y}" rx="${UC_W / 2}" ry="${UC_H / 2}" fill="#dbeafe" stroke="#2563eb" stroke-width="1.5"/>`);
    const dong = ngatDong(ten, FS, UC_W - 46);
    dong.forEach((t, i) => out.push(`<text x="${p.x}" y="${p.y + 5 + (i - (dong.length - 1) / 2) * 18}" text-anchor="middle" font-size="${FS}" fill="#0f172a">${esc(t)}</text>`));
  }
  for (const a of actors) {
    const { x, y } = a;
    out.push(`<g stroke="#0f172a" stroke-width="2" fill="none"><circle cx="${x}" cy="${y - 34}" r="12" fill="#fff"/>`
      + `<line x1="${x}" y1="${y - 22}" x2="${x}" y2="${y + 12}"/><line x1="${x - 20}" y1="${y - 10}" x2="${x + 20}" y2="${y - 10}"/>`
      + `<line x1="${x}" y1="${y + 12}" x2="${x - 16}" y2="${y + 38}"/><line x1="${x}" y1="${y + 12}" x2="${x + 16}" y2="${y + 38}"/></g>`);
    ngatDong(a.name, 15, ACTOR_COL - 10).forEach((t, i) =>
      out.push(`<text x="${x}" y="${y + 60 + i * 18}" text-anchor="middle" font-size="15" font-weight="bold" fill="#0f172a">${esc(t)}</text>`));
  }
  noteDong.forEach((t, i) => out.push(`<text x="${x0 - ACTOR_COL + 20}" y="${top + boxH + 10 + i * 18}" font-size="13" font-style="italic" fill="#475569">${esc(t)}</text>`));
  out.push('</svg>');
  return out.join('\n');
}

window.UC_SPECS = UC_SPECS;
window.veUseCase = veUseCase;
