export interface LocalStats {
  totalCuts: number;
  bestErrorPct: number | null;
  perfectCount: number;
}

const STATS_KEY = 'cut-challenge:stats:v1';

export function loadLocalStats(): LocalStats {
  if (typeof window === 'undefined') {
    return { totalCuts: 0, bestErrorPct: null, perfectCount: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { totalCuts: 0, bestErrorPct: null, perfectCount: 0 };
    const parsed = JSON.parse(raw) as Partial<LocalStats>;
    return {
      totalCuts: typeof parsed.totalCuts === 'number' ? parsed.totalCuts : 0,
      bestErrorPct:
        typeof parsed.bestErrorPct === 'number' ? parsed.bestErrorPct : null,
      perfectCount: typeof parsed.perfectCount === 'number' ? parsed.perfectCount : 0,
    };
  } catch {
    return { totalCuts: 0, bestErrorPct: null, perfectCount: 0 };
  }
}

export function recordCutStat(errorPct: number): {
  stats: LocalStats;
  isNewBest: boolean;
} {
  const prev = loadLocalStats();
  const isNewBest =
    prev.bestErrorPct === null || errorPct < prev.bestErrorPct;
  const stats: LocalStats = {
    totalCuts: prev.totalCuts + 1,
    bestErrorPct: isNewBest ? errorPct : prev.bestErrorPct,
    perfectCount: prev.perfectCount + (errorPct === 0 ? 1 : 0),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }
  }
  return { stats, isNewBest };
}
