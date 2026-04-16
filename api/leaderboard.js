import { Redis } from '@upstash/redis';

const BOARD_KEY = 'animal-merge:leaderboard';
const MAX_ENTRIES = 10;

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
      const top = Math.min(Math.max(parseInt(req.query?.top || '10', 10), 1), MAX_ENTRIES);
      const raw = await redis.zrange(BOARD_KEY, 0, top - 1, {
        rev: true,
        withScores: true,
      });
      res.status(200).json(parseEntries(raw));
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

      await redis.zadd(BOARD_KEY, { score: numScore, member });
      await redis.zremrangebyrank(BOARD_KEY, 0, -(MAX_ENTRIES + 1));

      const rankIdx = await redis.zrevrank(BOARD_KEY, member);

      const top3Raw = await redis.zrange(BOARD_KEY, 0, 2, { rev: true, withScores: true });
      const top3 = parseEntries(top3Raw);

      res.status(200).json({
        rank: rankIdx !== null ? rankIdx + 1 : null,
        score: numScore,
        top3,
      });
    } catch (_) {
      res.status(500).json({ error: 'Failed to submit score' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
