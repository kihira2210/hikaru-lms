/**
 * Unit tests for UsageAndLogModule quota enforcement and the distractor filter helper.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { UsageAndLogModule } from '../../src/modules/ai/modules/UsageAndLogModule';
import { filterDistractors } from '../../src/modules/ai/modules/contentGenerator.helpers';
import { FakeUsageRepository } from './testDoubles';

describe('UsageAndLogModule', () => {
  test('creates a default quota on first use', async () => {
    const repo = new FakeUsageRepository();
    const status = await new UsageAndLogModule(repo as any).getQuotaStatus('u1');
    assert.equal(status.dailyRequestLimit, 50);
    assert.equal(status.requestsUsedToday, 0);
  });

  test('resets the daily counter on a new UTC day but keeps monthly tokens in the same month', async () => {
    const repo = new FakeUsageRepository();
    const row = await repo.createDefaultQuota('u1');
    const now = new Date();
    Object.assign(row, { requestsUsedToday: 50, tokensUsedThisMonth: 1234 });
    // Yesterday within the same month when possible, otherwise accept a monthly reset too
    row.lastResetDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sameMonth = row.lastResetDate.getUTCMonth() === now.getUTCMonth();

    const status = await new UsageAndLogModule(repo as any).getQuotaStatus('u1');
    assert.equal(status.requestsUsedToday, 0);
    assert.equal(status.tokensUsedThisMonth, sameMonth ? 1234 : 0);
  });

  test('rejects blocked users with 403 and exhausted monthly tokens with 429', async () => {
    const repo = new FakeUsageRepository();
    const module = new UsageAndLogModule(repo as any);
    (await repo.createDefaultQuota('blocked')).isBlocked = true;
    (await repo.createDefaultQuota('tokens')).tokensUsedThisMonth = 500_000;
    await assert.rejects(module.assertQuotaAvailable('blocked'), (e: any) => e.statusCode === 403);
    await assert.rejects(module.assertQuotaAvailable('tokens'), (e: any) => e.statusCode === 429);
    await assert.doesNotReject(module.assertQuotaAvailable('fresh'));
  });

  test('recordUsage increments quota only for successful calls and never throws', async () => {
    const repo = new FakeUsageRepository();
    await repo.createDefaultQuota('u1');
    const module = new UsageAndLogModule(repo as any);
    const base = { userId: 'u1', actionType: 'DISTRACTOR_GEN' as const, inputTokenCount: 10, outputTokenCount: 5, providerModel: 'm' };
    await module.recordUsage({ ...base, isSuccess: false });
    await module.recordUsage({ ...base, isSuccess: true });
    assert.equal(repo.logs.length, 2);
    assert.deepEqual(repo.increments, [{ userId: 'u1', tokens: 15 }]);

    repo.createLog = async () => { throw new Error('db down'); };
    await assert.doesNotReject(module.recordUsage({ ...base, isSuccess: true }));
  });
});

describe('UsageAndLogModule.getQuota', () => {
  test('creates a default record for a new user and reports the full allowance', async () => {
    const repo = new FakeUsageRepository();
    const quota = await new UsageAndLogModule(repo as any).getQuota('new-user');
    assert.ok(repo.quotas.has('new-user'));
    assert.deepEqual(quota, {
      dailyRequestLimit: 50, requestsUsedToday: 0, remainingRequestsToday: 50,
      monthlyTokenLimit: 500_000, tokensUsedThisMonth: 0, remainingTokensThisMonth: 500_000,
      isBlocked: false,
    });
  });

  test('computes remaining allowance for partial usage and clamps overuse at zero', async () => {
    const repo = new FakeUsageRepository();
    Object.assign(await repo.createDefaultQuota('u1'), { requestsUsedToday: 12, tokensUsedThisMonth: 120_000 });
    Object.assign(await repo.createDefaultQuota('u2'), { requestsUsedToday: 60, tokensUsedThisMonth: 600_000, isBlocked: true });
    const module = new UsageAndLogModule(repo as any);

    const partial = await module.getQuota('u1');
    assert.equal(partial.remainingRequestsToday, 38);
    assert.equal(partial.remainingTokensThisMonth, 380_000);

    const over = await module.getQuota('u2');
    assert.equal(over.remainingRequestsToday, 0);
    assert.equal(over.remainingTokensThisMonth, 0);
    assert.equal(over.isBlocked, true);
  });

  test('resets daily (and monthly on a new month) counters when a new period starts', async () => {
    const repo = new FakeUsageRepository();
    const now = new Date();
    const yesterday = Object.assign(await repo.createDefaultQuota('day'), { requestsUsedToday: 50, tokensUsedThisMonth: 1000 });
    yesterday.lastResetDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sameMonth = yesterday.lastResetDate.getUTCMonth() === now.getUTCMonth();
    const lastMonth = Object.assign(await repo.createDefaultQuota('month'), { requestsUsedToday: 7, tokensUsedThisMonth: 9000 });
    lastMonth.lastResetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15));
    const module = new UsageAndLogModule(repo as any);

    const day = await module.getQuota('day');
    assert.equal(day.requestsUsedToday, 0);
    assert.equal(day.remainingRequestsToday, 50);
    assert.equal(day.tokensUsedThisMonth, sameMonth ? 1000 : 0);

    const month = await module.getQuota('month');
    assert.equal(month.requestsUsedToday, 0);
    assert.equal(month.tokensUsedThisMonth, 0);
    assert.equal(month.remainingTokensThisMonth, 500_000);
  });
});

describe('filterDistractors', () => {
  test('drops generic Vietnamese and English catch-all options, labels and restatements', () => {
    const kept = filterDistractors(
      ['A. Ribosome', 'Cả A và B', 'Không có đáp án nào đúng', 'none of these', 'B) Ty thể', 'Lục lạp!', 'Golgi'],
      'Lục lạp',
      5,
    );
    assert.deepEqual(kept, ['A. Ribosome', 'B) Ty thể', 'Golgi']);
  });

  test('accepts a bare array and throws on a missing list', () => {
    assert.deepEqual(filterDistractors(['x', 'y'], 'z', 1), ['x']);
    assert.throws(() => filterDistractors({ foo: [] }, 'z', 3), /distractors array/);
  });
});
