import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import TheKho from '../models/TheKho.js';
import logger from '../utils/logger.js';
import {
  createPhieu,
  getPhieuList,
  getPhieuChiTiet
} from '../controllers/phieuNhapXuatController.js';
import { createMockReq, createMockRes } from './helpers/httpMocks.js';

const originalPhieuCount = PhieuNhapXuat.countDocuments;
const originalPhieuCreate = PhieuNhapXuat.create;
const originalPhieuFind = PhieuNhapXuat.find;
const originalPhieuFindById = PhieuNhapXuat.findById;
const originalTonKhoFindOne = TonKho.findOne;
const originalTonKhoCreate = TonKho.create;
const originalHangHoaFindById = HangHoa.findById;
const originalTheKhoInsertMany = TheKho.insertMany;
const originalStartSession = mongoose.startSession;
const originalLoggerError = logger.error;

const restorePnxDeps = () => {
  PhieuNhapXuat.countDocuments = originalPhieuCount;
  PhieuNhapXuat.create = originalPhieuCreate;
  PhieuNhapXuat.find = originalPhieuFind;
  PhieuNhapXuat.findById = originalPhieuFindById;
  TonKho.findOne = originalTonKhoFindOne;
  TonKho.create = originalTonKhoCreate;
  HangHoa.findById = originalHangHoaFindById;
  TheKho.insertMany = originalTheKhoInsertMany;
  mongoose.startSession = originalStartSession;
  logger.error = originalLoggerError;
};

// Setup mock for Mongoose Transaction
const setupMongooseTransactionMock = () => {
  const sessionMock = {
    startTransaction: () => {},
    commitTransaction: async () => {},
    abortTransaction: async () => {},
    endSession: () => {}
  };
  mongoose.startSession = async () => sessionMock;
  return sessionMock;
};

test('createPhieu tu choi neu thieu danh sach hang', async () => {
  try {
    setupMongooseTransactionMock();
    const req = createMockReq({ body: { loaiPhieu: 'NHAP_KHO' } });
    const res = createMockRes();

    await createPhieu(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /Danh sách hàng hoá không được để trống/i);
  } finally {
    restorePnxDeps();
  }
});

test('createPhieu chan xuat am ton kho', async () => {
  try {
    setupMongooseTransactionMock();

    PhieuNhapXuat.countDocuments = () => ({ session: async () => 1 });
    PhieuNhapXuat.create = async () => [{ _id: 'pnx1', ngayThucHien: new Date() }];

    HangHoa.findById = () => ({ session: async () => ({ _id: 'hh1', maHangHoa: 'HH1', tenHangHoa: 'Test' }) });
    
    // Ton kho hien tai chi co 5
    TonKho.findOne = () => ({ session: async () => ({ soLuong: 5 }) });

    const req = createMockReq({
      user: { _id: 'user1' },
      body: {
        loaiPhieu: 'XUAT_KHO',
        danhSachHang: [{ hangHoa: 'hh1', soLuong: 10 }] // Xuat 10 > 5
      }
    });
    const res = createMockRes();

    await createPhieu(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /không đủ tồn kho/i);
  } finally {
    restorePnxDeps();
  }
});

test('createPhieu tao phieu nhap thanh cong va ghi the kho', async () => {
  try {
    const sessionMock = setupMongooseTransactionMock();
    let commitCalled = false;
    sessionMock.commitTransaction = async () => { commitCalled = true; };

    PhieuNhapXuat.countDocuments = () => ({ session: async () => 0 }); // phieu PN-0001
    PhieuNhapXuat.create = async () => [{ _id: 'pnx1', ngayThucHien: new Date() }];

    HangHoa.findById = () => ({ session: async () => ({ _id: 'hh1', maHangHoa: 'HH1', tenHangHoa: 'Test' }) });
    
    // Ton kho hien tai la 5, can luu de cap nhat ton = 5 + 10 = 15
    let savedTonKho = null;
    TonKho.findOne = () => ({ 
      session: async () => ({ 
        soLuong: 5,
        save: async () => { savedTonKho = true; }
      }) 
    });

    let insertedTheKho = null;
    TheKho.insertMany = async (entries) => { insertedTheKho = entries; };

    const req = createMockReq({
      user: { _id: 'user1' },
      body: {
        loaiPhieu: 'NHAP_MUA',
        danhSachHang: [{ hangHoa: 'hh1', soLuong: 10 }]
      }
    });
    const res = createMockRes();

    await createPhieu(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(commitCalled, true, 'Phai goi commitTransaction');
    assert.equal(savedTonKho, true, 'Phai luu TonKho moi');
    assert.ok(insertedTheKho, 'Phai insert TheKho');
    assert.equal(insertedTheKho[0].tonSau, 15, 'Ton sau phai la 15');
    assert.equal(insertedTheKho[0].loaiGiaoDich, 'NHAP');
  } finally {
    restorePnxDeps();
  }
});
