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

  const sync = (save: boolean): number => {
    try {
      const storage = getStorage();
      // Only write after a successful read. The unseen record may be higher.
      const saved = validScore(storage.getItem(STORAGE_KEY));
      best = Math.max(best, saved);
      if (save && best > saved) storage.setItem(STORAGE_KEY, String(best));
    } catch {
      // Keep the session best and retry on the next run.
    }
    return best;
  };

  return {
    read: () => sync(false),
    record(distance: number) {
      best = Math.max(best, validScore(distance));
      return sync(true);
    },
  };
}
