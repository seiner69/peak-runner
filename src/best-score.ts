const STORAGE_KEY = "peak-runner-best";

type ScoreStorage = Pick<Storage, "getItem" | "setItem">;

function validScore(value: unknown): number {
  const score = Number(value);
  return Number.isSafeInteger(score) && score >= 0 ? score : 0;
}

/** Keep a session record even when browser storage is unavailable. */
export function createBestScoreStore(
  getStorage: () => ScoreStorage = () => window.localStorage,
) {
  let best = 0;

  const read = (): number => {
    try {
      best = Math.max(best, validScore(getStorage().getItem(STORAGE_KEY)));
    } catch {
      // Access to localStorage itself can throw in restricted contexts.
    }
    return best;
  };

  const record = (distance: number): number => {
    best = Math.max(read(), validScore(distance));
    try {
      getStorage().setItem(STORAGE_KEY, String(best));
    } catch {
      // Quota or policy failures must not interrupt the animation loop.
    }
    return best;
  };

  return { read, record };
}
