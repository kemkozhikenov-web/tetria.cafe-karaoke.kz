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

  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const wideScreen = window.matchMedia("(min-width: 721px)");
  const rails = [...section.querySelectorAll(".photo-rail")];
  const clamp = value => Math.min(1, Math.max(0, value));
  let frame = 0;
  let measureNeeded = true;
  let sceneHeight = 0;
  let track = 0;
  let paths = [];
  let litCount = 0;
  let inProgressWord;
  let lastProgress = null;

  function measure() {
    measureNeeded = false;
    section.classList.toggle("is-animated", motion.matches);
    section.classList.toggle("has-scene", motion.matches && wideScreen.matches);
    sceneHeight = stage.clientHeight;
    if (paragraph.offsetHeight > sceneHeight - 56) section.classList.remove("has-scene");
    paths = [];
    if (section.classList.contains("has-scene")) {
      paths = rails.map((rail, index) => ({
        rail,
        start: sceneHeight * (index ? .53 : .73),
        end: -rail.offsetHeight - 32
      }));
      track = Math.round(Math.max(sceneHeight * 2.25, ...paths.map(path => (path.start - path.end) * 1.03)));
      section.style.setProperty("--scene-track", `${track}px`);
    }
    lastProgress = null;
  }

  function paint() {
    frame = 0;
    if (measureNeeded) measure();
    if (!motion.matches) return;

    const headerHeight = header.offsetHeight;
    let progress;
    if (paths.length) {
      progress = clamp((headerHeight - section.getBoundingClientRect().top) / track);
      for (const {rail, start, end} of paths) {
        rail.style.setProperty("--rail-y", `${start + (end - start) * progress}px`);
      }
    } else {
      // In the flowing layout, finish the reveal while the last line is still in view.
      const text = paragraph.getBoundingClientRect();
      const available = document.documentElement.clientHeight - headerHeight;
      progress = clamp((headerHeight + available * .87 - text.top) / (text.height + available * .19));
    }
    if (progress === lastProgress) return;
    lastProgress = progress;

    const position = clamp(paths.length ? (progress - .015) / .93 : progress) * words.length;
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
  function scheduleMeasure() {
    measureNeeded = true;
    schedule();
  }
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", scheduleMeasure);
  window.addEventListener("pageshow", scheduleMeasure);
  motion.addEventListener("change", scheduleMeasure);
  document.fonts?.ready.then(scheduleMeasure);
  const resize = new ResizeObserver(scheduleMeasure);
  resize.observe(paragraph);
  resize.observe(header);
  paint();
}

function installPhotoTilt(cards, {frameSelector, tiltMax, scale, lift}) {
  const motion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const clamp = value => Math.min(1, Math.max(0, value));

  // Pointer mapping and spring integration adapted from React Bits Holo Card (David Haz).
  // https://github.com/DavidHDev/react-bits/blob/main/src/content/Components/HoloCard/HoloCard.jsx
  for (const card of cards) {
    const face = frameSelector ? card.querySelector(frameSelector) : card;
    const resting = [0, 0, 1, 0];
    const values = resting.slice();
    const velocities = [0, 0, 0, 0];
    const stiffness = [150, 150, 320, 320];
    const damping = [16, 16, 30, 30];
    let targets = resting;
    let frame = 0;
    let last = 0;

    function tick(now) {
      frame = 0;
      const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
      last = now;
      const steps = Math.ceil(dt / (1 / 240));
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (let axis = 0; axis < values.length; axis++) {
          velocities[axis] += ((targets[axis] - values[axis]) * stiffness[axis] - velocities[axis] * damping[axis]) * step;
          values[axis] += velocities[axis] * step;
        }
      }
      const settled = values.every((value, axis) => Math.abs(value - targets[axis]) < .001 && Math.abs(velocities[axis]) < .01);
      if (settled) {
        values.splice(0, values.length, ...targets);
        velocities.fill(0);
      }
      const [tiltX, tiltY, scale, lift] = values;
      face.style.transform = settled && targets === resting ? "" :
        `perspective(1100px) translateY(${lift}px) scale(${scale}) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
      if (!settled) frame = requestAnimationFrame(tick);
    }

    function wake() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    function track(event) {
      if (!motion.matches || event.pointerType === "touch") return;
      const rect = card.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left) / rect.width);
      const y = clamp((event.clientY - rect.top) / rect.height);
      targets = [(0.5 - y) * 2 * tiltMax, (x - 0.5) * 2 * tiltMax, scale, lift];
      wake();
    }

    function leave() {
      if (targets === resting) return;
      targets = resting;
      wake();
    }

    card.addEventListener("pointerenter", track);
    card.addEventListener("pointermove", track, {passive:true});
    card.addEventListener("pointerleave", leave);
    card.addEventListener("pointercancel", leave);
    motion.addEventListener("change", () => {
      if (motion.matches) return;
      cancelAnimationFrame(frame);
      frame = 0;
      targets = resting;
      values.splice(0, values.length, ...resting);
      velocities.fill(0);
      face.style.removeProperty("transform");
    });
  }
}

function installAtmosphereFilms(section) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const films = new Map();
  const header = document.querySelector(".site-head");
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const film = films.get(entry.target);
      film.visible = entry.intersectionRatio >= 0.5;
      film.sync();
    }
  }, {threshold: 0.5, rootMargin: `-${header.offsetHeight}px 0px 0px 0px`});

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
        toggle.tabIndex = film.visible ? 0 : -1;
        const inView = film.visible && !document.hidden;
        if (!inView) requestedByVisitor = false;
        const autoplay = autoplayAllowed && !reducedMotion.matches;
        if (inView && !pausedByVisitor && (autoplay || requestedByVisitor)) {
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
    toggle.tabIndex = -1;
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

function installCardSpotlight(container, cardSelector, surfaceSelector) {
  const motion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  container.addEventListener("pointermove", event => {
    if (!motion.matches || event.pointerType === "touch") return;
    const card = event.target.closest(cardSelector);
    if (!card) return;
    const surface = surfaceSelector ? card.querySelector(surfaceSelector) : card;
    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty("--spot-x", `${100 * (event.clientX - bounds.left) / bounds.width}%`);
    surface.style.setProperty("--spot-y", `${100 * (event.clientY - bounds.top) / bounds.height}%`);
  }, {passive:true});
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
  const stageLights = atmosphere.querySelector(".atmosphere-lights");
  const lightMotion = matchMedia("(prefers-reduced-motion: no-preference)");
  const lightObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || !lightMotion.matches) return;
    lightObserver.disconnect();
    lightMotion.removeEventListener("change", watchLights);
    import("./atmosphere-light-rays.js")
      .then(({installAtmosphereLightRays}) => installAtmosphereLightRays(stageLights))
      .catch(error => console.warn("Light Rays could not start:", error));
  });
  function watchLights() {
    if (lightMotion.matches) lightObserver.observe(stageLights);
    else lightObserver.disconnect();
  }
  watchLights();
  lightMotion.addEventListener("change", watchLights);
  installPhotoTilt(atmosphere.querySelectorAll(".rail-photo"), {
    frameSelector: ".rail-photo-frame", tiltMax: 9, scale: 1.055, lift: -8,
  });
}
const editorialMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

// Like React Bits Split Text, each line gets its own delayed entrance.
function installEditorialReveal(elements, {cinematic = false, trigger} = {}) {
  if (!editorialMotion.matches || !elements.length) return;
  const active = new Set();
  const targets = Array.from(elements);
  const observer = new IntersectionObserver(entries => {
    const arriving = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
    if (!arriving.length) return;
    arriving.forEach(target => observer.unobserve(target));
    const revealed = trigger ? targets : targets.filter(target => arriving.includes(target));
    revealed.forEach((element, index) => {
      const animation = element.animate(
        [
          {opacity: cinematic ? .2 : .15, translate: cinematic ? "0 21px" : "0 14px", scale: cinematic ? .965 : 1},
          {opacity: 1, translate: "none", scale: "none"},
        ],
        {duration: cinematic ? 720 : 550, delay: index * (cinematic ? 125 : 85), easing: "cubic-bezier(.22,.68,.25,1)", fill: "backwards"}
      );
      active.add(animation);
      const forget = () => active.delete(animation);
      animation.addEventListener("finish", forget, {once:true});
      animation.addEventListener("cancel", forget, {once:true});
    });
  }, {threshold: .12});
  (trigger ? [trigger] : targets).forEach(target => observer.observe(target));
  editorialMotion.addEventListener("change", () => {
    if (editorialMotion.matches) return;
    observer.disconnect();
    active.forEach(animation => animation.cancel());
  }, {once:true});
}

const menuCards = document.querySelector(".menu-cards");
if (menuCards) {
  installCardSpotlight(menuCards, ".menu-card");
  installEditorialReveal(menuCards.querySelectorAll(".menu-card"), {cinematic:true});
}
const banquetPage = document.querySelector(".vip-page");
if (banquetPage) {
  const cardSelector = "[data-event-photo]";
  installCardSpotlight(banquetPage, cardSelector);
  installPhotoTilt(banquetPage.querySelectorAll(cardSelector), {
    tiltMax: 4, scale: 1.016, lift: -5,
  });
}

const reviewRow = document.querySelector(".review-row");
if (reviewRow) {
  installCardSpotlight(reviewRow, ".review-card");
  installPhotoTilt(reviewRow.querySelectorAll(".review-card"), {
    tiltMax: 4, scale: 1.012, lift: -5,
  });
}

const about = document.querySelector(".about");
if (about) {
  const copy = about.querySelector(".about-copy");
  new IntersectionObserver(([entry]) => {
    copy.classList.toggle("is-in-view", entry.isIntersecting);
  }).observe(copy);

  const gallery = about.querySelector(".about-gallery");
  const photos = gallery.querySelectorAll(".about-photo");
  const title = copy.querySelector("h2");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  installPhotoTilt(photos, {
    frameSelector: ".about-photo-frame", tiltMax: 8, scale: 1.022, lift: -11,
  });
  installCardSpotlight(gallery, ".about-photo", ".about-photo-frame");
  installEditorialReveal(title.children, {trigger:title});
  installEditorialReveal(copy.querySelectorAll("p:not(.overline)"));
  installEditorialReveal(photos, {cinematic:true, trigger:gallery});
  installEditorialReveal(about.querySelectorAll(".about-signoff"));

  const booking = copy.querySelector(".about-booking");
  const magnetic = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const resetMagnet = () => {
    booking.style.removeProperty("--booking-x");
    booking.style.removeProperty("--booking-y");
  };
  booking.addEventListener("pointermove", event => {
    if (!magnetic.matches || event.pointerType === "touch") return;
    const {x,y,width,height} = booking.getBoundingClientRect();
    const offset = (cursor, edge, size, range) => Math.max(-range, Math.min(range, ((cursor - edge) / size - .5) * 2 * range));
    booking.style.setProperty("--booking-x", `${offset(event.clientX, x, width, 6)}px`);
    booking.style.setProperty("--booking-y", `${offset(event.clientY, y, height, 4)}px`);
  }, {passive:true});
  booking.addEventListener("pointerleave", resetMagnet);
  booking.addEventListener("pointercancel", resetMagnet);
  magnetic.addEventListener("change", resetMagnet);

  let raysRequested = false;
  const raysObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting) || reduced.matches) return;
    raysObserver.disconnect();
    raysRequested = true;
    import("./about-side-rays.js").then(({installSideRays}) => installSideRays(about)).catch(error => {
      console.warn("Side Rays could not start:", error);
    });
  });
  function syncRayLoading() {
    if (reduced.matches) raysObserver.disconnect();
    else if (!raysRequested) raysObserver.observe(about);
  }
  syncRayLoading();
  reduced.addEventListener("change", syncRayLoading);
}
