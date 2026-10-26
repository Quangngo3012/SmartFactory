import test from 'node:test';
import assert from 'node:assert/strict';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import DinhMucBOM from '../models/DinhMucBOM.js';
import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';
import {
  calculateBOM,
  createKHSX,
  getKHSXList,
  updateKHSXStatus,
  tongHopNhuCauVatTu
} from '../controllers/khsxController.js';
import { createMockReq, createMockRes } from './helpers/httpMocks.js';

const originalHangHoaFindById = HangHoa.findById;
const originalDinhMucBOMFindOne = DinhMucBOM.findOne;
const originalTonKhoFindOne = TonKho.findOne;
const originalTonKhoFind = TonKho.find;
const originalKeHoachCount = KeHoachSanXuat.countDocuments;
const originalKeHoachCreate = KeHoachSanXuat.create;
const originalKeHoachFind = KeHoachSanXuat.find;
const originalKeHoachFindById = KeHoachSanXuat.findById;
const originalLoggerError = logger.error;
const originalLoggerWarn = logger.warn;

const restoreKHSXDeps = () => {
  HangHoa.findById = originalHangHoaFindById;
  DinhMucBOM.findOne = originalDinhMucBOMFindOne;
  TonKho.findOne = originalTonKhoFindOne;
  TonKho.find = originalTonKhoFind;
  KeHoachSanXuat.countDocuments = originalKeHoachCount;
  KeHoachSanXuat.create = originalKeHoachCreate;
  KeHoachSanXuat.find = originalKeHoachFind;
  KeHoachSanXuat.findById = originalKeHoachFindById;
  logger.error = originalLoggerError;
  logger.warn = originalLoggerWarn;
};

test('calculateBOM thieu danhSachThanhPham tra ve 400', async () => {
  try {
    const req = createMockReq({ body: {} });
    const res = createMockRes();
    
    await calculateBOM(req, res);
    
    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /Vui lòng chọn ít nhất một thành phẩm/i);
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM boc tach BOM nhieu cap va tinh ton kho dung', async () => {
  try {
    // HangHoa mock
    HangHoa.findById = async (id) => {
      const mockDB = {
        'TP1': { _id: 'TP1', maHangHoa: 'TP1' },
        'BTP1': { _id: 'BTP1', maHangHoa: 'BTP1' },
        'VT1': { _id: 'VT1', maHangHoa: 'VT1' }
      };
      return mockDB[id];
    };

    // DinhMucBOM mock
    DinhMucBOM.findOne = (query) => {
      // Simulate populate chaining
      return {
        populate: async () => {
          if (query.thanhPhamId === 'TP1') {
            return {
              danhSachVatTu: [
                { vatTuId: { _id: 'BTP1' }, soLuong: 2, haoHut_PhanTram: 0 } // 1 TP1 -> 2 BTP1
              ]
            };
          }
          if (query.thanhPhamId === 'BTP1') {
            return {
              danhSachVatTu: [
                { vatTuId: { _id: 'VT1' }, soLuong: 3, haoHut_PhanTram: 10 } // 1 BTP1 -> 3 VT1 + 10%
              ]
            };
          }
          return null; // VT1 is leaf
        }
      };
    };

    // TonKho mock
    TonKho.findOne = async (query) => {
      if (query.hangHoa === 'VT1') return { soLuong: 20 };
      return { soLuong: 0 };
    };

    // Khong co ke hoach nao dang mo -> khong co vat tu bi giu cho
    KeHoachSanXuat.find = () => ({ select: async () => [] });

    const req = createMockReq({
      body: {
        danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 5 }],
        chiCapMot: false // nổ hết tới NVL gốc
      }
    });
    const res = createMockRes();

    await calculateBOM(req, res);

    assert.equal(res.statusCode, 200);
    const result = res.jsonPayload.bangVatTuCanThiet;
    
    // Yêu cầu: 5 TP1
    // -> Cần 5 * 2 = 10 BTP1
    // -> Cần 10 * 3 * (1 + 0.1) = 33 VT1
    
    const vt1Data = result.find(item => item.vatTu._id === 'VT1');
    assert.ok(vt1Data, 'Phai boc tach duoc den VT1');
    assert.equal(vt1Data.tongCanThiet, 33);
    assert.equal(vt1Data.tonKhoHienTai, 20);
    assert.equal(vt1Data.canMuaThem, 13); // 33 - 20
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM ngan chan circular BOM', async () => {
  try {
    let warnCount = 0;
    logger.warn = (msg) => {
      if (msg.includes('Circular BOM detected')) warnCount++;
    };

    HangHoa.findById = async (id) => ({ _id: id, maHangHoa: id });

    // TP1 -> TP2 -> TP1
    DinhMucBOM.findOne = (query) => {
      return {
        populate: async () => {
          if (query.thanhPhamId === 'TP1') {
            return { danhSachVatTu: [{ vatTuId: { _id: 'TP2' }, soLuong: 1, haoHut_PhanTram: 0 }] };
          }
          if (query.thanhPhamId === 'TP2') {
            return { danhSachVatTu: [{ vatTuId: { _id: 'TP1' }, soLuong: 1, haoHut_PhanTram: 0 }] };
          }
          return null;
        }
      };
    };

    // Prevent any tonkho processing to simplify
    TonKho.findOne = async () => ({ soLuong: 0 });
    KeHoachSanXuat.find = () => ({ select: async () => [] });

    const req = createMockReq({
      body: {
        danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 1 }],
        chiCapMot: false
      }
    });
    const res = createMockRes();

    await calculateBOM(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(warnCount > 0, true, 'Phai bat duoc warning circular BOM');
  } finally {
    restoreKHSXDeps();
  }
});

test('createKHSX luu KHSX moi voi ma tu sinh', async () => {
  try {
    KeHoachSanXuat.countDocuments = async () => 5; // -> ma la KHSX-006
    KeHoachSanXuat.create = async (payload) => ({ _id: 'new-khsx', ...payload });
    // createKHSX tu boc tach hai cap khi luu → TP1 la la (khong co BOM)
    HangHoa.findById = async (id) => ({ _id: id, maHangHoa: id, donViTinh: 'Cái' });
    DinhMucBOM.findOne = () => ({ populate: async () => null });

    const req = createMockReq({
      user: { _id: 'user1' },
      body: {
        toSanXuat: 'Tổ 1',
        danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 10 }],
        bangVatTuCanThiet: [{ vatTu: { _id: 'VT1' }, tongCanThiet: 10, tonKhoHienTai: 0, canMuaThem: 10 }],
        trangThai: 'DANG_LAP'
      }
    });
    const res = createMockRes();

    await createKHSX(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.jsonPayload.maKeHoach, 'KHSX-006');
    assert.equal(res.jsonPayload.nguoiLap, 'user1');
  } finally {
    restoreKHSXDeps();
  }
});

test('updateKHSXStatus cap nhat trang thai va gan nguoiDuyet', async () => {
  try {
    const mockKHSX = {
      _id: 'kh1',
      trangThai: 'DANG_LAP',
      async save() { return this; }
    };
    KeHoachSanXuat.findById = async () => mockKHSX;

    const req = createMockReq({
      user: { _id: 'admin1' },
      params: { id: 'kh1' },
      body: { trangThai: 'DA_DUYET' }
    });
    const res = createMockRes();

    await updateKHSXStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.trangThai, 'DA_DUYET');
    assert.equal(res.jsonPayload.nguoiDuyet, 'admin1');
    assert.ok(res.jsonPayload.ngayDuyet, 'Phai gan ngayDuyet');
  } finally {
    restoreKHSXDeps();
  }
});

test('getKHSXList tra ve danh sach co populate', async () => {
  try {
    KeHoachSanXuat.find = () => ({
      populate: () => ({
        populate: () => ({
          populate: () => ({
            sort: async () => [{ _id: 'kh1', maKeHoach: 'KHSX-001' }]
          })
        })
      })
    });

    const req = createMockReq();
    const res = createMockRes();

    await getKHSXList(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.jsonPayload, [{ _id: 'kh1', maKeHoach: 'KHSX-001' }]);
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM tru vat tu da bi ke hoach khac giu cho', async () => {
  try {
    HangHoa.findById = async (id) => ({ _id: id, maHangHoa: id, donViTinh: 'Cái' });
    DinhMucBOM.findOne = () => ({ populate: async () => null }); // VT1 la la cuoi
    TonKho.findOne = async () => ({ soLuong: 600 });

    // Mot ke hoach khac dang mo da giu cho 500 VT1
    KeHoachSanXuat.find = () => ({
      select: async () => [
        { bangVatTuCanThiet: [{ vatTu: 'VT1', tongCanThiet: 500 }] },
      ],
    });

    const req = createMockReq({
      body: { danhSachThanhPham: [{ thanhPhamId: 'VT1', soLuong: 500 }], chiCapMot: false },
    });
    const res = createMockRes();

    await calculateBOM(req, res);

    assert.equal(res.statusCode, 200);
    const vt1 = res.jsonPayload.bangVatTuCanThiet.find((i) => i.vatTu._id === 'VT1');
    assert.ok(vt1, 'Phai co dong VT1');
    assert.equal(vt1.tonVatLy, 600, 'Ton vat ly van la 600');
    assert.equal(vt1.daCamKet, 500, 'Phai thay 500 da bi giu cho');
    assert.equal(vt1.tonKhaDung, 100, 'Kha dung chi con 100');
    // Neu chi nhin ton vat ly (600) se bao "du". Phai bao thieu 400.
    assert.equal(vt1.canMuaThem, 400, 'Phai canh bao thieu 400');
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM khong lam tron len o tung nhanh voi vat tu dung chung', async () => {
  try {
    // 3 thanh pham khac nhau, moi cai can 0.4 Met cung mot loai vai
    HangHoa.findById = async (id) => ({
      _id: id, maHangHoa: id,
      donViTinh: id === 'VAI' ? 'Met' : 'Cái',
    });
    DinhMucBOM.findOne = (query) => ({
      populate: async () => {
        if (['TP1', 'TP2', 'TP3'].includes(query.thanhPhamId)) {
          return { danhSachVatTu: [{ vatTuId: { _id: 'VAI' }, soLuong: 0.4, haoHut_PhanTram: 0 }] };
        }
        return null;
      },
    });
    TonKho.findOne = async () => ({ soLuong: 0 });
    KeHoachSanXuat.find = () => ({ select: async () => [] });

    const req = createMockReq({
      body: {
        danhSachThanhPham: [
          { thanhPhamId: 'TP1', soLuong: 1 },
          { thanhPhamId: 'TP2', soLuong: 1 },
          { thanhPhamId: 'TP3', soLuong: 1 },
        ],
        chiCapMot: false,
      },
    });
    const res = createMockRes();

    await calculateBOM(req, res);

    const vai = res.jsonPayload.bangVatTuCanThiet.find((i) => i.vatTu._id === 'VAI');
    assert.ok(vai, 'Phai gop 3 nhanh thanh 1 dong');
    // Dung: 0.4 x 3 = 1.2 Met. Sai (lam tron tung nhanh): ceil(0.4) x 3 = 3 Met
    assert.equal(vai.tongCanThiet, 1.2, 'Met KHONG duoc lam tron len');
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM van lam tron len voi don vi roi rac (Cai)', async () => {
  try {
    HangHoa.findById = async (id) => ({ _id: id, maHangHoa: id, donViTinh: 'Cái' });
    DinhMucBOM.findOne = (query) => ({
      populate: async () => {
        if (query.thanhPhamId === 'TP1') {
          return { danhSachVatTu: [{ vatTuId: { _id: 'OC' }, soLuong: 2.5, haoHut_PhanTram: 0 }] };
        }
        return null;
      },
    });
    TonKho.findOne = async () => ({ soLuong: 0 });
    KeHoachSanXuat.find = () => ({ select: async () => [] });

    const req = createMockReq({
      body: { danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 1 }], chiCapMot: false },
    });
    const res = createMockRes();

    await calculateBOM(req, res);

    const oc = res.jsonPayload.bangVatTuCanThiet.find((i) => i.vatTu._id === 'OC');
    assert.equal(oc.tongCanThiet, 3, 'Khong the mua 2.5 cai oc -> lam tron len 3');
  } finally {
    restoreKHSXDeps();
  }
});

// ── "Đã cam kết" phải cộng trên bảng CÙNG CẤP bóc tách (sửa lỗi 2026-10-05) ─────────────
// BOM 2 cấp dùng chung keo:  TP1 → PHOI1 → 4 kg KEO (+2%)  ;  TP2 → PHOI2 → 3 kg KEO
const mockBOMHaiCap = () => {
  HangHoa.findById = async (id) => ({ _id: id, maHangHoa: id, donViTinh: id === 'KEO' ? 'kg' : 'Cái' });
  DinhMucBOM.findOne = (query) => ({
    populate: async () => ({
      TP1: { danhSachVatTu: [{ vatTuId: { _id: 'PHOI1' }, soLuong: 1, haoHut_PhanTram: 0 }] },
      PHOI1: { danhSachVatTu: [{ vatTuId: { _id: 'KEO' }, soLuong: 4, haoHut_PhanTram: 2 }] },
      TP2: { danhSachVatTu: [{ vatTuId: { _id: 'PHOI2' }, soLuong: 1, haoHut_PhanTram: 0 }] },
      PHOI2: { danhSachVatTu: [{ vatTuId: { _id: 'KEO' }, soLuong: 3, haoHut_PhanTram: 0 }] },
    }[query.thanhPhamId] || null),
  });
};

// KH A (đã duyệt) được lập ở chế độ "chỉ cấp 1" → bảng hiển thị chỉ có PHOI1, KHÔNG có keo
const keHoachA = {
  maKeHoach: 'KH-A',
  bangVatTuCanThiet: [{ vatTu: 'PHOI1', tongCanThiet: 100 }],
  nhuCauCap1: [{ vatTu: 'PHOI1', tongCanThiet: 100 }],
  nhuCauNVLGoc: [{ vatTu: 'KEO', tongCanThiet: 408 }], // 100 × 4 × 1,02
};

test('calculateBOM no het: tru keo da giu cho du KH khac lap o che do cap 1', async () => {
  try {
    mockBOMHaiCap();
    TonKho.findOne = async (q) => ({ soLuong: q.hangHoa === 'KEO' ? 500 : 0 });
    KeHoachSanXuat.find = () => ({ select: async () => [keHoachA] });

    const req = createMockReq({ body: { danhSachThanhPham: [{ thanhPhamId: 'TP2', soLuong: 60 }], chiCapMot: false } });
    const res = createMockRes();
    await calculateBOM(req, res);

    const keo = res.jsonPayload.bangVatTuCanThiet.find((i) => i.vatTu._id === 'KEO');
    assert.equal(keo.tongCanThiet, 180);
    // Lỗi cũ: cộng bangVatTuCanThiet của KH A (chỉ có PHOI1) → daCamKet keo = 0 → báo ĐỦ
    assert.equal(keo.daCamKet, 408, 'Keo lam phoi cho KH A phai bi tinh la da giu cho');
    assert.equal(keo.tonKhaDung, 92);
    assert.equal(keo.canMuaThem, 88);
  } finally {
    restoreKHSXDeps();
  }
});

test('calculateBOM cap 1: tru phoi da giu cho theo bang nhuCauCap1', async () => {
  try {
    mockBOMHaiCap();
    TonKho.findOne = async (q) => ({ soLuong: q.hangHoa === 'PHOI1' ? 120 : 0 });
    KeHoachSanXuat.find = () => ({ select: async () => [keHoachA] });

    const req = createMockReq({ body: { danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 50 }], chiCapMot: true } });
    const res = createMockRes();
    await calculateBOM(req, res);

    const phoi = res.jsonPayload.bangVatTuCanThiet.find((i) => i.vatTu._id === 'PHOI1');
    assert.equal(phoi.daCamKet, 100);
    assert.equal(phoi.canMuaThem, 30); // cần 50, khả dụng 120 − 100 = 20
    assert.equal(res.jsonPayload.bangVatTuCanThiet.some((i) => i.vatTu._id === 'KEO'), false, 'Che do cap 1 khong no toi keo');
  } finally {
    restoreKHSXDeps();
  }
});

test('createKHSX tu boc tach hai cap, khong phu thuoc bang client gui len', async () => {
  try {
    mockBOMHaiCap();
    KeHoachSanXuat.countDocuments = async () => 0;
    KeHoachSanXuat.create = async (payload) => ({ _id: 'kh-moi', ...payload });

    const req = createMockReq({
      user: { _id: 'user1' },
      body: {
        toSanXuat: 'Tổ May',
        danhSachThanhPham: [{ thanhPhamId: 'TP1', soLuong: 100 }],
        // client đang xem chế độ cấp 1 → chỉ gửi PHOI1
        bangVatTuCanThiet: [{ vatTu: { _id: 'PHOI1' }, tongCanThiet: 100, tonKhoHienTai: 0, canMuaThem: 100 }],
      },
    });
    const res = createMockRes();
    await createKHSX(req, res);

    assert.equal(res.statusCode, 201);
    assert.deepEqual(res.jsonPayload.nhuCauCap1, [{ vatTu: 'PHOI1', tongCanThiet: 100 }]);
    assert.deepEqual(res.jsonPayload.nhuCauNVLGoc, [{ vatTu: 'KEO', tongCanThiet: 408 }]);
  } finally {
    restoreKHSXDeps();
  }
});

test('updateKHSXStatus bo sung bang hai cap cho KH cu khi mo ke hoach', async () => {
  try {
    mockBOMHaiCap();
    const khCu = {
      _id: 'kh-cu', trangThai: 'DANG_LAP',
      danhSachThanhPham: [{ thanhPham: 'TP2', soLuongSanXuat: 10 }],
      nhuCauCap1: [], nhuCauNVLGoc: [],
      async save() { return this; },
    };
    KeHoachSanXuat.findById = async () => khCu;

    const req = createMockReq({ user: { _id: 'u1' }, params: { id: 'kh-cu' }, body: { trangThai: 'CHO_DUYET' } });
    const res = createMockRes();
    await updateKHSXStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(khCu.nhuCauNVLGoc, [{ vatTu: 'KEO', tongCanThiet: 30 }]);
    assert.deepEqual(khCu.nhuCauCap1, [{ vatTu: 'PHOI2', tongCanThiet: 10 }]);
  } finally {
    restoreKHSXDeps();
  }
});

test('tongHopNhuCauVatTu mac dinh gop theo NVL goc, KH cu chua co bang thi dung bang cu', async () => {
  try {
    const KEO = { _id: 'KEO', maHangHoa: 'KEO', donViTinh: 'kg' };
    const PHOI1 = { _id: 'PHOI1', maHangHoa: 'PHOI1', donViTinh: 'Cái' };
    const keHoachs = [
      { _id: 'a', maKeHoach: 'KH-A', ngayLap: '2026-10-01', bangVatTuCanThiet: [{ vatTu: PHOI1, tongCanThiet: 100 }],
        nhuCauCap1: [{ vatTu: PHOI1, tongCanThiet: 100 }], nhuCauNVLGoc: [{ vatTu: KEO, tongCanThiet: 408 }] },
      { _id: 'b', maKeHoach: 'KH-B', ngayLap: '2026-10-02', bangVatTuCanThiet: [{ vatTu: KEO, tongCanThiet: 180 }],
        nhuCauCap1: [], nhuCauNVLGoc: [] }, // KH cũ
    ];
    const chain = { populate() { return chain; }, select: async () => keHoachs };
    KeHoachSanXuat.find = () => chain;
    TonKho.find = () => ({ select: async () => [{ hangHoa: 'KEO', soLuong: 500 }] });

    const req = createMockReq({ query: {} });
    const res = createMockRes();
    await tongHopNhuCauVatTu(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.cap, 'NVL_GOC');
    assert.equal(res.jsonPayload.danhSach.length, 1, 'Chi con dong KEO, khong lan PHOI1');
    const keo = res.jsonPayload.danhSach[0];
    assert.equal(keo.tongCanThiet, 588);
    assert.equal(keo.conThieu, 88);
  } finally {
    restoreKHSXDeps();
  }
});
