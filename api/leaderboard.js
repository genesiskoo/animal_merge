import { Redis } from '@upstash/redis';

const ALL_TIME_KEY = 'animal-merge:leaderboard';
const MAX_ENTRIES = 10;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKLY_TTL_SECONDS = 60 * 60 * 24 * 90;

function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function parseMember(member) {
  return member.substring(0, member.lastIndexOf(':'));
}

function parseEntries(raw) {
  const entries = [];
  for (let i = 0; i < raw.length; i += 2) {
    entries.push({
      name: parseMember(raw[i]),
      score: Number(raw[i + 1]),
      rank: entries.length + 1,
    });
  }
  return entries;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// UTC 메서드 기반 KST 계산 — 서버 타임존 독립
function getKSTMondayStart(now = new Date()) {
  const kstNow = new Date(now.getTime() + KST_OFFSET_MS);
  const dayOfWeek = kstNow.getUTCDay() || 7; // 일=0 → 7로 보정
  const mondayKst = new Date(kstNow);
  mondayKst.setUTCDate(kstNow.getUTCDate() - (dayOfWeek - 1));
  mondayKst.setUTCHours(0, 0, 0, 0);
  return mondayKst;
}

function getWeekKey(now = new Date()) {
  const monday = getKSTMondayStart(now);
  const year = monday.getUTCFullYear();
  // 둘 다 UTC midnight 기준으로 통일 — monday의 KST 날짜 성분만 추출
  const mondayMs = Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate());
  const startOfYearMs = Date.UTC(year, 0, 1);
  const weekNum = Math.ceil(((mondayMs - startOfYearMs) / 86400000 + 1) / 7);
  return `${ALL_TIME_KEY}:${year}-W${String(weekNum).padStart(2, '0')}`;
}

function getWeekLabel(now = new Date()) {
  const monday = getKSTMondayStart(now);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const fmt = (d) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  return `${fmt(monday)} ~ ${fmt(sunday)}`;
}

export { getKSTMondayStart, getWeekKey, getWeekLabel };

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const redis = getRedis();

  if (!redis) {
    res.status(503).json({ error: 'Leaderboard unavailable' });
    return;
  }

  if (req.method === 'GET') {
    try {
      const scope = req.query?.scope === 'alltime' ? 'alltime' : 'weekly';
      const limit = Math.min(Math.max(parseInt(req.query?.limit || '10', 10), 1), MAX_ENTRIES);
      const key = scope === 'alltime' ? ALL_TIME_KEY : getWeekKey();

      const raw = await redis.zrange(key, 0, limit - 1, {
        rev: true,
        withScores: true,
      });

      res.status(200).json({
        data: parseEntries(raw),
        weekLabel: getWeekLabel(),
        scope,
      });
    } catch (_) {
      res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      const { name: rawName, score } = req.body;
      const name = (typeof rawName === 'string' ? rawName.trim().slice(0, 10) : '') || 'Anonymous';
      const numScore = Number(score);

      if (!Number.isFinite(numScore) || numScore < 0) {
        res.status(400).json({ error: 'Invalid score' });
        return;
      }

      const member = `${name}:${Date.now()}`;
      const weekKey = getWeekKey();

      // 역대 + 주간 동시 기록
      await redis.zadd(ALL_TIME_KEY, { score: numScore, member });
      await redis.zadd(weekKey, { score: numScore, member });

      // 역대: 10위 밖 즉시 삭제
      await redis.zremrangebyrank(ALL_TIME_KEY, 0, -(MAX_ENTRIES + 1));

      // 주간: 90일 TTL 갱신
      await redis.expire(weekKey, WEEKLY_TTL_SECONDS);

      // 양쪽 순위 조회
      const allTimeRankIdx = await redis.zrevrank(ALL_TIME_KEY, member);
      const weeklyRankIdx = await redis.zrevrank(weekKey, member);

      // 주간 Top 3
      const top3Raw = await redis.zrange(weekKey, 0, 2, { rev: true, withScores: true });
      const top3 = parseEntries(top3Raw);

      res.status(200).json({
        score: numScore,
        allTimeRank: allTimeRankIdx !== null ? allTimeRankIdx + 1 : null,
        weeklyRank: weeklyRankIdx !== null ? weeklyRankIdx + 1 : null,
        weekLabel: getWeekLabel(),
        top3,
      });
    } catch (_) {
      res.status(500).json({ error: 'Failed to submit score' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
