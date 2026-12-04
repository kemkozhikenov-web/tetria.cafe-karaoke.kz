"use strict";

function installWordReveal(paragraph) {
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

  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let lastCount = -1;
  function paint() {
    frame = 0;
    const top = paragraph.getBoundingClientRect().top;
    const height = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (height * .9 - top) / (height * .54)));
    const count = preference.matches ? words.length : Math.round(progress * words.length);
    if (count === lastCount) return;
    words.forEach((word, i) => word.classList.toggle("lit", i < count));
    lastCount = count;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  paint();
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule);
  preference.addEventListener("change", schedule);
  document.fonts?.ready.then(schedule);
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

const paragraph = document.querySelector(".reveal");
if (paragraph) installWordReveal(paragraph);
const eventForm = document.querySelector("#event-form");
if (eventForm) installEventForm(eventForm);
