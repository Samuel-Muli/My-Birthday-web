const test = require("node:test");
const assert = require("node:assert/strict");
require("../js/time.js");
const { birthdayStats, parseBirthDate, Deadline } = BirthdayTime;

test("birthday rollover and live totals", () => {
  const dob = parseBirthDate("2000-03-29");
  const before = birthdayStats(dob, new Date(2026, 2, 28, 23, 59, 59));
  assert.deepEqual(before.remaining, [0, 0, 0, 1]);
  assert.equal(before.age[0], 25);
  const on = birthdayStats(dob, new Date(2026, 2, 29, 12, 0, 20));
  assert.equal(on.today, true);
  assert.deepEqual(on.age.slice(0,2), [26, 312]);
  assert.equal(on.age[5] % 60, 20);
  assert.equal(birthdayStats(dob, new Date(2026, 2, 30)).turning, 27);
});
test("a leap day birthday falls on March 1 in common years", () => {
  const dob = parseBirthDate("2000-02-29");
  assert.equal(birthdayStats(dob, new Date(2025,1,28)).age[0], 24);
  assert.equal(birthdayStats(dob, new Date(2025,2,1)).today, true);
  assert.equal(birthdayStats(dob, new Date(2024,1,29)).today, true);
});
test("calendar days stay integral across a DST boundary", () => {
  assert.equal(birthdayStats(new Date(2024,2,9), new Date(2024,2,11)).age[3], 2);
});
test("invalid and future dates are rejected", () => {
  for (const date of ["2023-02-29","2111-01-02","abc"]) assert.throws(() => parseBirthDate(date));
});
test("pausing keeps one outstanding callback, cancelling invalidates it", async () => {
  const timer = new Deadline();
  const wait = () => new Promise(resolve => setTimeout(resolve, 30));
  let fired = 0;
  timer.set(10, () => fired++);
  timer.pause();
  await wait();
  assert.equal(fired, 0);
  timer.resume();
  timer.resume();
  await wait();
  assert.equal(fired, 1);
  timer.set(10, () => fired++);
  timer.cancel();
  await wait();
  assert.equal(fired, 1);
});
