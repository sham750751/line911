#!/usr/bin/env python3
import argparse
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "app/src/main/assets"
CATEGORIES = {
    "flamingo": "Кокаиновые фламинго", "card": "Коллекционные карточки",
    "waink": "Сканирование WAiNK", "magazine": "Журналы, книги и комиксы",
    "meditation": "Медитация", "underwater": "Подводные находки",
    "kenton": "Наборы Кентона", "playlist": "Уникальные плейлисты",
    "hoop": "Баскетбольные кольца", "bret": "Охотничьи задания Брета",
    "stunt": "Трюки и прыжки", "race": "Гонки", "drone": "Гонки дронов",
    "range": "Стрельбища", "arcade": "Игровые автоматы, бильярд и мини-гольф",
    "gang": "Укрытия банд", "bank": "Банки и хранилища",
    "smash": "Быстрые ограбления", "store": "Магазины для ограбления",
    "fence": "Скупщики и Pay ’n’ Spray", "other": "Прочие точки",
    "package": "Спрятанные пакеты", "meteorite": "Метеориты",
    "treasure": "Сокровища", "bottle": "Послания в бутылках",
    "bookswap": "Обмен книгами", "mural": "Муралы 1010",
    "streetart": "Граффити Ahol", "vehicle": "Редкий транспорт",
    "bridge": "Полёты под мостами", "knife": "Полёты на ноже",
    "basejump": "Прыжки с парашютом", "fishing": "Рыбалка", "hunting": "Охота",
    "event": "Случайные события", "safe": "Сейфы", "towatm": "Буксируемые банкоматы",
    "payday": "Офисы микрозаймов", "weapon": "Оружие и боеприпасы",
    "safehouse": "Жильё и гаражи", "shop": "Магазины и услуги",
    "food": "Рестораны, бары и клубы", "hotel": "Отели", "transport": "Транспорт",
    "civic": "Полиция, больницы и учреждения", "leisure": "Спорт и отдых",
    "nature": "Природные места", "building": "Здания и ориентиры",
}
GROUPS = {"Collectibles": "Коллекции", "Activities": "Занятия", "Crime": "Ограбления",
          "Places": "Места и услуги", "Other": "Прочее"}
AREAS = {
    "Vice City": "Вайс-Сити", "Vice Beach": "Вайс-Бич", "Crosstown": "Кросстаун",
    "Bayside": "Бэйсайд", "Balsero": "Балсеро", "La Perle": "Ла-Перль",
    "Hamlet": "Хэмлет", "Salton": "Салтон", "Southside": "Саутсайд",
    "Port Gellhorn": "Порт-Геллхорн", "Waxman Island": "Уэксмен",
    "Stockyard": "Сток-ярд", "Belville": "Белвилл", "Ambrosia": "Амброзия",
    "Capri": "Капри", "Leonida Keys": "Леонида-Кис", "Leonida": "Леонида",
    "Downtown": "Даунтаун", "Key Lento": "Ки-Ленто", "Ocean Beach": "Оушен-Бич",
    "Leaf Links": "Лиф-Линкс", "Waning Sands": "Уэйнинг-Сэндс",
    "Peacock Bay": "Пикок-Бэй", "Rialto Islands": "Острова Риальто",
}
DETAILED = {
    "vehicle-spawn-074": {
        "area": "Crosstown",
        "description": "Emperor Sultan с исходным номером SPD DMN. Ориентир — кузовня SHUNTER / BODY SHOP на Caledonia Boulevard. В начале главы 3 здесь найден экземпляр с нитро, высоким антикрылом, каркасом безопасности и чёрными крестами на фарах.",
        "aliases": "султан спид демон кросстаун гоночный султан нитро",
    },
    "garage-019": {
        "description": "Гараж в проезде рядом с кузовней SHUNTER на Caledonia Boulevard. Участники GTA+ могут забрать здесь Annis Venturas BLVD Elegy вместе с гаражом.",
        "aliases": "шунтер кузовня гараж каледония",
    },
    "vehicle-request-012": {
        "area": "Waxman Island",
        "description": "Заказ Рэнди. Жёлтая Coquette D10 на западных доках склада Chatfield. Проверь край причала за красным контейнером у бочек, затем оранжевый контейнер у будки. Ворота открываются изнутри у белой будки.",
        "aliases": "рэнди рэйнди кокуэт корвет желтая coquette d10",
    },
    "vehicle-request-016": {
        "area": "Hamlet",
        "description": "Заказ Рэнди. Красный Gauntlet Hellfire в дальнем углу свалки M7, рядом с синим контейнером и металлическими воротами. Сначала открой ворота изнутри.",
        "aliases": "рэнди гаунтлет хеллфаер хеллфайр свалка м7",
    },
    "safe-028": {
        "area": "Waxman Island",
        "description": "Код 5800. Сейф в офисе склада Chatfield, вход по лестнице. В офисе также лежит пистолет Quarter Mile ES9.",
        "aliases": "код 5800 уэксмен чатфилд",
    },
    "safe-036": {
        "area": "Hamlet",
        "description": "Код 7777. Сейф в офисе с белой рольставней у жёлтого школьного автобуса, свалка M7.",
        "aliases": "код 7777 свалка м7",
    },
    "standout-vehicle-051": {
        "area": "Waxman Island",
        "description": "Фиолетовый Progen Purple Drank Emerus в открытом грузовом контейнере склада Chatfield. Экземпляр без трекера.",
        "aliases": "фиолетовая фиолетовый эмэрус эмерус без трекера",
    },
    "garage-016": {
        "area": "La Perle",
        "description": "В главе 3 открой ноутбук в квартире Бэйсайда, выбрав Muffins → Queen → 15. В сообщении неизвестного контакта найдёшь код 92665. Гараж находится в Ла-Перль, за Auntie’s Place. Внутри розовый Pfister Growler Ванессы.",
        "aliases": "порше розовый гроулер ванесса код 92665 шифр ноутбука",
    },
}
TYPES = {"Standout vehicle": "Редкий транспорт", "Garage": "Гараж", "Safe": "Сейф",
         "Weapon pickup": "Оружие", "Clothes shop": "Магазин одежды",
         "Random event": "Случайное событие", "Collectible card": "Коллекционная карточка",
         "Safehouse": "Убежище", "Landmark": "Ориентир", "Food and drink": "Еда и напитки",
         "Yellow Loot Box": "Жёлтый ящик с добычей", "Unique Weapon": "Уникальное оружие",
         "Scoop Container": "Контейнер SCOOP", "Vehicle request": "Заказ на транспорт",
         "Vehicle spawn": "Место появления транспорта", "Fence": "Скупщик",
         "Under the bridge": "Полёт под мостом", "Gang operation": "Укрытие банды",
         "Gang Operation": "Укрытие банды", "Gang compound": "База банды",
         "Knife flight": "Полёт на ноже", "Basketball hoop": "Баскетбольное кольцо",
         "Smash 'n' Grab": "Быстрое ограбление", "Car Meet": "Автосходка"}
ALIASES = {
    "emperor": "император эмперор", "sultan": "султан салтан",
    "coquette": "кокуэт кокуэте корвет", "hellfire": "хеллфаер хеллфайр",
    "gauntlet": "гаунтлет", "tulip": "тулип тюлип тюльпан",
    "growler": "гроулер граулер", "mamba": "мамба", "thrax": "тракс",
    "banshee": "банши", "tempesta": "темпеста", "zorrusso": "зоруссо",
    "itali": "италия итали", "paragon": "парагон бентли",
    "vitello": "вителло", "infernus": "инфернус", "randy": "рэнди",
    "moses": "мозес", "emerus": "эмерус эмэрус", "shunter": "шунтер",
}

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def clean(value):
    return html.unescape(str(value or "")).strip()

def source_data(source):
    base = source / "public/data"
    return [read_json(base / (name + ".json")) for name in ("locations", "places", "categories", "labels")]

def translation_inputs(locations, places, labels):
    for item in locations + places:
        if item["id"] not in DETAILED:
            yield clean(item.get("description"))
        yield clean(item.get("service"))
        label = clean(item.get("type"))
        if label not in TYPES:
            yield label
        area = clean(item.get("area"))
        if area and not all(part.strip() in AREAS for part in area.split(",")):
            yield area
    for label in labels:
        if label["name"] not in AREAS:
            yield label["name"]

def area_ru(area, translations):
    return AREAS.get(area) or translations.get(area) or ", ".join(
        AREAS.get(part.strip(), part.strip()) for part in area.split(",")
    )

def write_catalog(source, revision, translations, output):
    locations, places, categories, labels = source_data(source)
    category_lookup = {item["key"]: item for item in categories["kinds"]}
    output.parent.mkdir(parents=True, exist_ok=True)
    records = []
    for item in locations + places:
        extra = DETAILED.get(item["id"], {})
        area = extra.get("area", clean(item.get("area")))
        category = category_lookup[item["kind"]]
        topic = clean(item.get("type"))
        title = clean(item["name"])
        details = clean(item.get("description") or item.get("service"))
        description = extra.get("description") or translations.get(details)
        if details and not description:
            raise SystemExit(f'Нет перевода для {item["id"]}: {details}')
        ru_type = TYPES.get(topic) or translations.get(topic) or CATEGORIES[category["key"]]
        if title == topic and topic:
            title_ru = ru_type
        elif re.fullmatch(r".+ #\d+", title) and title.rsplit(" #", 1)[0] == topic:
            title_ru = ru_type + " №" + title.rsplit(" #", 1)[1]
        else:
            title_ru = title
        aliases = " ".join(ALIASES.get(word, "") for word in re.findall(r"[a-z]+", title.lower()))
        records.append({
            "id": item["id"], "kind": item["kind"], "x": item["x"], "y": item["y"],
            "name": title_ru, "original": title if title != title_ru else "",
            "type": ru_type, "area": area_ru(area, translations) if area else "",
            "areaOriginal": area, "description": description or "",
            "aliases": (aliases.strip() + " " + extra.get("aliases", "")).strip(),
        })
    output.write_text(json.dumps({
        "revision": revision,
        "locations": len(locations), "places": len(places),
        "groups": [GROUPS[group] for group in categories["groups"]],
        "categories": [{"key": group["key"], "name": CATEGORIES[group["key"]],
                        "icon": group["icon"], "color": group["colour"],
                        "group": GROUPS[group["group"]]} for group in categories["kinds"]],
        "districts": [{"name": area_ru(item["name"], translations), "x": item["x"], "y": item["y"]}
                      for item in labels],
        "items": records,
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(records)} точек, {len(category_lookup)} категорий → {output}")

def translate(source, model, cache):
    import ctranslate2
    import sentencepiece

    locations, places, categories, labels = source_data(source)
    keys = list(dict.fromkeys(x for x in translation_inputs(locations, places, labels) if x))
    translations = read_json(cache) if cache.exists() else {}
    todo = [x for x in keys if x not in translations]
    print(f"{len(todo)} строк перевода", flush=True)
    if not todo:
        return
    sp = sentencepiece.SentencePieceProcessor(model_file=str(model / "sentencepiece.model"))
    translator = ctranslate2.Translator(str(model / "model"), device="cpu", compute_type="int8",
                                       inter_threads=1, intra_threads=6)
    for start in range(0, len(todo), 64):
        batch = todo[start:start+64]
        sources = sp.encode(batch, out_type=str)
        results = translator.translate_batch(sources, beam_size=2, max_batch_size=900,
                                             batch_type="tokens", max_decoding_length=350)
        for source_text, result in zip(batch, results, strict=True):
            target = sp.decode(result.hypotheses[0]).strip()
            translations[source_text] = target or source_text
        temp = cache.with_suffix(".tmp")
        temp.write_text(json.dumps(translations, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        temp.replace(cache)
        if start % 256 == 0 or start + len(batch) == len(todo):
            print(f"Переведено {start + len(batch)} / {len(todo)}", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--cache", type=Path, default=ROOT / "data-ru.json")
    parser.add_argument("--model", type=Path)
    parser.add_argument("--output", type=Path, default=ASSETS / "catalog.json")
    args = parser.parse_args()
    if args.model:
        translate(args.source, args.model, args.cache)
    write_catalog(args.source, args.revision, read_json(args.cache), args.output)
