/**
 * Unit tests for account lockout (WB-R1) and self-registration role hardening (WB-04).
 * Repositories are stubbed on their prototypes; no database is touched.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository, TokenRepository } from '../../src/modules/identity/identity.repositories';
import { AuthenticationModule } from '../../src/modules/identity/identity.modules';
import { AuthController } from '../../src/modules/identity/identity.controllers';
import { accountStateReader, authenticateJWT } from '../../src/middlewares/auth.middleware';

const JWT_SECRET = process.env.JWT_SECRET || 'hikaru-super-secret-jwt-key-2026';

const original = {
  findByIdentifier: UserRepository.prototype.findByIdentifier,
  create: UserRepository.prototype.create,
  saveRefreshToken: TokenRepository.prototype.saveRefreshToken,
  read: accountStateReader.read,
};
let created: any[] = [];

beforeEach(() => {
  created = [];
  TokenRepository.prototype.saveRefreshToken = async () => ({}) as any;
  UserRepository.prototype.create = async (data: any) => {
    created.push(data);
    return { id: 'u-new', role: 'STUDENT', status: 'ACTIVE', ...data };
  };
});
afterEach(() => {
  UserRepository.prototype.findByIdentifier = original.findByIdentifier;
  UserRepository.prototype.create = original.create;
  TokenRepository.prototype.saveRefreshToken = original.saveRefreshToken;
  accountStateReader.read = original.read;
});

/** Stubs the user returned by the login lookup. */
async function stubUser(status: string) {
  const passwordHash = await bcrypt.hash('secret123', 4);
  UserRepository.prototype.findByIdentifier = async () =>
    ({ id: 'u1', email: 'a@b.c', username: 'a', role: 'STUDENT', status, passwordHash }) as any;
}

/** Minimal Express response double. */
function fakeRes() {
  const res: any = { statusCode: 200, body: null };
  res.status = (code: number) => { res.statusCode = code; return res; };
  res.json = (body: unknown) => { res.body = body; return res; };
  return res;
}

describe('Login lockout', () => {
  for (const status of ['LOCKED', 'BANNED']) {
    test(`a ${status} account is refused with 403`, async () => {
      await stubUser(status);
      await assert.rejects(new AuthenticationModule().login('a', 'secret123'), (e: any) => e.statusCode === 403);
    });
  }

  test('a locked account with a wrong password still gets the generic credential error', async () => {
    await stubUser('LOCKED');
    await assert.rejects(new AuthenticationModule().login('a', 'wrong'), (e: any) => e.statusCode === undefined);
  });

  test('an active account logs in', async () => {
    await stubUser('ACTIVE');
    const result = await new AuthenticationModule().login('a', 'secret123');
    assert.ok(result.accessToken);
    assert.equal('passwordHash' in result.user, false);
  });
});

describe('Registration ignores a client-supplied role', () => {
  test('role "SYS_ADMIN" in the body is never forwarded', async () => {
    UserRepository.prototype.findByIdentifier = async () => null;
    const res = fakeRes();
    const req: any = { body: { email: 'x@y.z', username: 'x', password: 'secret123', fullName: 'X', role: 'SYS_ADMIN' } };
    await new AuthController().register(req, res);
    assert.equal(res.statusCode, 201);
    assert.equal('role' in created[0], false);
    assert.equal(res.body.data.user.role, 'STUDENT');
  });
});

describe('JWT guard re-checks the account', () => {
  const token = jwt.sign({ userId: 'u1', email: 'a@b.c', role: 'SYS_ADMIN' }, JWT_SECRET, { expiresIn: '1h' });
  const run = async () => {
    const req: any = { headers: { authorization: `Bearer ${token}` } };
    const res = fakeRes();
    let passed = false;
    await authenticateJWT(req, res, () => { passed = true; });
    return { req, res, passed };
  };

  test('a token of a just-locked account is rejected with 403', async () => {
    accountStateReader.read = async () => ({ status: 'LOCKED', role: 'STUDENT' });
    const { res, passed } = await run();
    assert.equal(passed, false);
    assert.equal(res.statusCode, 403);
  });

  test('a token of a deleted account is rejected with 401', async () => {
    accountStateReader.read = async () => null;
    const { res, passed } = await run();
    assert.equal(passed, false);
    assert.equal(res.statusCode, 401);
  });

  test('an active account passes with the current database role, not the token role', async () => {
    accountStateReader.read = async () => ({ status: 'ACTIVE', role: 'STUDENT' });
    const { req, passed } = await run();
    assert.equal(passed, true);
    assert.equal(req.user.role, 'STUDENT');
  });
});
