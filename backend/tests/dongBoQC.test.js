import test from 'node:test';
import assert from 'node:assert/strict';
import LenhSanXuat from '../models/LenhSanXuat.js';
import KiemTraChatLuong from '../models/KiemTraChatLuong.js';
import { dongBoKetQuaQC } from '../utils/dongBoQC.js';

const originalFindById = LenhSanXuat.findById;
const originalFind = KiemTraChatLuong.find;

const khoiPhuc = () => {
  LenhSanXuat.findById = originalFindById;
  KiemTraChatLuong.find = originalFind;
};

// Giả lập 1 lệnh: 30 cái ghế, tổ SX đã báo làm đủ 30
const taoLenhGia = (soLuongDaLam = 30) => ({
  _id: 'lenh1',
  trangThai: 'CHO_QC',
  danhSachSanPham: [
    { sanPham: 'GHE', soLuongYeuCau: 30, soLuongDaLam, soLuongDat: 0, soLuongHuy: 0, soLuongSuaLai: 0 },
  ],
  async save() { return this; },
});

const gaMockQC = (dongs) => {
  KiemTraChatLuong.find = () => ({ select: async () => dongs });
};

test('QC pass 25/30 -> lenh CHUA hoan thanh, van CHO_QC', async () => {
  try {
    const lenh = taoLenhGia();
    LenhSanXuat.findById = async () => lenh;
    // 25 dat, 5 phai sua lai
    gaMockQC([{ danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 25, soLuongSuaLai: 5, soLuongHuy: 0 }] }]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.danhSachSanPham[0].soLuongDat, 25);
    assert.equal(kq.danhSachSanPham[0].soLuongSuaLai, 5);
    assert.equal(kq.trangThai, 'CHO_QC', 'Con 5 cai chua co ket luan cuoi -> chua duoc hoan thanh');
  } finally { khoiPhuc(); }
});

test('Sau khi sua lai va kiem lan 2 -> lenh HOAN_THANH, khong dem trung', async () => {
  try {
    const lenh = taoLenhGia();
    LenhSanXuat.findById = async () => lenh;
    // Phieu 1: 25 dat + 5 sua lai. Phieu 2 (kiem lai sau khi sua): 5 dat
    gaMockQC([
      { danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 25, soLuongSuaLai: 5, soLuongHuy: 0 }] },
      { danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 5, soLuongSuaLai: 0, soLuongHuy: 0 }] },
    ]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.danhSachSanPham[0].soLuongDat, 30, 'Tong dat = 30, khong vuot so da lam');
    assert.equal(kq.trangThai, 'HOAN_THANH');
  } finally { khoiPhuc(); }
});

test('5 cai huy han -> lenh HOAN_THANH nhung chi 25 dat', async () => {
  try {
    const lenh = taoLenhGia();
    LenhSanXuat.findById = async () => lenh;
    gaMockQC([{ danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 25, soLuongSuaLai: 0, soLuongHuy: 5 }] }]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.danhSachSanPham[0].soLuongDat, 25);
    assert.equal(kq.danhSachSanPham[0].soLuongHuy, 5);
    assert.equal(kq.trangThai, 'HOAN_THANH', '30 cai deu da co ket luan cuoi (25 dat + 5 huy)');
  } finally { khoiPhuc(); }
});

test('Chua co phieu QC nao -> lenh van CHO_QC, khong tu hoan thanh', async () => {
  try {
    const lenh = taoLenhGia();
    LenhSanXuat.findById = async () => lenh;
    gaMockQC([]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.danhSachSanPham[0].soLuongDat, 0);
    assert.equal(kq.trangThai, 'CHO_QC', 'Lam du so nhung chua kiem -> khong duoc hoan thanh');
  } finally { khoiPhuc(); }
});

test('To SX moi lam 20/30 -> DANG_THUC_HIEN du QC da duyet het 20', async () => {
  try {
    const lenh = taoLenhGia(20);
    LenhSanXuat.findById = async () => lenh;
    gaMockQC([{ danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 20, soLuongSuaLai: 0, soLuongHuy: 0 }] }]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.trangThai, 'DANG_THUC_HIEN', 'Chua lam du so yeu cau');
  } finally { khoiPhuc(); }
});

test('Ket qua QC khong duoc vuot qua so da lam', async () => {
  try {
    const lenh = taoLenhGia(30);
    LenhSanXuat.findById = async () => lenh;
    // QC lo nhap 40 dat cho lenh chi lam 30
    gaMockQC([{ danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 40, soLuongSuaLai: 0, soLuongHuy: 0 }] }]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.danhSachSanPham[0].soLuongDat, 30, 'Bi chan o muc da lam');
  } finally { khoiPhuc(); }
});

test('Lenh DA_HUY thi khong dong bo', async () => {
  try {
    const lenh = { ...taoLenhGia(), trangThai: 'DA_HUY', async save() { return this; } };
    LenhSanXuat.findById = async () => lenh;
    gaMockQC([{ danhSachKiemTra: [{ hangHoa: 'GHE', soLuongDat: 30, soLuongSuaLai: 0, soLuongHuy: 0 }] }]);

    const kq = await dongBoKetQuaQC('lenh1');

    assert.equal(kq.trangThai, 'DA_HUY');
    assert.equal(kq.danhSachSanPham[0].soLuongDat, 0, 'Khong dung toi lenh da huy');
  } finally { khoiPhuc(); }
});
