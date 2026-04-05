import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchLeaderboard, submitScore } from '../../api/leaderboard.js';

beforeEach(() => {
  vi.clearAllTimers();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('fetchLeaderboard', () => {
  it('200 응답 시 { data: [...], error: false } 반환', async () => {
    const mockData = [{ name: 'Alice', score: 100, rank: 1 }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(mockData),
    }));

    const result = await fetchLeaderboard();
    expect(result).toEqual({ data: mockData, error: false });

    vi.unstubAllGlobals();
  });

  it('non-ok 응답(503) 시 { data: null, error: true } 반환', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }));

    const result = await fetchLeaderboard();
    expect(result).toEqual({ data: null, error: true });

    vi.unstubAllGlobals();
  });

  it('네트워크 에러 시 { data: null, error: true } 반환', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));

    const result = await fetchLeaderboard();
    expect(result).toEqual({ data: null, error: true });

    vi.unstubAllGlobals();
  });
});

describe('submitScore', () => {
  it('올바른 JSON body로 POST 요청을 보내고 성공 시 파싱된 결과를 반환한다', async () => {
    const mockResult = { rank: 1, score: 50 };
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(mockResult),
    });
    vi.stubGlobal('fetch', mockFetch);

    const promise = submitScore('Alice', 50);
    await vi.advanceTimersByTimeAsync(300);
    const result = await promise;

    expect(mockFetch).toHaveBeenCalledWith('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice', score: 50 }),
    });
    expect(result).toEqual(mockResult);

    vi.unstubAllGlobals();
  });

  it('non-ok 응답 시 null을 반환한다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }));

    const promise = submitScore('Alice', 50);
    await vi.advanceTimersByTimeAsync(300);
    const result = await promise;

    expect(result).toBeNull();

    vi.unstubAllGlobals();
  });

  it('네트워크 에러 시 null을 반환한다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));

    const promise = submitScore('Alice', 50);
    await vi.advanceTimersByTimeAsync(300);
    const result = await promise;

    expect(result).toBeNull();

    vi.unstubAllGlobals();
  });
});
