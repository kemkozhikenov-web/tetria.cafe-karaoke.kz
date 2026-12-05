"use strict";

function installEventForm(form) {
  const eventKind = form.elements.event;
  const other = form.elements.other;
  const otherField = document.querySelector("#other-field");
  const date = form.elements.date;
  const guests = form.elements.guests;
  const slider = document.querySelector("#guest-slider");
  const guestToggle = document.querySelector("#guest-other-toggle");
  const guestOther = document.querySelector("#guest-other-field");
  const sliderField = slider.closest(".guest-slider-field");
  const guestCount = document.querySelector("#guest-count");
  const preview = document.querySelector("#message-preview");
  const message = document.querySelector("#message");
  const status = document.querySelector("#copy-status");
  const send = document.querySelector("#send-wa");
  const dateFormat = new Intl.DateTimeFormat("ru-RU", {dateStyle:"long", timeZone:"UTC"});
  const astanaDay = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Almaty", year:"numeric", month:"2-digit", day:"2-digit"});

  function updateHeadcount() {
    const manual = !guests.disabled;
    const count = manual ? guests.valueAsNumber : slider.valueAsNumber;
    const valid = Number.isSafeInteger(count) && count >= 1;
    guests.setCustomValidity(manual && guests.value && !valid ? "Укажите целое положительное число гостей." : "");
    guestCount.value = valid ? String(count) : "—";
    slider.style.setProperty("--guest-fill", `${(slider.valueAsNumber - 1) * 100 / (Number(slider.max) - 1)}%`);
  }

  function toggleGuestInput() {
    const manual = guests.disabled;
    guests.disabled = !manual;
    guests.required = manual;
    slider.disabled = manual;
    sliderField.hidden = manual;
    guestOther.hidden = !manual;
    guestToggle.setAttribute("aria-expanded", String(manual));
    guestToggle.textContent = manual ? "К ползунку" : "Другое";
    if (manual) {
      guests.value = slider.value;
      guests.focus();
      guests.select();
    }
    updateHeadcount();
    invalidate();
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
  form.hidden = false;
  toggleOther();
  updateHeadcount();
  const validDate = installEventCalendar(date, () => astanaDay.format(new Date()));
  slider.addEventListener("input", updateHeadcount);
  guests.addEventListener("input", updateHeadcount);
  guestToggle.addEventListener("click", toggleGuestInput);
  eventKind.addEventListener("change", toggleOther);
  other.addEventListener("input", toggleOther);
  form.addEventListener("input", invalidate);
  form.addEventListener("change", invalidate);
  form.addEventListener("submit", event => {
    event.preventDefault();
    toggleOther();
    updateHeadcount();
    if (!form.reportValidity() || !validDate()) return;
    const occasion = other.disabled ? eventKind.value : other.value.trim();
    const selectedDate = dateFormat.format(new Date(date.value + "T12:00:00Z"));
    const lines = [
      "Здравствуйте! Хочу обсудить мероприятие в VIP-караоке зале Tétria.",
      "", "Событие: " + occasion, "Желаемая дата: " + selectedDate,
      "Количество гостей: " + (guests.disabled ? slider.value : guests.valueAsNumber)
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
    toggleOther();
    updateHeadcount();
    invalidate();
  });
}

function installEventCalendar(input, localToday) {
  const toggle = document.querySelector("#calendar-toggle");
  const calendar = document.querySelector("#event-calendar");
  const title = document.querySelector("#calendar-month");
  const valueLabel = document.querySelector("#calendar-value");
  const error = document.querySelector("#event-date-error");
  const days = document.querySelector("#calendar-days");
  const previous = calendar.querySelector('[data-month="-1"]');
  const next = calendar.querySelector('[data-month="1"]');
  const monthLabel = new Intl.DateTimeFormat("ru-RU", {month:"long", year:"numeric", timeZone:"UTC"});
  const selectedLabel = new Intl.DateTimeFormat("ru-RU", {dateStyle:"long", timeZone:"UTC"});
  const dayLabel = new Intl.DateTimeFormat("ru-RU", {dateStyle:"full", timeZone:"UTC"});
  const utcDate = iso => new Date(`${iso}T00:00:00Z`);
  const isoDate = date => date.toISOString().slice(0, 10);
  let month;

  function monthOf(day) {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1));
  }

  function close(focusTarget) {
    calendar.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    focusTarget.focus({preventScroll:true});
  }

  function render(focusDate) {
    const today = localToday();
    const monthKey = isoDate(month).slice(0, 7);
    const currentMonth = today.slice(0, 7);
    const year = month.getUTCFullYear();
    const monthIndex = month.getUTCMonth();
    const start = monthKey === currentMonth ? Number(today.slice(8)) : 1;
    const selected = input.value >= today && input.value.startsWith(monthKey);
    const entry = focusDate || (selected ? input.value : isoDate(new Date(Date.UTC(year, monthIndex, start))));
    const leadingDays = (month.getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    title.textContent = monthLabel.format(month);
    previous.disabled = monthKey <= currentMonth;
    next.disabled = year === 9999 && monthIndex === 11;
    days.replaceChildren();
    for (let i = 0; i < leadingDays; i++) {
      const blank = document.createElement("span");
      blank.setAttribute("aria-hidden", "true");
      days.append(blank);
    }
    let tabbable;
    for (let day = 1; day <= length; day++) {
      const value = new Date(Date.UTC(year, monthIndex, day));
      const iso = isoDate(value);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = day;
      button.dataset.date = iso;
      button.setAttribute("aria-label", dayLabel.format(value));
      button.setAttribute("aria-pressed", String(input.value === iso));
      if (iso === today) button.setAttribute("aria-current", "date");
      button.disabled = iso < today;
      button.tabIndex = iso === entry ? 0 : -1;
      if (iso === entry) tabbable = button;
      days.append(button);
    }
    return tabbable;
  }

  toggle.addEventListener("click", () => {
    if (!calendar.hidden) {
      close(toggle);
      return;
    }
    const today = localToday();
    month = monthOf(utcDate(input.value && input.value >= today ? input.value : today));
    calendar.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    render()?.focus();
  });
  calendar.addEventListener("click", event => {
    const chosen = event.target.closest("button[data-date]");
    if (chosen) {
      input.value = chosen.dataset.date;
      valueLabel.textContent = selectedLabel.format(utcDate(input.value));
      error.hidden = true;
      toggle.removeAttribute("aria-invalid");
      toggle.removeAttribute("aria-describedby");
      close(toggle);
      input.dispatchEvent(new Event("change", {bubbles:true}));
      return;
    }
    const nav = event.target.closest("button[data-month]");
    if (!nav) return;
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + Number(nav.dataset.month), 1));
    const entry = render();
    if (nav.disabled) entry?.focus();
  });
  calendar.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      close(toggle);
      return;
    }
    const current = event.target.closest("button[data-date]");
    const move = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}[event.key];
    if (!current || !move) return;
    event.preventDefault();
    const day = utcDate(current.dataset.date);
    day.setUTCDate(day.getUTCDate() + move);
    const target = isoDate(day);
    if (day.getUTCFullYear() > 9999 || target < localToday()) return;
    month = monthOf(day);
    render(target)?.focus();
  });
  return () => {
    if (input.value && input.value >= localToday()) return true;
    error.hidden = false;
    toggle.setAttribute("aria-invalid", "true");
    toggle.setAttribute("aria-describedby", error.id);
    toggle.focus();
    return false;
  };
}

function installEventGallery(dialog) {
  const image = dialog.querySelector("img");
  const caption = dialog.querySelector("#event-photo-caption");
  const viewport = dialog.querySelector(".event-photo-viewport");
  const canvas = dialog.querySelector(".event-photo-canvas");
  const zoomOut = dialog.querySelector('[data-zoom="out"]');
  const zoomIn = dialog.querySelector('[data-zoom="in"]');
  const close = dialog.querySelector("[data-photo-close]");
  const maxScale = 4;
  let opener;
  let closing = false;
  let scale = 1;
  let pinch;

  function resizeImage(nextScale, point) {
    if (!image.naturalWidth) return;
    const view = viewport.getBoundingClientRect();
    const oldImage = image.getBoundingClientRect();
    const anchor = point ?? {x: view.left + view.width / 2, y: view.top + view.height / 2};
    const relativeX = oldImage.width ? (anchor.x - oldImage.left) / oldImage.width : .5;
    const relativeY = oldImage.height ? (anchor.y - oldImage.top) / oldImage.height : .5;
    const padding = getComputedStyle(canvas);
    const fitWidth = view.width - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight);
    const fitHeight = view.height - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
    const fit = Math.min(fitWidth / image.naturalWidth, fitHeight / image.naturalHeight, 1);
    scale = Math.min(maxScale, Math.max(1, nextScale));
    image.width = Math.round(image.naturalWidth * fit * scale);
    image.height = Math.round(image.naturalHeight * fit * scale);
    const newImage = image.getBoundingClientRect();
    viewport.scrollLeft += newImage.left + relativeX * newImage.width - anchor.x;
    viewport.scrollTop += newImage.top + relativeY * newImage.height - anchor.y;
    zoomOut.disabled = scale <= 1;
    zoomIn.disabled = scale >= maxScale;
  }

  function touchDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
  }

  async function dismiss() {
    if (closing) return;
    closing = true;
    dialog.classList.remove("is-visible");
    await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
    dialog.close();
  }

  document.querySelector(".vip-page").addEventListener("click", event => {
    const link = event.target.closest("[data-event-photo]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
        || event.shiftKey || event.altKey || typeof dialog.showModal !== "function") return;
    event.preventDefault();
    opener = link;
    caption.textContent = link.dataset.photoCaption;
    image.hidden = true;
    zoomIn.disabled = zoomOut.disabled = true;
    dialog.showModal();
    dialog.getBoundingClientRect();
    dialog.classList.add("is-visible");
    image.src = link.href;
  });
  image.addEventListener("load", () => {
    image.hidden = false;
    resizeImage(1);
  });
  zoomIn.addEventListener("click", () => resizeImage(scale + .75));
  zoomOut.addEventListener("click", () => resizeImage(scale - .75));
  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", event => {
    if (!event.target.closest("button, img")) dismiss();
  });
  viewport.addEventListener("touchstart", event => {
    if (event.touches.length !== 2) return;
    const distance = touchDistance(event.touches);
    if (!distance) return;
    event.preventDefault();
    pinch = {distance, scale};
  }, {passive: false});
  viewport.addEventListener("touchmove", event => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const [first, second] = event.touches;
    resizeImage(pinch.scale * touchDistance(event.touches) / pinch.distance, {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2,
    });
  }, {passive: false});
  for (const name of ["touchend", "touchcancel"]) {
    viewport.addEventListener(name, () => { pinch = null; });
  }
  window.addEventListener("resize", () => {
    if (dialog.open) resizeImage(scale);
  });
  dialog.addEventListener("close", () => {
    closing = false;
    pinch = null;
    image.removeAttribute("src");
    image.removeAttribute("width");
    image.removeAttribute("height");
    opener?.focus({preventScroll: true});
  });
}

installEventForm(document.querySelector("#event-form"));
installEventGallery(document.querySelector("#event-photo-dialog"));
