// Use local dates for anniversaries and civil day numbers for calendar arithmetic.
// An elapsed second is measured from local midnight on the date of birth.
(() => {
  const DAY = 86400000;
  const dayNumber = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
  function parseBirthDate(text, now = new Date()) {
    const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
    if (!match) throw new Error("Use YYYY-MM-DD for dob.");
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 ||
        date.getDate() !== day || date > now) {
      throw new Error("Choose a valid birth date, today or earlier.");
    }
    return date;
  }

  function birthdayStats(dob, now = new Date()) {
    const year = now.getFullYear();
    // JS normalizes February 29 to March 1 in common years.
    const anniversary = y => new Date(y, dob.getMonth(), dob.getDate());
    const today = dayNumber(now);
    const thisYear = anniversary(year);
    const next = dayNumber(thisYear) < today ? anniversary(year + 1) : thisYear;
    const days = today - dayNumber(dob);
    const seconds = Math.floor((now - dob) / 1000);
    const years = year - dob.getFullYear() - Number(today < dayNumber(thisYear));
    const months = (year - dob.getFullYear()) * 12 + now.getMonth() - dob.getMonth()
      - Number(now.getDate() < dob.getDate());
    const left = Math.max(0, Math.ceil((next - now) / 1000));
    return {
      next, today: dayNumber(next) === today, turning: next.getFullYear() - dob.getFullYear(),
      remaining: [Math.floor(left / 86400), Math.floor(left / 3600) % 24,
        Math.floor(left / 60) % 60, left % 60],
      age: [years, months, Math.floor(days / 7), days, Math.floor(seconds / 3600), seconds],
    };
  }

  // A stage owns a single deadline. Manual navigation cancels it before scheduling another.
  class Deadline {
    cancel() {
      clearTimeout(this.id);
      this.callback = null;
      this.id = undefined;
    }
    set(ms, callback) {
      this.cancel();
      this.remaining = ms;
      this.callback = callback;
      this.resume();
    }
    pause() {
      if (this.id === undefined) return;
      clearTimeout(this.id);
      this.id = undefined;
      this.remaining = Math.max(0, this.end - performance.now());
    }
    resume() {
      if (!this.callback || this.id !== undefined) return;
      this.end = performance.now() + this.remaining;
      this.id = setTimeout(() => {
        const callback = this.callback;
        this.cancel();
        callback();
      }, this.remaining);
    }
  }
  globalThis.BirthdayTime = { parseBirthDate, birthdayStats, Deadline };
})();
