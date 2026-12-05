"""Render the private review site from local content, using only Python's standard library."""
import json
from html import escape
from pathlib import Path
from string import Template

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


def page(destination, title, description, body, section=""):
    prefix = "../" * len(destination.parent.parts)
    home = "" if not prefix else prefix + "index.html"
    destinations = [(home + "#menu", "Меню", "menu"),
                    (prefix + "karaoke/index.html", "VIP-караоке зал", "vip"),
                    (home + "#contacts", "Контакты", "contacts"), (home + "#about", "О нас", "about")]
    nav = []
    for url, label, key in destinations:
        active = ' aria-current="location"' if key == section else ""
        nav.append(f'<a href="{url}"{active}>{label}</a>')
    markup = render("base.html", root=prefix, title=title, description=description, body=body,
                    menu_css=f'\n  <link rel="stylesheet" href="{prefix}assets/menu-motion.css">' if section == "menu" else "",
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
    body = render("home.html", **ICONS, cards="".join(cards), social=social_links(),
                  address=escape(VENUE["address"]), map=LINKS["2ГИС"], whatsapp=LINKS["WhatsApp"],
                  **{field: escape(str(value)) for field, value in VENUE["listing"].items()},
                  review_url=f'{VENUE["listing"]["reviews_url"]}?reviewId={VENUE["listing"]["review_id"]}',
                  coffee=atmosphere_video("coffee", "Приготовление кофе"),
                  pasta=atmosphere_video("pasta", "Приготовление пасты"),
                  party_toast=picture("", "party-toast", "Гости улыбаются и поднимают бокалы", rail_sizes, (420, 720)),
                  party_celebration=picture("", "party-celebration", "Гости танцуют в зале Tétria", rail_sizes, (420, 720)),
                  party_pizza=picture("", "party-pizza", "Пицца и праздничная сервировка с надписью «Гуляем до утра»", rail_sizes, (420, 720)),
                  party_group=picture("", "party-group", "Гости собрались за праздничным столом", rail_sizes, (420, 720)),
                  hall=picture("", "hall", "Роспись и светлые кресла в общем зале", "45vw"),
                  terrace=picture("", "terrace", "Панорамные окна террасы", "30vw"),
                  outside=picture("", "exterior", "Вход в Tétria с улицы", "(max-width:720px) 90vw, 40vw"))
    page(Path("index.html"), "Tétria — кафе, терраса и VIP-караоке в Астане",
         "Кафе Tétria на улице Акмешит в Астане. Меню, завтраки, терраса и отдельный VIP-караоке зал.", body)


def price_text(item):
    def tenge(value):
        return f"{value:,}".replace(",", " ") + " ₸"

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


def vip_page():
    capacity = VENUE["capacity"]
    if capacity is not None and (type(capacity) is not int or capacity < 1):
        raise ValueError("capacity must be a verified positive integer or null")
    hint = f"Вместимость зала — до {capacity} гостей." if capacity else "Укажите желаемое число гостей. Возможность размещения уточнит администратор."
    body = render("karaoke.html", root="../", **ICONS, wa=LINKS["WhatsApp"],
                  capacity=capacity or "", guest_hint=hint,
                  banquet=picture("../", "banquet", "Праздничная сервировка длинного стола в VIP-зале", "(max-width:720px) 90vw, 45vw"),
                  room=picture("../", "dining", "Светлые кресла у банкетных столов и экран караоке", "45vw"),
                  party=picture("../", "karaoke", "Цветные огни караоке над столиками VIP-зала", "45vw"))
    page(Path("karaoke/index.html"), "VIP-караоке зал и банкеты — Tétria",
         "Посмотрите VIP-караоке зал Tétria и подготовьте заявку на свой праздник в WhatsApp.", body, "vip")


if __name__ == "__main__":
    home_page()
    for key, (name, _) in CATEGORIES.items():
        menu_page(key, name)
    vip_page()
