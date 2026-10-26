import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import NguoiDung from '../models/NguoiDung.js';
import logger from '../utils/logger.js';
import {
  loginUser,
  registerUser,
  deleteUser,
  toggleUserStatus
} from '../controllers/authController.js';
import { createMockReq, createMockRes } from './helpers/httpMocks.js';

const originalJwtSign = jwt.sign;
const originalFindOne = NguoiDung.findOne;
const originalFind = NguoiDung.find;
const originalCreate = NguoiDung.create;
const originalFindById = NguoiDung.findById;
const originalDeleteOne = NguoiDung.deleteOne;
const originalUpdateOne = NguoiDung.updateOne;
const originalLoggerError = logger.error;

const restoreAuthDeps = () => {
  jwt.sign = originalJwtSign;
  NguoiDung.findOne = originalFindOne;
  NguoiDung.find = originalFind;
  NguoiDung.create = originalCreate;
  NguoiDung.findById = originalFindById;
  NguoiDung.deleteOne = originalDeleteOne;
  NguoiDung.updateOne = originalUpdateOne;
  logger.error = originalLoggerError;
};

test('loginUser tra token khi thong tin hop le', async () => {
  try {
    jwt.sign = () => 'signed-token';
    NguoiDung.findOne = async () => ({
      _id: 'u1',
      maNhanVien: 'NV001',
      hoTen: 'Admin Test',
      email: 'admin@test.local',
      vaiTro: 'ADMIN',
      trangThai: 'HoatDong',
      matchPassword: async (password) => password === '123456'
    });

    const req = createMockReq({
      body: { email: 'admin@test.local', matKhau: '123456' }
    });
    const res = createMockRes();

    await loginUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.token, 'signed-token');
    assert.equal(res.jsonPayload.vaiTro, 'ADMIN');
  } finally {
    restoreAuthDeps();
  }
});

test('loginUser tu choi tai khoan bi khoa', async () => {
  try {
    NguoiDung.findOne = async () => ({
      trangThai: 'TamKhoa',
      matchPassword: async () => true
    });

    const req = createMockReq({
      body: { email: 'locked@test.local', matKhau: '123456' }
    });
    const res = createMockRes();

    await loginUser(req, res);

    assert.equal(res.statusCode, 401);
    assert.match(res.jsonPayload.message, /khóa/i);
  } finally {
    restoreAuthDeps();
  }
});

test('registerUser tao ma nhan vien nho nhat con trong', async () => {
  try {
    NguoiDung.findOne = async () => null;
    NguoiDung.find = async () => [
      { maNhanVien: 'NV001' },
      { maNhanVien: 'NV003' }
    ];
    NguoiDung.create = async (payload) => ({
      _id: 'new-user',
      ...payload
    });

    const req = createMockReq({
      body: {
        hoTen: 'Kho Test',
        email: 'kho@test.local',
        matKhau: '123456',
        vaiTro: 'THU_KHO'
      }
    });
    const res = createMockRes();

    await registerUser(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.jsonPayload.maNhanVien, 'NV002');
  } finally {
    restoreAuthDeps();
  }
});

test('deleteUser chan admin tu xoa chinh minh', async () => {
  try {
    NguoiDung.findById = async () => ({
      _id: { toString: () => 'self-id' }
    });

    const req = createMockReq({
      params: { id: 'self-id' },
      user: { _id: { toString: () => 'self-id' } }
    });
    const res = createMockRes();

    await deleteUser(req, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.jsonPayload.message, /tự xóa/i);
  } finally {
    restoreAuthDeps();
  }
});

test('toggleUserStatus doi trang thai va tra ve ket qua moi', async () => {
  try {
    let updatedFilter = null;
    let updatedPayload = null;
    NguoiDung.findById = async () => ({
      _id: { toString: () => 'user-1' },
      trangThai: 'HoatDong'
    });
    NguoiDung.updateOne = async (filter, payload) => {
      updatedFilter = filter;
      updatedPayload = payload;
    };

    const req = createMockReq({
      params: { id: 'user-1' },
      user: { _id: { toString: () => 'admin-1' } }
    });
    const res = createMockRes();

    await toggleUserStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonPayload.trangThai, 'TamKhoa');
    assert.deepEqual(updatedFilter, { _id: 'user-1' });
    assert.deepEqual(updatedPayload, { $set: { trangThai: 'TamKhoa' } });
  } finally {
    restoreAuthDeps();
  }
});
