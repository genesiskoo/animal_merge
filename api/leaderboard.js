import { Redis } from '@upstash/redis';

const BOARD_KEY = 'animal-merge:leaderboard';
const TOP_N = 10;

function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export default async function handler(req, res) {
  const redis = getRedis();

  if (!redis) {
    res.status(503).json({ error: 'Leaderboard unavailable' });
    return;
  }

  if (req.method === 'GET') {
    try {
      // zrange with REV and WITHSCORES returns [member, score, member, score, ...]
      const raw = await redis.zrange(BOARD_KEY, 0, TOP_N - 1, {
        rev: true,
        withScores: true,
      });

      const entries = [];
      for (let i = 0; i < raw.length; i += 2) {
        entries.push({
          name: raw[i],
          score: Number(raw[i + 1]),
          rank: entries.length + 1,
        });
      }

      res.status(200).json(entries);
    } catch (err) {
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

      // GT: only update if new score is greater than existing
      await redis.zadd(BOARD_KEY, { gt: true, ch: true }, { score: numScore, member: name });

      const rank = await redis.zrevrank(BOARD_KEY, name);
      res.status(200).json({ rank: rank + 1, score: numScore });
    } catch (err) {
      res.status(500).json({ error: 'Failed to submit score' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
