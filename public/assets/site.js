"use strict";

function installWordReveal(section) {
  const paragraph = section.querySelector(".reveal");
  const stage = section.querySelector(".atmosphere-stage");
  const header = document.querySelector(".site-head");
  const accessibleText = document.createElement("span");
  accessibleText.className = "visually-hidden";
  accessibleText.textContent = paragraph.textContent;
  const visualText = document.createElement("span");
  visualText.setAttribute("aria-hidden", "true");
  visualText.append(...paragraph.childNodes);
  paragraph.append(accessibleText, visualText);

  // Keep the source emphasis and punctuation around words.
  const walker = document.createTreeWalker(visualText, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  const words = [];
  for (const node of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/u)) {
      if (!part) continue;
      if (/^\s+$/u.test(part)) {
        fragment.append(part);
      } else {
        const word = document.createElement("span");
        word.className = "word";
        word.textContent = part;
        words.push(word);
        fragment.append(word);
      }
    }
    node.replaceWith(fragment);
  }

  const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 531px)");
  let frame = 0;
  let litCount = 0;
  let inProgressWord;
  let lastProgress = null;
  function paint() {
    frame = 0;
    if (!motion.matches) return;

    // Advance with the scroll track while the stage stays below the header.
    const bounds = section.getBoundingClientRect();
    const stageHeight = stage.offsetHeight;
    const track = Math.max(1, bounds.height - stageHeight);
    const lead = stageHeight * .07;
    const travelled = header.offsetHeight - bounds.top;
    const progress = Math.min(1, Math.max(0, (travelled + lead) / (track + lead)));
    if (progress === lastProgress) return;
    lastProgress = progress;
    section.style.setProperty("--photo-progress", progress);

    const position = progress * words.length;
    const count = Math.floor(position);
    const nextWord = words[count];
    if (inProgressWord !== nextWord) {
      inProgressWord?.style.removeProperty("--word-reveal");
      inProgressWord = nextWord;
    }
    for (let i = Math.min(count, litCount); i < Math.max(count, litCount); i++) {
      words[i].classList.toggle("lit", i < count);
    }
    const fraction = position - count;
    const brightness = fraction * fraction * (3 - 2 * fraction);
    nextWord?.style.setProperty("--word-reveal", `${brightness * 100}%`);
    litCount = count;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function applyMotionPreference() {
    section.classList.toggle("is-animated", motion.matches);
    schedule();
  }
  applyMotionPreference();
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  motion.addEventListener("change", applyMotionPreference);
  document.fonts?.ready.then(schedule);
}

function installAtmosphereFilms(section) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const films = new Map();
  const headerHeight = document.querySelector(".site-head").offsetHeight;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const film = films.get(entry.target);
      film.visible = entry.intersectionRatio >= 0.5;
      film.sync();
    }
  }, {threshold: 0.5, rootMargin: `-${headerHeight}px 0px 0px 0px`});

  for (const figure of section.querySelectorAll(".rail-film")) {
    const video = figure.querySelector("video");
    const poster = figure.querySelector("img");
    const toggle = figure.querySelector("button");
    const label = video.getAttribute("aria-label");
    let requestedByVisitor = false;
    let autoplayAllowed = !navigator.connection?.saveData;
    let pausedByVisitor = false;

    async function playFilm() {
      if (!video.paused) return;
      if (!video.hasAttribute("src")) video.src = video.dataset.src;
      if (video.error) video.load();
      try {
        await video.play();
      } catch (error) {
        if (error.name !== "AbortError") autoplayAllowed = false;
      }
    }

    const film = {
      visible: false,
      sync() {
        const autoplay = autoplayAllowed && !reducedMotion.matches;
        if (film.visible && !document.hidden && !pausedByVisitor && (autoplay || requestedByVisitor)) {
          playFilm();
        } else {
          video.pause();
        }
      }
    };
    video.muted = true;
    video.addEventListener("playing", () => {
      video.hidden = false;
      poster.hidden = true;
      figure.classList.add("is-playing");
      toggle.setAttribute("aria-label", `Пауза: ${label}`);
    });
    video.addEventListener("pause", () => {
      figure.classList.remove("is-playing");
      toggle.setAttribute("aria-label", `Воспроизвести: ${label}`);
    });
    video.addEventListener("error", () => {
      video.hidden = true;
      poster.hidden = false;
      autoplayAllowed = false;
      figure.classList.remove("is-playing");
      toggle.setAttribute("aria-label", `Повторить загрузку: ${label}`);
    });
    toggle.addEventListener("click", () => {
      pausedByVisitor = !video.paused;
      requestedByVisitor = !pausedByVisitor;
      if (requestedByVisitor) playFilm();
      else video.pause();
    });
    toggle.hidden = false;
    films.set(figure, film);
    observer.observe(figure);
  }

  function syncFilms() {
    for (const film of films.values()) film.sync();
  }
  document.addEventListener("visibilitychange", syncFilms);
  reducedMotion.addEventListener("change", syncFilms);
}

function installCardSpotlight(grid) {
  const motion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  grid.addEventListener("pointermove", event => {
    if (!motion.matches || event.pointerType === "touch") return;
    const card = event.target.closest(".menu-card");
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty("--spot-x", `${event.clientX - bounds.left}px`);
    card.style.setProperty("--spot-y", `${event.clientY - bounds.top}px`);
  }, {passive:true});
}

function installEventForm(form) {
  const eventKind = form.elements.event;
  const other = form.elements.other;
  const otherField = document.querySelector("#other-field");
  const date = form.elements.date;
  const guests = form.elements.guests;
  const slider = document.querySelector("#guest-slider");
  const capacity = Number(form.dataset.capacity) || null;
  const preview = document.querySelector("#message-preview");
  const message = document.querySelector("#message");
  const status = document.querySelector("#copy-status");
  const send = document.querySelector("#send-wa");
  const dateFormat = new Intl.DateTimeFormat("ru-RU", {dateStyle:"long", timeZone:"UTC"});
  const astanaDay = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Almaty", year:"numeric", month:"2-digit", day:"2-digit"});

  // Until capacity is confirmed, the slider's scale expands at its edge.
  // A requested headcount is never presented as a promise of available seats.
  const scaleStep = 20;
  slider.max = capacity || scaleStep;
  if (capacity) {
    guests.max = capacity;
    guests.value = Math.min(Number(guests.value), capacity);
  }
  function syncNumber() {
    const count = guests.valueAsNumber;
    guests.setCustomValidity(Number.isFinite(count) && !Number.isSafeInteger(count) ? "Укажите целое число гостей." : "");
    if (!guests.validity.valid || !Number.isSafeInteger(count)) return;
    if (!capacity && count >= Number(slider.max)) {
      slider.max = (Math.floor(count / scaleStep) + 1) * scaleStep;
    }
    slider.value = count;
  }
  function toggleOther() {
    const show = eventKind.value === "Другое";
    other.disabled = !show;
    other.required = show;
    otherField.hidden = !show;
    other.setCustomValidity(show && other.value && !other.value.trim() ? "Опишите событие." : "");
  }
  function invalidate() {
    preview.hidden = true;
    status.textContent = "";
  }
  function refreshDate() {
    date.min = astanaDay.format(new Date());
  }

  form.hidden = false;
  refreshDate();
  date.addEventListener("focus", refreshDate);
  toggleOther();
  syncNumber();
  slider.addEventListener("input", () => {
    guests.value = slider.value;
    guests.setCustomValidity("");
  });
  slider.addEventListener("change", syncNumber);
  guests.addEventListener("input", syncNumber);
  eventKind.addEventListener("change", toggleOther);
  other.addEventListener("input", toggleOther);
  form.addEventListener("input", invalidate);
  form.addEventListener("change", invalidate);
  form.addEventListener("submit", event => {
    event.preventDefault();
    refreshDate();
    toggleOther();
    if (!form.reportValidity()) return;
    const occasion = other.disabled ? eventKind.value : other.value.trim();
    const selectedDate = dateFormat.format(new Date(date.value + "T12:00:00Z"));
    const lines = [
      "Здравствуйте! Хочу обсудить мероприятие в VIP-караоке зале Tétria.",
      "", "Событие: " + occasion, "Желаемая дата: " + selectedDate,
      "Количество гостей: " + guests.value
    ];
    const comment = form.elements.comment.value.trim();
    if (comment) lines.push("Комментарий: " + comment);
    const content = lines.join("\n");
    message.textContent = content;
    const url = new URL(form.dataset.whatsapp);
    url.searchParams.set("text", content);
    send.href = url.href;
    status.textContent = "";
    preview.hidden = false;
    document.querySelector("#message-title").focus();
  });
  document.querySelector("#copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(message.textContent);
      status.textContent = "Заявка скопирована.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(message);
      selection.removeAllRanges();
      selection.addRange(range);
      const copied = typeof document.execCommand === "function" && document.execCommand("copy");
      status.textContent = copied ? "Заявка скопирована." : "Текст выделен. Скопируйте его с помощью меню устройства.";
    }
  });
  window.addEventListener("pageshow", () => {
    refreshDate();
    toggleOther();
    syncNumber();
    invalidate();
  });
}

function installBrandIntro(player) {
  const dismissedKey = "tetria-brand-intro-dismissed";
  function wasDismissed() {
    try {
      return sessionStorage.getItem(dismissedKey) === "1";
    } catch {
      return false;
    }
  }
  if (wasDismissed()) return;

  const hero = player.closest(".hero");
  const video = player.querySelector("video");
  const play = player.querySelector(".brand-intro__play");
  const sound = player.querySelector(".brand-intro__sound");
  const close = player.querySelector(".brand-intro__close");
  const progress = player.querySelector("progress");
  const time = player.querySelector(".brand-intro__time");
  const status = player.querySelector(".brand-intro__status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visibilityOptions = {
    threshold: 0.3,
    rootMargin: `-${document.querySelector(".site-head").offsetHeight}px 0px 0px 0px`
  };
  let wantsPlayback = !reducedMotion.matches && !navigator.connection?.saveData;
  let inView = false;
  let dismissed = false;
  let entranceTimer;

  function updateButton(button, label, icon) {
    button.setAttribute("aria-label", label);
    button.title = label;
    button.querySelector("use").setAttribute("href", `#i-video-${icon}`);
  }

  function updateProgress() {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    progress.value = video.currentTime / video.duration;
    const seconds = Math.max(0, Math.ceil(video.duration - video.currentTime));
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  async function requestPlayback() {
    if (dismissed || !video.paused) return;
    status.textContent = "";
    if (video.error) video.load();
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
    try {
      await video.play();
    } catch (error) {
      if (!dismissed && error.name !== "AbortError") {
        wantsPlayback = false;
      }
    }
  }

  function syncPlayback() {
    if (wantsPlayback && inView && !document.hidden) {
      requestPlayback();
    } else {
      video.pause();
    }
  }

  function stopForReducedMotion() {
    if (!reducedMotion.matches) return;
    wantsPlayback = false;
    video.pause();
  }

  const playbackObserver = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= visibilityOptions.threshold;
    syncPlayback();
  }, visibilityOptions);

  const entranceObserver = new IntersectionObserver(([entry]) => {
    clearTimeout(entranceTimer);
    if (entry.intersectionRatio < visibilityOptions.threshold) return;
    entranceTimer = setTimeout(() => {
      entranceObserver.disconnect();
      video.poster = video.dataset.poster;
      player.hidden = false;
      playbackObserver.observe(player);
    }, reducedMotion.matches ? 0 : 520);
  }, visibilityOptions);

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    try {
      sessionStorage.setItem(dismissedKey, "1");
    } catch {
      // The player still closes in the current page.
    }
    if (player.contains(document.activeElement)) {
      hero.querySelector(".scroll-cue").focus({preventScroll:true});
    }
    clearTimeout(entranceTimer);
    entranceObserver.disconnect();
    playbackObserver.disconnect();
    document.removeEventListener("visibilitychange", syncPlayback);
    reducedMotion.removeEventListener("change", stopForReducedMotion);
    window.removeEventListener("pageshow", checkSession);
    video.pause();
    player.inert = true;
    function finish() {
      player.hidden = true;
      video.removeAttribute("src");
      video.load();
    }
    if (reducedMotion.matches || player.hidden) {
      finish();
    } else {
      player.classList.add("is-closing");
      setTimeout(finish, 250);
    }
  }

  function checkSession(event) {
    if (event.persisted && wasDismissed()) dismiss();
  }

  play.addEventListener("click", () => {
    wantsPlayback = video.paused;
    if (wantsPlayback) requestPlayback();
    else video.pause();
  });
  sound.addEventListener("click", () => {
    video.muted = !video.muted;
  });
  close.addEventListener("click", dismiss);
  player.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss();
    }
  });
  video.addEventListener("play", () => updateButton(play, "Пауза", "pause"));
  video.addEventListener("pause", () => updateButton(play, "Воспроизвести", "play"));
  video.addEventListener("volumechange", () => {
    if (video.muted) updateButton(sound, "Включить звук", "muted");
    else updateButton(sound, "Выключить звук", "sound");
  });
  video.addEventListener("loadedmetadata", updateProgress);
  video.addEventListener("timeupdate", updateProgress);
  video.addEventListener("ended", dismiss);
  video.addEventListener("error", () => {
    if (dismissed) return;
    status.textContent = "Видео не загрузилось.";
    wantsPlayback = false;
  });
  document.addEventListener("visibilitychange", syncPlayback);
  reducedMotion.addEventListener("change", stopForReducedMotion);
  window.addEventListener("pageshow", checkSession);
  entranceObserver.observe(hero);
}

const brandIntro = document.querySelector(".brand-intro");
if (brandIntro) installBrandIntro(brandIntro);
const atmosphere = document.querySelector(".atmosphere");
if (atmosphere) {
  installWordReveal(atmosphere);
  installAtmosphereFilms(atmosphere);
}
const menuCards = document.querySelector(".menu-cards");
if (menuCards) installCardSpotlight(menuCards);
const eventForm = document.querySelector("#event-form");
if (eventForm) installEventForm(eventForm);
