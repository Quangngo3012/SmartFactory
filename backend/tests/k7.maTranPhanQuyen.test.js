// K7 — Ma trận phân quyền: MỌI route của app × 5 vai trò, đối chiếu bảng M0 mục 4.1.
// Quyền mong đợi đọc THẲNG từ DATN/M0-phan-tich-thiet-ke.md → tài liệu và backend không lệch nhau được:
// thêm route mà quên gắn mã P.., hay sửa bảng mà quên sửa route (hoặc ngược lại) → đỏ.
// Ca kiểm thử KHÔNG đổi dữ liệu: id = 999999 (không có) + thân rỗng → vai trò được phép dừng ở 400 / 404.
// Phạm vi "tổ mình" của tổ trưởng là kiểm theo dòng dữ liệu, không theo route → mod5.toTruong, mod6.tienDoTo.
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import app from '../app.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

const VAI_TRO = ['ADMIN', 'QUAN_DOC', 'THU_KHO', 'QA_QC', 'TO_TRUONG'];

// Route → mã chức năng trong M0 4.1
const MA_CUA_ROUTE = {
  'PUT /api/auth/profile': 'P01',
  'PUT /api/auth/doi-mat-khau': 'P01',
  'POST /api/auth/register': 'P02',
  'GET /api/auth/users': 'P02',
  'PUT /api/auth/users/:id': 'P02',
  'DELETE /api/auth/users/:id': 'P02',
  'PUT /api/auth/users/:id/status': 'P02',
  'GET /api/hanghoa': 'P03',
  'POST /api/hanghoa': 'P04',
  'POST /api/hanghoa/import-gia': 'P04',
  'POST /api/hanghoa/import': 'P04',
  'PUT /api/hanghoa/:id': 'P04',
  'DELETE /api/hanghoa/:id': 'P04',
  'GET /api/kho': 'P05',
  'GET /api/tosanxuat': 'P05',
  'GET /api/cauhinh': 'P05',
  'POST /api/kho': 'P06',
  'PUT /api/kho/:id': 'P06',
  'DELETE /api/kho/:id': 'P06',
  'POST /api/tosanxuat': 'P06',
  'PUT /api/tosanxuat/:id': 'P06',
  'DELETE /api/tosanxuat/:id': 'P06',
  'PUT /api/cauhinh': 'P06',
  'GET /api/cauhinh/system-info': 'P06',
  'GET /api/doitac': 'P07',
  'GET /api/bom': 'P07',
  'GET /api/bom/:id': 'P07',
  'GET /api/tonkho': 'P07',
  'GET /api/tonkho/lichsu': 'P07',
  'GET /api/tonkho/baocao': 'P07',
  'GET /api/dashboard': 'P07',
  'POST /api/doitac': 'P08',
  'PUT /api/doitac/:id': 'P08',
  'DELETE /api/doitac/:id': 'P09',
  'POST /api/bom': 'P10',
  'POST /api/bom/import': 'P10',
  'DELETE /api/bom/:id': 'P11',
  'GET /api/khsx': 'P12',
  'POST /api/khsx/boc-tach': 'P13',
  'POST /api/khsx': 'P13',
  'PUT /api/khsx/:id': 'P13',
  'DELETE /api/khsx/:id': 'P13',
  'PATCH /api/khsx/:id/status': 'P14',
  'POST /api/lenhsx': 'P16',
  'PUT /api/lenhsx/:id': 'P16',
  'PATCH /api/lenhsx/:id/tiendo': 'P16',
  'PATCH /api/lenhsx/:id/trangthai': 'P16',
  'GET /api/lenhsx': 'P17',
  'GET /api/lenhsx/:id': 'P18',
  'DELETE /api/lenhsx/:id': 'P19',
  'GET /api/dashboard/tien-do-to': 'P20',
  'GET /api/phieunhapxuat': 'P21',
  'GET /api/phieunhapxuat/:id': 'P21',
  'POST /api/phieunhapxuat': 'P22',
  'POST /api/phieunhapxuat/:id/huy': 'P27',
  'POST /api/tonkho/kiem-ke': 'P28',
  'GET /api/qaqc': 'P23',
  'POST /api/qaqc': 'P23',
  'PUT /api/qaqc/:id': 'P23',
  'DELETE /api/qaqc/:id': 'P23',
  'POST /api/phieudenghi': 'P24',
  'PUT /api/phieudenghi/:id': 'P24',
  'DELETE /api/phieudenghi/:id': 'P24',
  'GET /api/phieudenghi': 'P25',
  'GET /api/phieudenghi/:id': 'P25',
  'GET /api/phieudenghi/:id/theo-doi': 'P25',
  'PUT /api/phieudenghi/:id/duyet': 'P26',
  'PUT /api/phieudenghi/:id/tuchoi': 'P26',
  'PUT /api/phieudenghi/:id/hoantat': 'P26',
};
const CONG_KHAI = ['POST /api/auth/login', 'GET /api/health'];
// Route mà thân rỗng vẫn hợp lệ → cố ý gửi dữ liệu sai để vai trò được phép cũng không ghi được gì
const THAN_SAI = { 'PUT /api/cauhinh': { email: 'khong-phai-email' } };

// Bảng M0 4.1: | Mã | Chức năng | ADMIN | QUAN_DOC | THU_KHO | QA_QC | TO_TRUONG |
function docMaTranM0() {
  const md = fs.readFileSync(new URL('../../DATN/M0-phan-tich-thiet-ke.md', import.meta.url), 'utf8');
  const doan = md.slice(md.indexOf('### 4.1'), md.indexOf('### 4.2'));
  const bang = {};
  let cot = null;
  for (const dong of doan.split(/\r?\n/)) {
    const o = dong.split('|').slice(1, -1).map((s) => s.trim());
    if (o[0] === 'Mã') cot = o.slice(2);
    else if (cot && /^P\d{2}$/.test(o[0])) {
      bang[o[0]] = { ten: o[1].replace(/\s*\*\(.*\)\*$/, ''), chuaLam: o[1].includes('chưa làm'), duoc: cot.filter((_, i) => o[2 + i].startsWith('✓')) };
    }
  }
  return bang;
}

// Mọi route thật của app: route khai báo thẳng trên app (vd /api/health) + app.js gắn router nào ở tiền tố nào
// + các route trong stack của router đó. (Express 5 không giữ chuỗi tiền tố trong layer nên phải đọc từ app.js.)
async function docRouteCuaApp() {
  const appJs = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  const fileCua = Object.fromEntries([...appJs.matchAll(/import (\w+) from '\.\/routes\/(\w+\.js)'/g)].map((m) => [m[1], m[2]]));
  const ds = app.router.stack.filter((l) => l.route)
    .flatMap((l) => Object.keys(l.route.methods).map((pt) => `${pt.toUpperCase()} ${l.route.path}`));
  for (const [, tienTo, bien] of appJs.matchAll(/app\.use\('(\/api\/[^']+)', (\w+)\)/g)) {
    const { default: router } = await import(`../routes/${fileCua[bien]}`);
    for (const layer of router.stack.filter((l) => l.route)) {
      for (const pt of Object.keys(layer.route.methods)) {
        ds.push(`${pt.toUpperCase()} ${tienTo}${layer.route.path === '/' ? '' : layer.route.path}`);
      }
    }
  }
  return ds;
}

const MA_TRAN = docMaTranM0();
const ROUTE_APP = await docRouteCuaApp();
const goi = (route, token) => {
  const [pt, mau] = route.split(' ');
  const yc = api()[pt.toLowerCase()](mau.replace(/:\w+/g, '999999'));
  return (token ? yc.set(auth(token)) : yc).send(THAN_SAI[route] ?? {});
};

describe('K7 · Ma trận phân quyền — mọi route × 5 vai trò (M0 mục 4.1)', () => {
  const token = {};
  before(async () => {
    for (const v of VAI_TRO) token[v] = await dangNhap(TK[v]);
  });

  it('mọi route của app đều có mã trong ma trận, mỗi mã đều có trong bảng M0 — không route nào "quên" khai quyền', () => {
    assert.ok(Object.keys(MA_TRAN).length >= 26, 'không đọc được bảng M0 4.1');
    const thieuMa = ROUTE_APP.filter((r) => !MA_CUA_ROUTE[r] && !CONG_KHAI.includes(r));
    assert.deepEqual(thieuMa, [], `Route chưa gắn mã P.. trong MA_CUA_ROUTE: ${thieuMa.join(', ')}`);
    const khongCo = Object.keys(MA_CUA_ROUTE).filter((r) => !ROUTE_APP.includes(r));
    assert.deepEqual(khongCo, [], `MA_CUA_ROUTE có route không tồn tại trong app: ${khongCo.join(', ')}`);
    const maLa = [...new Set(Object.values(MA_CUA_ROUTE))].filter((m) => !MA_TRAN[m]);
    assert.deepEqual(maLa, [], `Mã không có trong bảng M0: ${maLa.join(', ')}`);
    // Dòng nào của M0 không có route thì phải ghi rõ "chưa làm"
    const maTrong = Object.keys(MA_TRAN).filter((m) => !MA_TRAN[m].chuaLam && !Object.values(MA_CUA_ROUTE).includes(m));
    assert.deepEqual(maTrong, [], `Dòng M0 không có route nào: ${maTrong.join(', ')}`);
  });

  it('chưa đăng nhập → 401 ở mọi route trừ /login', async () => {
    for (const route of ROUTE_APP.filter((r) => !CONG_KHAI.includes(r))) {
      const res = await goi(route);
      assert.equal(res.status, 401, `${route} → ${res.status}`);
    }
  });

  for (const route of ROUTE_APP.filter((r) => MA_CUA_ROUTE[r])) {
    const ma = MA_CUA_ROUTE[route];
    const { ten, duoc } = MA_TRAN[ma] ?? { ten: '?', duoc: [] };
    it(`${route} · ${ma} ${ten} → được: ${duoc.join(', ')}`, async () => {
      for (const v of VAI_TRO) {
        const res = await goi(route, token[v]);
        if (duoc.includes(v)) {
          assert.ok(![401, 403].includes(res.status) && res.status < 500, `${v} phải được phép — nhận ${res.status}`);
          // Ca phân quyền không được ghi dữ liệu thật: request cố ý sai phải dừng ở 4xx
          if (!route.startsWith('GET ')) assert.ok(res.status >= 400, `${v} ${route} đã ghi dữ liệu (${res.status})`);
        } else {
          assert.equal(res.status, 403, `${v} KHÔNG được phép — nhận ${res.status}`);
        }
      }
    });
  }
});
