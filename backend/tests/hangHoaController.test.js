import test from 'node:test';
import assert from 'node:assert/strict';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';
import {
  getDanhSachHangHoa,
  taoHangHoa,
  capNhatHangHoa,
  xoaHangHoa
} from '../controllers/hangHoaController.js';
import { createMockReq, createMockRes } from './helpers/httpMocks.js';

const originalFind = HangHoa.find;
const originalFindOne = HangHoa.findOne;
const originalCreate = HangHoa.create;
const originalFindById = HangHoa.findById;
const originalDeleteOne = HangHoa.deleteOne;
const originalLoggerError = logger.error;

const restoreHangHoaDeps = () => {
  HangHoa.find = originalFind;
  HangHoa.findOne = originalFindOne;
  HangHoa.create = originalCreate;
  HangHoa.findById = originalFindById;
  HangHoa.deleteOne = originalDeleteOne;
  logger.error = originalLoggerError;
};

test('getDanhSachHangHoa truyen keyword va loaiHangHoa vao query', async () => {
  try {
    let receivedQuery = null;
    HangHoa.find = (query) => {
      receivedQuery = query;
      return {
        sort: async () => [{ maHangHoa: 'VT001' }]
      };
    };

    const req = createMockReq({
      query: { keyword: 'goi', loaiHangHoa: 'THANH_PHAM' }
    });
    const res = createMockRes();

    await getDanhSachHangHoa(req, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.jsonPayload, [{ maHangHoa: 'VT001' }]);
    assert.equal(receivedQuery.loaiHangHoa, 'THANH_PHAM');
    assert.equal(Array.isArray(receivedQuery.$or), true);
  } finally {
    restoreHangHoaDeps();
  }
});

test('taoHangHoa tu choi ma hang hoa trung', async () => {
  try {
    HangHoa.findOne = async () => ({ _id: 'existing' });

    const req = createMockReq({
      body: {
        maHangHoa: 'VT001',
        tenHangHoa: 'Vat tu',
        loaiHangHoa: 'VAT_TU',
        donViTinh: 'kg'
      }
    });
    const res = createMockRes();

    await taoHangHoa(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /tồn tại/i);
  } finally {
    restoreHangHoaDeps();
  }
});

test('taoHangHoa tao moi thanh cong khi ma chua ton tai', async () => {
  try {
    HangHoa.findOne = async () => null;
    HangHoa.create = async (payload) => ({ _id: 'new-hh', ...payload });

    const req = createMockReq({
      body: {
        maHangHoa: 'VT002',
        tenHangHoa: 'Vat tu moi',
        loaiHangHoa: 'VAT_TU',
        donViTinh: 'kg',
        quyCach: 'UAT'
      }
    });
    const res = createMockRes();

    await taoHangHoa(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.jsonPayload.maHangHoa, 'VT002');
  } finally {
    restoreHangHoaDeps();
  }
});

test('capNhatHangHoa cap nhat quyCach va ten hang hoa', async () => {
  try {
    const entity = {
      tenHangHoa: 'Cu',
      loaiHangHoa: 'VAT_TU',
      donViTinh: 'kg',
      quyCach: 'Cu',
      async save() {
        return this;
      }
    };
    HangHoa.findById = async () => entity;

    const req = createMockReq({
      params: { id: '507f1f77bcf86cd799439011' },
      body: {
        tenHangHoa: 'Moi',
        quyCach: 'Moi'
      }
    });
    const res = createMockRes();

    await capNhatHangHoa(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.tenHangHoa, 'Moi');
    assert.equal(res.jsonPayload.quyCach, 'Moi');
  } finally {
    restoreHangHoaDeps();
  }
});

test('xoaHangHoa tra 404 khi khong tim thay ban ghi', async () => {
  try {
    HangHoa.findById = async () => null;

    const req = createMockReq({
      params: { id: '507f1f77bcf86cd799439011' }
    });
    const res = createMockRes();

    await xoaHangHoa(req, res);

    assert.equal(res.statusCode, 404);
    assert.match(res.jsonPayload.message, /Không tìm thấy|KhÃ´ng tÃ¬m tháº¥y/i);
  } finally {
    restoreHangHoaDeps();
  }
});
