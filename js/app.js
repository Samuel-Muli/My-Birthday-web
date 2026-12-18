(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const { birthdayStats, parseBirthDate, Deadline } = BirthdayTime;
  const config = globalThis.BIRTHDAY;
  let dob;
  try {
    dob = parseBirthDate(config.dob);
    if (!config.name?.trim() || !config.message?.trim() || !Array.isArray(config.photos)
        || config.photos.some(photo => !photo?.src?.trim())
        || ![config.countdownFrom, config.textMs, config.slideMs].every(n => Number.isInteger(n) && n > 0)
        || !config.theme || !(config.theme.musicVolume >= 0 && config.theme.musicVolume <= 1)) {
      throw new Error("Check the name, message, photos, timings and theme.");
    }
  } catch (error) {
    $("error").hidden = false;
    $("error").textContent = "Check settings.js. " + error.message;
    return;
  }

  const name = config.name === config.name.toUpperCase()
    ? config.name.toLowerCase().replace(/(^|[ -])\p{L}/gu, c => c.toUpperCase()) : config.name;
  const dateFormat = new Intl.DateTimeFormat("en-US", {month:"long", day:"numeric", year:"numeric"});
  const countFormat = new Intl.NumberFormat("en-US");
  const deadline = new Deadline();
  const music = $("soundtrack");
  const stages = ["count", "greeting", "name", "album", "film", "finale"];
  const units = ["Years", "Months", "Weeks", "Days", "Hours", "Seconds"];
  const digits = document.querySelectorAll("#clock strong");
  const bars = stages.map(() => $("progress").appendChild(document.createElement("span")));
  let stage, today, video, musicPreference, noticeTimer, resumeFilm;
  let photos, index, paused, photoRequest = 0;
  let rotation = 0;
  let stats = birthdayStats(dob);

  $("name").textContent = name + "’s";
  $("wish").textContent = config.message.replaceAll("{name}", () => name);
  if (/^#[a-f\d]{6}$/i.test(config.theme.accent)) {
    document.documentElement.style.setProperty("--gold", config.theme.accent);
  }

  function notice(message) {
    clearTimeout(noticeTimer);
    $("notice").textContent = message;
    noticeTimer = setTimeout(() => { $("notice").textContent = ""; }, 4500);
  }

  function renderStats() {
    for (const card of document.querySelectorAll(".stat")) {
      const i = (Number(card.dataset.unit) + rotation) % units.length;
      card.firstChild.textContent = countFormat.format(stats.age[i]);
      card.lastChild.textContent = units[i];
    }
  }
  for (const id of ["statsGrid", "finalStats"]) {
    units.forEach((_, i) => {
      const card = document.createElement("button");
      card.className = "stat";
      card.dataset.unit = i;
      card.title = "Cycle age totals";
      card.append(document.createElement("strong"), document.createElement("span"));
      card.onclick = () => {
        rotation = (rotation + 1) % units.length;
        renderStats();
      };
      $(id).append(card);
    });
  }

  function clock() {
    stats = birthdayStats(dob);
    if (today !== stats.today || $("date").dateTime !== stats.next.toISOString()) {
      today = stats.today;
      $("date").dateTime = stats.next.toISOString();
      $("date").textContent = dateFormat.format(stats.next);
      $("turning").textContent = (today ? "Today · " : "Turning ") + stats.turning;
      $("clock").hidden = today;
      $("parcel").hidden = !today;
      $("occasion").textContent = today ? "Today’s the day" : "The countdown";
      $("start").querySelector("span").textContent = today ? "Open surprise" : "Preview surprise";
    }
    stats.remaining.forEach((value, i) => {
      const text = String(value).padStart(2, "0");
      if (digits[i].textContent !== text) digits[i].textContent = text;
    });
    if (stage === "finale" || $("lifetime").open) renderStats();
  }
  setInterval(() => { if (!document.hidden) clock(); }, 1000);

  function updateMusic() {
    const on = !music.paused;
    $("music").setAttribute("aria-pressed", String(on));
    $("music").querySelector("span").textContent = on ? "Music on" : "Music off";
  }
  music.volume = config.theme.musicVolume;
  $("volume").value = music.volume * 100;
  $("volume").oninput = () => { music.volume = $("volume").value / 100; };
  music.onplay = music.onpause = updateMusic;
  function playMusic() {
    if (!config.music || stage === "film") return;
    if (!music.hasAttribute("src")) music.src = config.music;
    music.play().catch(error => {
      if (error.name !== "AbortError") notice("Music unavailable. Check the audio file or try Music again.");
      updateMusic();
    });
  }
  $("music").onclick = () => {
    musicPreference = music.paused;
    if (musicPreference) playMusic();
    else music.pause();
  };

  function holdTimers() {
    if (document.hidden || $("preferences").open || (stage === "album" && paused)) deadline.pause();
    else deadline.resume();
  }
  function schedule(ms, action) {
    deadline.set(ms, action);
    holdTimers();
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) clock();
    holdTimers();
  });
  $("options").onclick = () => {
    resumeFilm = video && !video.paused;
    if (resumeFilm) video.pause();
    $("preferences").showModal();
    holdTimers();
  };
  $("preferences").onclose = () => {
    holdTimers();
    if (resumeFilm && video) video.play().catch(() => { $("filmHint").textContent = "Press play to resume."; });
  };
  $("stats").onclick = () => { renderStats(); $("lifetime").showModal(); };
  document.querySelectorAll(".close").forEach(button => {
    button.onclick = () => button.closest("dialog").close();
  });

  function focus(id) {
    $(id).focus({preventScroll:true});
  }
  function begin() {
    if (musicPreference !== false) playMusic();
    show("count");
  }
  function advance() {
    const i = stages.indexOf(stage);
    if (i >= 0 && i < stages.length - 1) show(stages[i + 1]);
  }
  function show(next) {
    deadline.cancel();
    BirthdayEffects.stop();
    photoRequest++;
    $("picture").replaceChildren();
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
      video = null;
    }
    stage = next;
    const screen = ["count", "greeting", "name"].includes(next) ? "story" : next;
    for (const section of document.querySelectorAll("main section")) section.hidden = section.id !== screen;
    $("transport").hidden = next === "welcome" || next === "finale";
    $("music").hidden = next === "film" || !config.music;
    bars.forEach((bar, i) => bar.classList.toggle("played", i <= stages.indexOf(next)));
    if (["welcome", "film", "finale"].includes(next)) {
      music.pause();
      if (music.readyState) music.currentTime = 0;
    }
    window.scrollTo(0, 0);
    clock();
    switch (next) {
      case "welcome": focus("title"); break;
      case "count":
        $("chapter").textContent = "Get ready";
        focus("reveal");
        countdown(config.countdownFrom);
        break;
      case "greeting":
      case "name":
        $("chapter").textContent = next === "greeting" ? "A wish for you" : "For";
        reveal(next === "greeting" ? "Happy Birthday" : name);
        focus("reveal");
        schedule(config.textMs, advance);
        break;
      case "album":
        photos = [...config.photos];
        for (let i = photos.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [photos[i], photos[j]] = [photos[j], photos[i]];
        }
        if (!photos.length) return advance();
        setPause(false);
        slide(0);
        focus("position");
        break;
      case "film":
        if (!config.video) return advance();
        startFilm();
        focus("filmTitle");
        break;
      case "finale":
        $("finalLabel").textContent = today ? "Celebrating " + stats.age[0] + " years" : "Birthday preview";
        focus("wish");
        BirthdayEffects.celebrate();
    }
  }
  function reveal(text) {
    const el = $("reveal");
    el.textContent = text;
    el.className = stage === "count" ? "number" : "";
    void el.offsetWidth;
    el.classList.add("enter");
  }
  function countdown(n) {
    reveal(n);
    schedule(1000, n === 1 ? advance : () => countdown(n - 1));
  }

  function slide(i) {
    deadline.cancel();
    const request = ++photoRequest;
    index = i;
    const item = photos[i];
    $("position").textContent = "Memories  ·  " + (i + 1) + " / " + photos.length;
    const img = new Image();
    img.alt = item.alt || "Birthday memory " + (i + 1) + " of " + photos.length;
    img.decoding = "async";
    const ready = success => {
      if (request !== photoRequest) return;
      if (success) $("picture").replaceChildren(img);
      else $("picture").textContent = "Photo unavailable";
      schedule(success ? config.slideMs : 1200, () => {
        if (index === photos.length - 1) advance();
        else slide(index + 1);
      });
    };
    img.onload = () => ready(true);
    img.onerror = () => {
      if (request !== photoRequest) return;
      if (item.preview && img.getAttribute("src") === item.preview && item.preview !== item.src) {
        img.src = item.src;
      } else ready(false);
    };
    img.src = item.preview || item.src;
  }
  function setPause(value) {
    paused = value;
    $("pauseSlide").querySelector("span").textContent = paused ? "Resume" : "Pause";
    $("pauseSlide").querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
    holdTimers();
  }
  $("previous").onclick = () => slide((index + photos.length - 1) % photos.length);
  $("nextPhoto").onclick = () => slide((index + 1) % photos.length);
  $("pauseSlide").onclick = () => setPause(!paused);

  function startFilm() {
    const current = document.createElement("video");
    video = current;
    current.controls = true;
    current.playsInline = true;
    current.volume = .7;
    current.setAttribute("aria-label", "Birthday video");
    $("player").replaceChildren(current);
    $("filmHint").textContent = "";
    $("retry").hidden = true;
    current.onended = () => { if (current === video) advance(); };
    current.onplaying = () => { if (current === video) $("filmHint").textContent = ""; };
    current.onerror = () => {
      if (current !== video) return;
      $("filmHint").textContent = "Video unavailable. Retry or skip to the celebration.";
      $("retry").hidden = false;
    };
    current.src = config.video;
    current.play().catch(error => {
      if (current === video && error.name === "NotAllowedError") {
        $("filmHint").textContent = "Press play in the video to start.";
      }
    });
  }

  $("retry").onclick = () => show("film");
  $("home").onclick = $("backHome").onclick = $("exit").onclick = () => show("welcome");
  $("start").onclick = $("replay").onclick = begin;
  $("skip").onclick = advance;
  $("fullscreen").hidden = !document.fullscreenEnabled;
  $("fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { notice("Fullscreen is unavailable in this browser."); }
  };
  document.addEventListener("fullscreenchange", () => {
    const full = Boolean(document.fullscreenElement);
    $("fullscreen").setAttribute("aria-label", full ? "Exit fullscreen" : "Enter fullscreen");
    $("fullscreen").querySelector("use").setAttribute("href", full ? "#shrink" : "#expand");
  });
  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
        document.querySelector("dialog[open]") || event.target.matches("input,video")) return;
    const key = event.key.toLowerCase();
    if (key === "escape" && !document.fullscreenElement) show("welcome");
    if (key === "m" && !$("music").hidden) $("music").click();
    if (key === "f" && !$("fullscreen").hidden) $("fullscreen").click();
    if (key === "s") advance();
    if (stage === "album") {
      if (key === "p") setPause(!paused);
      if (key === "arrowleft") $("previous").click();
      if (key === "arrowright") $("nextPhoto").click();
    }
    if (key === " " && video && !event.target.closest("button")) {
      event.preventDefault();
      if (video.paused) video.play().catch(() => notice("Use the video controls to play."));
      else video.pause();
    }
  });
  show("welcome");
})();
