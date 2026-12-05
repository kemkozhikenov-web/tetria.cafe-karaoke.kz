"""Render the private review site from local content, using only Python's standard library."""
import json
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import urlencode, urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
TEMPLATES = ROOT / "templates"


def read_json(name):
    return json.loads((ROOT / "data" / name).read_text())


def render(template, **values):
    return Template((TEMPLATES / template).read_text()).substitute(values)


def icon(name, extra=""):
    return f'<svg class="icon {extra}" aria-hidden="true" focusable="false"><use href="#i-{name}"></use></svg>'


def picture(prefix, name, alt, sizes, widths=(420, 840)):
    base = f"{prefix}assets/images/{name}"
    small, large = widths
    return (f'<img loading="lazy" decoding="async" src="{base}-{large}.webp" '
            f'srcset="{base}-{small}.webp {small}w, {base}-{large}.webp {large}w" '
            f'sizes="{sizes}" alt="{escape(alt, quote=True)}">')


def atmosphere_video(name, label):
    return render("atmosphere-video.html", name=name, label=escape(label, quote=True),
                  play=icon("video-play"), pause=icon("video-pause"))


VENUE = read_json("venue.json")
LINKS = VENUE["links"]
MENU = read_json("menu.json")["groups"]
EVENTS = read_json("events.json")
CATEGORIES = {
    "main": ("Основное меню", "lunch"),
    "breakfast": ("Завтраки", "morning"),
    "drinks": ("Напитки", "drinks"),
    "sharing": ("Блюда на компанию", "sharing"),
}
ICONS = {key: icon(key) for key in ("arrow", "back", "down", "up", "external", "pin", "sprig")}
SOCIAL_ICONS = {"WhatsApp": "whatsapp", "Instagram": "instagram", "2ГИС": "pin"}


def social_links():
    return "".join(
        f'<a class="social-button" href="{LINKS[label]}" target="_blank" rel="noopener noreferrer">'
        f'{icon(glyph)}<span class="social-label"><span>{label}</span>'
        f'<span aria-hidden="true">{label}</span></span></a>'
        for label, glyph in SOCIAL_ICONS.items()
    )


def page(destination, title, description, body, section="", event_styles=False):
    prefix = "../" * len(destination.parent.parts)
    home = "" if not prefix else prefix + "index.html"
    destinations = [(home + "#menu", "Меню", "menu"),
                    (prefix + "karaoke/index.html", "VIP-караоке зал", "vip"),
                    (home + "#contacts", "Контакты", "contacts"), (home + "#about", "О нас", "about")]
    nav = []
    for url, label, key in destinations:
        active = ' aria-current="location"' if key == section else ""
        nav.append(f'<a href="{url}"{active}>{label}</a>')
    styles = ["menu-motion.css"] if section == "menu" else []
    if event_styles:
        styles.append("events.css")
    markup = render("base.html", root=prefix, title=title, description=description, body=body,
                    menu_css="".join(f'\n  <link rel="stylesheet" href="{prefix}assets/{name}">' for name in styles),
                    map=LINKS["2ГИС"], icons=(TEMPLATES / "symbols.html").read_text(),
                    mark=f'<img src="{prefix}assets/mark.svg" alt="" width="29" height="35">',
                    nav="".join(nav), pin=icon("pin"), up=icon("up"))
    target = PUBLIC / destination
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(markup)


def home_page():
    cards = []
    for slug, (name, photo) in CATEGORIES.items():
        img = picture("", photo, "", "(max-width:460px) 88vw, (max-width:900px) 43vw, 300px")
        cards.append(f'<a class="menu-card" href="menu/{slug}/index.html">'
                     f'<div class="card-image">{img}</div>'
                     f'<div class="card-title"><h3>{name}</h3>'
                     f'<span class="card-action">Смотреть меню {icon("arrow")}</span></div></a>')
    rail_sizes = "(max-width:720px) 44vw, (max-width:1050px) 18vw, 212px"
    booking_message = "Здравствуйте! Хотелось бы забронировать столик в Tétria. Подскажите, пожалуйста, есть ли свободные места?"
    whatsapp = urlsplit(LINKS["WhatsApp"])
    booking_url = whatsapp._replace(query=urlencode({"text": booking_message})).geturl()
    body = render("home.html", **ICONS, cards="".join(cards), social=social_links(),
                  booking_url=escape(booking_url, quote=True),
                  address=escape(VENUE["address"]), map=LINKS["2ГИС"], whatsapp=LINKS["WhatsApp"],
                  **{field: escape(str(value)) for field, value in VENUE["listing"].items()},
                  review_url=f'{VENUE["listing"]["reviews_url"]}?reviewId={VENUE["listing"]["review_id"]}',
                  coffee=atmosphere_video("coffee", "Приготовление кофе"),
                  pasta=atmosphere_video("pasta", "Приготовление пасты"),
                  green_toast=picture("", "party-green-toast", "Гости поднимают бокалы с зелёными напитками", rail_sizes, (420, 470)),
                  terrace_toast=picture("", "party-terrace-toast", "Гости поднимают бокалы за праздничным столом на светлой террасе", rail_sizes, (420, 485)),
                  party_toast=picture("", "party-toast", "Гости улыбаются и поднимают бокалы", rail_sizes, (420, 720)),
                  party_celebration=picture("", "party-celebration", "Гости танцуют в зале Tétria", rail_sizes, (420, 720)),
                  party_pizza=picture("", "party-pizza", "Пицца и праздничная сервировка с надписью «Гуляем до утра»", rail_sizes, (420, 720)),
                  party_group=picture("", "party-group", "Гости собрались за праздничным столом", rail_sizes, (420, 720)),
                  outside=picture("", "exterior", "Вход в Tétria с улицы", "(max-width:720px) 90vw, 40vw"))
    page(Path("index.html"), "Tétria — кафе, терраса и VIP-караоке в Астане",
         "Кафе Tétria на улице Акмешит в Астане. Меню, завтраки, терраса и отдельный VIP-караоке зал.", body)


def tenge(value):
    return f"{value:,}".replace(",", " ") + " ₸"


def price_text(item):
    if isinstance(item["price"], list):
        labels = item.get("variant_labels", [])
        if len(labels) != len(item["price"]) or not all(labels):
            raise ValueError(f"Для каждой цены нужны подтверждённые варианты: {item['name']}")
        return "".join(f'<span>{escape(label)} — {tenge(price)}</span>'
                       for label, price in zip(labels, item["price"]))
    return tenge(item["price"])


def menu_page(slug, category):
    tabs = []
    for key, (label, _) in CATEGORIES.items():
        active = ' aria-current="page"' if key == slug else ""
        indicator = '<span class="category-indicator" aria-hidden="true"></span>' if active else ""
        tabs.append(f'<a href="../{key}/index.html"{active}>{label}{indicator}</a>')
    links, sections = [], []
    for group in MENU:
        if group["category"] != slug:
            continue
        name = escape(group["name"])
        anchor = f'group-{len(sections) + 1}'
        links.append(f'<a href="#{anchor}">{name}</a>')
        rows = []
        for item in group["items"]:
            if item.get("hold"):
                continue
            detail = f'<small>{escape(item["detail"])}</small>' if item.get("detail") else ""
            rows.append(f'<li><div><span>{escape(item["name"])}</span>{detail}</div>'
                        f'<span class="price">{price_text(item)}</span></li>')
        sections.append(f'<section id="{anchor}"><h2>{name}</h2><ul class="dishes">{"".join(rows)}</ul></section>')
    note = '<p class="menu-note">Блюда на компанию готовятся по предзаказу.</p>' if slug == "sharing" else ""
    group_nav = (f'<aside class="menu-index"><nav aria-label="Разделы категории">{"".join(links)}</nav></aside>'
                 if len(links) > 1 else "")
    body = render("menu.html", root="../../", category=category, group_nav=group_nav,
                  tabs="".join(tabs), note=note, groups="".join(sections), back=icon("back"),
                  column_class=" menu-groups-wide" if len(sections) > 2 else "")
    page(Path("menu") / slug / "index.html", f"{category} — Tétria", f"{category} кафе Tétria в Астане.", body, "menu")


def event_media_link(full, caption, content, classes):
    return (f'<a class="{classes} media-card" href="{full}" data-event-photo aria-haspopup="dialog" '
            f'data-photo-caption="{escape(caption, quote=True)}" '
            f'aria-label="{escape(f"Увеличить · {caption}", quote=True)}">{content}</a>')


def event_photo(name, caption):
    image = picture("../", name, caption, "(max-width:720px) 44vw, 25vw")
    full = f"../assets/images/{name}-840.webp"
    return event_media_link(full, caption, image + f'<span class="event-enlarge">{icon("external")}</span>',
                            "event-image")


def event_gallery(photos):
    return "".join(f'<figure>{event_photo(name, caption)}<figcaption>{escape(caption)}</figcaption></figure>'
                   for name, caption in photos)


def event_poster(name, caption, width, height):
    full = f"../assets/images/{name}.jpg"
    image = (f'<img src="{full}" width="{width}" height="{height}" loading="lazy" decoding="async" '
             f'alt="{escape(caption, quote=True)}">')
    return event_media_link(full, caption, image + f'<span class="event-enlarge">{icon("external")}</span>',
                            "event-image event-poster")


def new_year_cards():
    cards = []
    for offer in EVENTS["new_year"]:
        budget = tenge(offer["price"])
        content = (f'<span class="event-offer-label">Бюджет</span><strong>{budget}</strong>'
                   f'<span class="card-action">Открыть меню {icon("external")}</span>')
        cards.append(event_media_link(f'../assets/images/menu-{offer["price"]}.jpg',
                                      f"Новогоднее меню · {budget}", content, "event-offer"))
    return "".join(cards)


def event_groups(groups):
    def lines(items):
        return "<ul>" + "".join(f"<li>{escape(item)}</li>" for item in items) + "</ul>"

    rendered = []
    for group in groups:
        label = f'<p class="event-choice-label">{escape(group["choice_label"])}</p>' if group.get("choice_label") else ""
        choices = lines(group["choices"]) if group.get("choices") else ""
        included = lines(group["items"]) if group.get("items") else ""
        rendered.append(f'<section><h2>{escape(group["title"])}</h2>{label}{choices}{included}</section>')
    return "".join(rendered)


def event_menu_pages():
    for offer in EVENTS["new_year"]:
        price = tenge(offer["price"])
        body = render("event-menu.html", **ICONS, return_url="../../index.html#new-year",
                      return_label="К новогоднему меню", heading="Новогоднее меню",
                      prices=f'<p><span>На {offer["guests"]} человек</span><strong>{price}</strong></p>',
                      notice="Даты, доступность и условия выбора блюд уточняются у администратора.",
                      groups=event_groups(offer["groups"]),
                      footer=f'<a class="text-link" href="../../index.html#request">Обсудить мероприятие {icon("arrow")}</a>')
        page(Path("karaoke/menu") / str(offer["price"]) / "index.html",
             f"Новогоднее меню · {price} — Tétria", "Состав новогоднего меню на 10 человек.", body, "vip", event_styles=True)

    offer = EVENTS["for_two"]
    prices = "".join(f'<p><span>{escape(item["label"])}</span><strong>{tenge(item["price"])}</strong></p>'
                     for item in offer["variants"])
    body = render("event-menu.html", **ICONS, return_url="../../index.html#menu", return_label="К меню",
                  heading="Сет «Для нас двоих»", prices=prices,
                  notice="Актуальность предложения уточняйте у администратора.", groups=event_groups(offer["groups"]),
                  footer=f'<a class="text-link" href="{LINKS["WhatsApp"]}" target="_blank" rel="noopener noreferrer">Уточнить в WhatsApp {icon("external")}</a>')
    page(Path("menu/offers/index.html"), "Сет «Для нас двоих» — Tétria",
         "Состав и варианты сета «Для нас двоих».", body, "menu", event_styles=True)


def vip_page():
    hero_image = "../assets/images/banquet-terrace.webp"
    caption = "Праздничная сервировка на террасе Tétria"
    photo = f'<img src="{hero_image}" width="543" height="695" fetchpriority="high" alt="{caption}">'
    banquet = (f'<figure>{event_media_link(hero_image, caption, photo, "event-image banquet-photo")}'
               f'<figcaption>Терраса Tétria</figcaption></figure>')
    menu_text = "".join(
        f'<details><summary>{tenge(offer["price"])} · На {offer["guests"]} человек</summary>'
        f'<div class="event-menu-paper">{event_groups(offer["groups"])}</div></details>'
        for offer in EVENTS["new_year"]
    )
    body = render("karaoke.html", root="../", **ICONS, wa=LINKS["WhatsApp"], banquet=banquet,
                  birthday_poster=event_poster("birthday-discount-15", "Скидка 15% на день рождения на террасе", 738, 1311),
                  corporate_poster=event_poster("corporate-events", "Афиша новогодних банкетов Tétria", 738, 1243),
                  new_year_text=menu_text,
                  terrace_gallery=event_gallery([
                      ("event-hearts", "Стол с розовой сервировкой и шарами-сердцами"),
                      ("event-flowers", "Цветы и праздничная сервировка на террасе"),
                      ("event-table", "Накрытый стол на террасе"),
                      ("event-serving", "Детали праздничной подачи"),
                  ]),
                  new_year_cards=new_year_cards())
    page(Path("karaoke/index.html"), "VIP-караоке зал и банкеты — Tétria",
         "Посмотрите VIP-караоке зал, фотографии террасы и новогодние меню Tétria.", body, "vip", event_styles=True)


if __name__ == "__main__":
    home_page()
    for key, (name, _) in CATEGORIES.items():
        menu_page(key, name)
    vip_page()
    event_menu_pages()
