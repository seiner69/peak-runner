import assert from "node:assert/strict";
import test from "node:test";
import { createBestScoreStore } from "../.test-build/best-score.js";

const key = "peak-runner-best";
function storage(initial = null) {
  const data = new Map(initial === null ? [] : [[key, initial]]);
  return {
    data,
    getItem: (name) => data.get(name) ?? null,
    setItem: (name, value) => data.set(name, value),
  };
}

test("new player starts at zero and a record survives store recreation", () => {
  const disk = storage();
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.read(), 0);
  assert.equal(scores.record(42), 42);
  assert.equal(disk.data.get(key), "42");
  assert.equal(createBestScoreStore(() => disk).read(), 42);
});

test("a lower run preserves the existing record", () => {
  const disk = storage("75");
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.record(42), 75);
  assert.equal(disk.data.get(key), "75");
});

test("malformed, negative, fractional and non-finite records are ignored", () => {
  for (const value of ["oops", "NaN", "Infinity", "-1", "12.5", "9007199254740992", ""]) {
    const disk = storage(value);
    const scores = createBestScoreStore(() => disk);
    assert.equal(scores.read(), 0, value);
    assert.equal(scores.record(42), 42, value);
    assert.equal(disk.data.get(key), "42", value);
  }
});

test("denied storage access retains a record in memory across runs", () => {
  const scores = createBestScoreStore(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  assert.equal(scores.read(), 0);
  assert.equal(scores.record(42), 42);
  assert.equal(scores.record(12), 42);
  assert.equal(scores.read(), 42);
});

test("a failed read cannot overwrite an unseen higher record", () => {
  const disk = storage("120");
  const read = disk.getItem;
  disk.getItem = () => { throw new Error("read denied"); };
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.record(42), 42);
  assert.equal(disk.data.get(key), "120");
  disk.getItem = read;
  assert.equal(scores.read(), 120);
  assert.equal(scores.record(10), 120);
  assert.equal(disk.data.get(key), "120");
});

test("a higher session record is saved on the next run after reads recover", () => {
  const disk = storage("12");
  const read = disk.getItem;
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.read(), 12);
  disk.getItem = () => { throw new Error("read denied"); };
  assert.equal(scores.record(42), 42);
  assert.equal(disk.data.get(key), "12");
  disk.getItem = read;
  assert.equal(scores.record(7), 42);
  assert.equal(disk.data.get(key), "42");
});

test("reading or matching a saved record does not write it again", () => {
  const disk = storage("75");
  let writes = 0;
  disk.setItem = () => { writes++; };
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.read(), 75);
  assert.equal(scores.record(75), 75);
  assert.equal(scores.record(42), 75);
  assert.equal(writes, 0);
});

test("quota failure preserves the higher session score and can recover", () => {
  const disk = storage("12");
  const write = disk.setItem;
  disk.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.read(), 12);
  assert.equal(scores.record(42), 42);
  assert.equal(scores.read(), 42);
  assert.equal(disk.data.get(key), "12");
  disk.setItem = write;
  assert.equal(scores.record(7), 42);
  assert.equal(disk.data.get(key), "42");
});

test("a newer saved record is respected before recording the next run", () => {
  const disk = storage("12");
  const scores = createBestScoreStore(() => disk);
  assert.equal(scores.read(), 12);
  disk.data.set(key, "120");
  assert.equal(scores.record(42), 120);
});

test("invalid new distances cannot poison a valid record", () => {
  const disk = storage("75");
  const scores = createBestScoreStore(() => disk);
  for (const distance of [NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(scores.record(distance), 75);
    assert.equal(disk.data.get(key), "75");
  }
});
