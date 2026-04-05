let submitTimer = null;

export async function fetchLeaderboard() {
  try {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) return { data: null, error: true };
    const data = await res.json();
    return { data: Array.isArray(data) ? data : [], error: false };
  } catch (_) {
    return { data: null, error: true };
  }
}

export function submitScore(name, score) {
  return new Promise((resolve) => {
    if (submitTimer) clearTimeout(submitTimer);
    submitTimer = setTimeout(async () => {
      submitTimer = null;
      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, score }),
        });
        if (!res.ok) { resolve(null); return; }
        resolve(await res.json());
      } catch (_) {
        resolve(null);
      }
    }, 300);
  });
}
