import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mockZrange, mockZadd, mockZrevrank } = vi.hoisted(() => ({
  mockZrange: vi.fn(),
  mockZadd: vi.fn(),
  mockZrevrank: vi.fn(),
}));

vi.mock('@upstash/redis', () => ({
  Redis: vi.fn(function () {
    return { zrange: mockZrange, zadd: mockZadd, zrevrank: mockZrevrank };
  }),
}));

import handler from '../../../api/leaderboard.js';

function makeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (data) => { res.body = data; return res; };
  return res;
}

beforeEach(() => {
  process.env.UPSTASH_REDIS_REST_URL = 'https://test.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
  mockZrange.mockReset();
  mockZadd.mockReset();
  mockZrevrank.mockReset();
});

afterEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});

describe('GET /api/leaderboard', () => {
  it('env vars 누락 시 503을 반환한다', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const req = { method: 'GET' };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(503);
  });

  it('상위 10개 항목을 반환한다', async () => {
    mockZrange.mockResolvedValue(['Alice', '100', 'Bob', '80']);

    const req = { method: 'GET' };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual([
      { name: 'Alice', score: 100, rank: 1 },
      { name: 'Bob', score: 80, rank: 2 },
    ]);
  });

  it('Redis 에러 시 500을 반환한다', async () => {
    mockZrange.mockRejectedValue(new Error('Redis connection failed'));

    const req = { method: 'GET' };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(500);
  });
});

describe('POST /api/leaderboard', () => {
  it('env vars 누락 시 503을 반환한다', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const req = { method: 'POST', body: { name: 'Alice', score: 50 } };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(503);
  });

  it('점수를 등록하고 순위를 반환한다', async () => {
    mockZadd.mockResolvedValue(1);
    mockZrevrank.mockResolvedValue(0); // 0-indexed → rank 1

    const req = { method: 'POST', body: { name: 'Alice', score: 50 } };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ rank: 1, score: 50 });
  });

  it('빈 name은 Anonymous로 기본값이 설정된다', async () => {
    mockZadd.mockResolvedValue(1);
    mockZrevrank.mockResolvedValue(0);

    const req = { method: 'POST', body: { name: '', score: 50 } };
    const res = makeRes();
    await handler(req, res);

    expect(mockZadd).toHaveBeenCalledWith(
      'animal-merge:leaderboard',
      { gt: true, ch: true },
      { score: 50, member: 'Anonymous' }
    );
  });

  it('name이 10자를 초과하면 10자로 잘린다', async () => {
    mockZadd.mockResolvedValue(1);
    mockZrevrank.mockResolvedValue(0);

    const req = { method: 'POST', body: { name: 'abcdefghijk', score: 10 } };
    const res = makeRes();
    await handler(req, res);

    expect(mockZadd).toHaveBeenCalledWith(
      'animal-merge:leaderboard',
      { gt: true, ch: true },
      { score: 10, member: 'abcdefghij' }
    );
  });

  it('유효하지 않은 score 시 400을 반환한다', async () => {
    const req = { method: 'POST', body: { name: 'test', score: 'bad' } };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(400);
  });

  it('Redis 에러 시 500을 반환한다', async () => {
    mockZadd.mockRejectedValue(new Error('Redis connection failed'));

    const req = { method: 'POST', body: { name: 'Alice', score: 50 } };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(500);
  });
});

describe('Unknown method', () => {
  it('DELETE 요청 시 405를 반환한다', async () => {
    const req = { method: 'DELETE' };
    const res = makeRes();
    await handler(req, res);

    expect(res.statusCode).toBe(405);
  });
});
