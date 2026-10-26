import test from 'node:test';
import assert from 'node:assert/strict';
import { admin, authorizeRoles } from '../middleware/authMiddleware.js';
import { createMockReq, createMockRes, createNextSpy } from './helpers/httpMocks.js';

test('admin cho phep ADMIN di tiep', () => {
  const req = createMockReq({ user: { vaiTro: 'ADMIN' } });
  const res = createMockRes();
  const next = createNextSpy();

  admin(req, res, next);

  assert.equal(next.called, true);
  assert.equal(res.statusCode, 200);
  assert.equal(res.jsonPayload, null);
});

test('admin chan role khac ADMIN', () => {
  const req = createMockReq({ user: { vaiTro: 'THU_KHO' } });
  const res = createMockRes();
  const next = createNextSpy();

  admin(req, res, next);

  assert.equal(next.called, false);
  assert.equal(res.statusCode, 403);
  assert.match(res.jsonPayload.message, /Admin/i);
});

test('authorizeRoles cho phep role hop le', () => {
  const middleware = authorizeRoles('ADMIN', 'QA_QC');
  const req = createMockReq({ user: { vaiTro: 'QA_QC' } });
  const res = createMockRes();
  const next = createNextSpy();

  middleware(req, res, next);

  assert.equal(next.called, true);
  assert.equal(res.jsonPayload, null);
});

test('authorizeRoles chan role khong nam trong whitelist', () => {
  const middleware = authorizeRoles('ADMIN', 'THU_KHO');
  const req = createMockReq({ user: { vaiTro: 'QUAN_DOC' } });
  const res = createMockRes();
  const next = createNextSpy();

  middleware(req, res, next);

  assert.equal(next.called, false);
  assert.equal(res.statusCode, 403);
  assert.match(res.jsonPayload.message, /ADMIN, THU_KHO/);
});

test('authorizeRoles chan khi req.user khong ton tai', () => {
  const middleware = authorizeRoles('ADMIN');
  const req = createMockReq();
  const res = createMockRes();
  const next = createNextSpy();

  middleware(req, res, next);

  assert.equal(next.called, false);
  assert.equal(res.statusCode, 403);
  assert.match(res.jsonPayload.message, /ADMIN/);
});
