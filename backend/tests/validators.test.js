import test from 'node:test';
import assert from 'node:assert/strict';
import { loginValidator, registerValidator } from '../validators/authValidators.js';
import { phieuNhapXuatValidator } from '../validators/phieuNhapXuatValidator.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createMockReq, createMockRes, createNextSpy } from './helpers/httpMocks.js';

const runValidators = async (validators, req) => {
  for (const validator of validators) {
    await validator.run(req);
  }
};

const expectValidationPass = async (validators, reqData) => {
  const req = createMockReq(reqData);
  const res = createMockRes();
  const next = createNextSpy();

  await runValidators(validators, req);
  validateRequest(req, res, next);

  assert.equal(next.called, true);
  assert.equal(res.jsonPayload, null);
};

const expectValidationFail = async (validators, reqData) => {
  const req = createMockReq(reqData);
  const res = createMockRes();
  const next = createNextSpy();

  await runValidators(validators, req);
  validateRequest(req, res, next);

  assert.equal(next.called, false);
  assert.equal(res.statusCode, 400);
  assert.equal(Array.isArray(res.jsonPayload.errors), true);
  return res.jsonPayload.errors;
};

test('loginValidator chap nhan email hop le va mat khau toi thieu 6 ky tu', async () => {
  await expectValidationPass(loginValidator, {
    body: {
      email: 'tester@example.com',
      matKhau: '123456'
    }
  });
});

test('registerValidator tu choi vai tro khong hop le', async () => {
  const errors = await expectValidationFail(registerValidator, {
    body: {
      hoTen: 'User Test',
      email: 'tester@example.com',
      matKhau: '123456',
      vaiTro: 'CEO'
    }
  });

  assert.equal(errors.some((error) => error.path === 'vaiTro'), true);
});

test('phieuNhapXuatValidator chap nhan enum moi va so luong 0.001', async () => {
  await expectValidationPass(phieuNhapXuatValidator, {
    body: {
      loaiPhieu: 'NHAP_MUA',
      phieuThamChieu: 'UT-001',
      ghiChu: 'unit test',
      danhSachHang: [
        {
          hangHoa: '507f1f77bcf86cd799439011',
          soLuong: 0.001,
          donGia: 15000
        }
      ]
    }
  });
});

test('phieuNhapXuatValidator tu choi NHAP_MUA khong co don gia', async () => {
  const errors = await expectValidationFail(phieuNhapXuatValidator, {
    body: {
      loaiPhieu: 'NHAP_MUA',
      danhSachHang: [
        {
          hangHoa: '507f1f77bcf86cd799439011',
          soLuong: 5,
          donGia: 0
        }
      ]
    }
  });

  assert.equal(errors.some((error) => error.path === 'danhSachHang[0].donGia'), true);
});

test('phieuNhapXuatValidator van cho phep xuat khong co don gia', async () => {
  await expectValidationPass(phieuNhapXuatValidator, {
    body: {
      loaiPhieu: 'XUAT_SAN_XUAT',
      danhSachHang: [
        {
          hangHoa: '507f1f77bcf86cd799439011',
          soLuong: 5
        }
      ]
    }
  });
});

test('phieuNhapXuatValidator tu choi enum cu khong con duoc dung', async () => {
  const errors = await expectValidationFail(phieuNhapXuatValidator, {
    body: {
      loaiPhieu: 'NHAP_KHO',
      danhSachHang: [
        {
          hangHoa: '507f1f77bcf86cd799439011',
          soLuong: 1
        }
      ]
    }
  });

  assert.equal(errors.some((error) => error.path === 'loaiPhieu'), true);
});

test('phieuNhapXuatValidator tu choi so luong nho hon 0.001', async () => {
  const errors = await expectValidationFail(phieuNhapXuatValidator, {
    body: {
      loaiPhieu: 'XUAT_SAN_XUAT',
      danhSachHang: [
        {
          hangHoa: '507f1f77bcf86cd799439011',
          soLuong: 0.0009
        }
      ]
    }
  });

  assert.equal(errors.some((error) => error.path === 'danhSachHang[0].soLuong'), true);
});
