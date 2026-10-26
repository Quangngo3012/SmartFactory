import test from 'node:test';
import assert from 'node:assert/strict';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import logger from '../utils/logger.js';
import {
  getDanhSachKiemDinh,
  createPhieuKiemDinh,
  updatePhieuKiemDinh
} from '../controllers/qaqcController.js';
import { createMockReq, createMockRes } from './helpers/httpMocks.js';

const originalKiemTraCount = KiemTraChatLuong.countDocuments;
const originalKiemTraCreate = KiemTraChatLuong.create;
const originalKiemTraFind = KiemTraChatLuong.find;
const originalKiemTraFindById = KiemTraChatLuong.findById;
const originalLoggerError = logger.error;

const restoreQaqcDeps = () => {
  KiemTraChatLuong.countDocuments = originalKiemTraCount;
  KiemTraChatLuong.create = originalKiemTraCreate;
  KiemTraChatLuong.find = originalKiemTraFind;
  KiemTraChatLuong.findById = originalKiemTraFindById;
  logger.error = originalLoggerError;
};

test('createPhieuKiemDinh tu choi neu khong co danhSachKiemTra', async () => {
  try {
    const req = createMockReq({
      body: { loaiKiemDinh: 'DAU_VAO' } // thieu danhSachKiemTra
    });
    const res = createMockRes();

    await createPhieuKiemDinh(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /không được để trống/i);
  } finally {
    restoreQaqcDeps();
  }
});

test('createPhieuKiemDinh tao phieu thanh cong voi ma tu sinh', async () => {
  try {
    KiemTraChatLuong.countDocuments = async () => 2; // se sinh ra QC-003
    KiemTraChatLuong.create = async (payload) => ({ _id: 'qc1', ...payload });

    const req = createMockReq({
      user: { _id: 'qa1' },
      body: {
        loaiKiemDinh: 'DAU_VAO',
        // soLuongDat la truong BAT BUOC theo createQaqcValidator
        danhSachKiemTra: [{ hangHoa: 'hh1', soLuongKiemTra: 10, soLuongDat: 10 }],
        ketQua: 'DAT'
      }
    });
    const res = createMockRes();

    await createPhieuKiemDinh(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.jsonPayload.maKiemTra, 'QC-003');
    assert.equal(res.jsonPayload.nguoiKiem, 'qa1');
  } finally {
    restoreQaqcDeps();
  }
});

test('updatePhieuKiemDinh tra ve 404 neu khong tim thay phieu', async () => {
  try {
    KiemTraChatLuong.findById = async () => null;

    const req = createMockReq({
      params: { id: 'invalid' },
      body: { ketQua: 'KHONG_DAT' }
    });
    const res = createMockRes();

    await updatePhieuKiemDinh(req, res);

    assert.equal(res.statusCode, 404);
    assert.match(res.jsonPayload.message, /Không tìm thấy/i);
  } finally {
    restoreQaqcDeps();
  }
});

test('updatePhieuKiemDinh cap nhat thanh cong ket qua', async () => {
  try {
    const mockPhieu = {
      _id: 'qc1',
      ketQua: 'DAT',
      async save() { return this; }
    };
    KiemTraChatLuong.findById = async () => mockPhieu;

    const req = createMockReq({
      params: { id: 'qc1' },
      body: { ketQua: 'KHONG_DAT', ghiChu: 'San pham loi' }
    });
    const res = createMockRes();

    await updatePhieuKiemDinh(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.ketQua, 'KHONG_DAT');
    assert.equal(res.jsonPayload.ghiChu, 'San pham loi');
  } finally {
    restoreQaqcDeps();
  }
});

test('getDanhSachKiemDinh tra ve danh sach co populate', async () => {
  try {
    // Controller goi .populate(POPULATE_QAQC) MOT lan voi mang, roi .sort()
    KiemTraChatLuong.find = () => ({
      populate: () => ({
        sort: async () => [{ _id: 'qc1', maKiemTra: 'QC-001' }]
      })
    });

    const req = createMockReq();
    const res = createMockRes();

    await getDanhSachKiemDinh(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.jsonPayload, [{ _id: 'qc1', maKiemTra: 'QC-001' }]);
  } finally {
    restoreQaqcDeps();
  }
});
