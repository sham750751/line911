"use strict";

const $ = id => document.getElementById(id);
const panel = $("panel");
const body = $("sheet-body");
const search = $("search");
const key = "atlas-leonida-v1";
const finder = new Intl.NumberFormat("ru-RU");
const bounds = L.latLngBounds([-800, 160], [-160, 832]);
const playable = L.latLngBounds([-780, 195], [-208, 625]);
const defaults = [null, "vehicle", "safe", "package", "weapon", "card", "gang", "mural"];
const shortcuts = ["Все", "Машины", "Сейфы", "Тайники", "Оружие", "Карточки", "Банды", "Муралы"];
const source = "https://github.com/fbritoferreira/gta6";
const sourceMap = "https://fbritoferreira.github.io/gta6/?id=";
const format = value => finder.format(value);
const point = item => L.latLng(-item.y, item.x);
const norm = text => (text || "").toLowerCase().replace(/ё/g, "е")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

function readState() {
    try {
        return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
        return {};
    }
}

const savedState = readState();
const found = new Set(Array.isArray(savedState.found) ? savedState.found : []);
const saved = new Set(Array.isArray(savedState.saved) ? savedState.saved : []);
let chosen = new Set(Array.isArray(savedState.chosen) ? savedState.chosen : []);
let progressFilter = ["all", "todo", "found", "saved"].includes(savedState.progressFilter)
    ? savedState.progressFilter : "all";
let mode = "";
let current = null;
let filtered = [];
let catalog;
let categories;
let typeIndex;
let paintScheduled = false;

const map = L.map("map", {
    crs: L.CRS.Simple, minZoom: -1.5, maxZoom: 7, zoomSnap: .5, zoomDelta: .5,
    zoomControl: false, attributionControl: false, maxBounds: bounds.pad(.25),
    maxBoundsViscosity: .75, inertia: true,
});
const raster = L.tileLayer("tiles/{z}/{z},{y},{x}.webp", {
    tileSize: 256, minNativeZoom: 0, maxNativeZoom: 5, minZoom: -1.5, maxZoom: 7,
    noWrap: true, bounds, keepBuffer: 2,
});
const layers = L.layerGroup();
const districtLayer = L.layerGroup();
const lastView = savedState.view;
if (Array.isArray(lastView) && lastView.length === 3 && lastView.every(Number.isFinite)) {
    map.setView([lastView[0], lastView[1]], lastView[2]);
} else {
    map.fitBounds(L.latLngBounds([-541, 427], [-388, 576]), { padding: [20, 22], maxZoom: 2.5 });
}
raster.addTo(map);
districtLayer.addTo(map);
layers.addTo(map);

function saveState() {
    const position = map.getCenter();
    try {
        localStorage.setItem(key, JSON.stringify({
            found: [...found], saved: [...saved], chosen: [...chosen], progressFilter,
            view: [position.lat, position.lng, map.getZoom()],
        }));
    } catch {
        $("loading").textContent = "Устройство не разрешило сохранить прогресс";
        $("loading").hidden = false;
    }
}

function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
}

function button(label, className, click) {
    const node = element("button", className, label);
    node.type = "button";
    node.addEventListener("click", click);
    return node;
}

function link(label, href) {
    const node = element("a", "", label);
    node.href = href;
    node.rel = "noopener";
    return node;
}

function setTab() {
    $("tab-map").setAttribute("aria-pressed", String(mode !== "list" && mode !== "progress"));
    $("tab-list").setAttribute("aria-pressed", String(mode === "list"));
    $("tab-progress").setAttribute("aria-pressed", String(mode === "progress"));
}

function sheet(title, kind) {
    mode = kind;
    $("sheet-title").textContent = title;
    body.replaceChildren();
    if (!panel.open) panel.showModal();
    body.scrollTop = 0;
    setTab();
    return body;
}

function closeSheet() {
    if (panel.open) panel.close();
    mode = "";
    setTab();
}

function swatch(category) {
    const item = element("span", "swatch", category.icon);
    item.style.setProperty("--hue", category.color);
    item.setAttribute("aria-hidden", "true");
    return item;
}

function matchesFilters(item) {
    return (!chosen.size || chosen.has(item.kind)) &&
        (progressFilter === "all" ||
        progressFilter === "todo" && !found.has(item.id) ||
        progressFilter === "found" && found.has(item.id) ||
        progressFilter === "saved" && saved.has(item.id));
}

function getMatches() {
    const query = norm(search.value);
    const tokens = query.split(" ").filter(Boolean);
    const results = catalog.items.filter(item => matchesFilters(item) &&
        tokens.every(token => item.search.includes(token)));
    if (tokens.length) {
        const score = item => item.searchName === query ? 0
            : item.searchName.startsWith(query) ? 1
            : item.searchName.includes(query) ? 2 : 3;
        results.sort((left, right) => score(left) - score(right));
    }
    return results;
}

function refresh() {
    filtered = getMatches();
    $("filter-count").textContent = chosen.size;
    $("filter-count").hidden = !chosen.size;
    $("catalog-size").textContent = norm(search.value) || chosen.size || progressFilter !== "all"
        ? format(filtered.length) + " по фильтрам"
        : format(catalog.items.length) + " точек · офлайн";
    for (const [index, chip] of [...$("shortcuts").children].entries()) {
        const kind = defaults[index];
        const active = kind ? chosen.size === 1 && chosen.has(kind) : !chosen.size;
        chip.setAttribute("aria-pressed", String(active));
    }
    schedulePaint();
}

function schedulePaint() {
    if (paintScheduled || !catalog) return;
    paintScheduled = true;
    requestAnimationFrame(() => {
        paintScheduled = false;
        paintMap();
    });
}

function makePin(item) {
    const category = categories.get(item.kind);
    const badge = element("span", "pin");
    const symbol = found.has(item.id) ? "✓" : category.icon;
    badge.append(element("span", "", symbol));
    badge.style.setProperty("--hue", category.color);
    badge.classList.toggle("found", found.has(item.id));
    badge.classList.toggle("saved", saved.has(item.id));
    badge.classList.toggle("current", item === current);
    const icon = L.divIcon({ className: "pin-shell", html: badge,
        iconSize: [29, 29], iconAnchor: [14, 19] });
    const marker = L.marker(point(item), {
        icon, title: item.name, alt: item.name, riseOnHover: true,
        zIndexOffset: item === current ? 900 : 0,
    });
    marker.on("click", () => showItem(item));
    return marker;
}

function showPile(items) {
    const content = sheet("Точки рядом", "pile");
    content.append(element("p", "sheet-intro", format(items.length) + " меток в одном месте"));
    for (const item of items) content.append(itemRow(item));
}

function paintMap() {
    layers.clearLayers();
    const visible = map.getBounds().pad(.12);
    const zoom = map.getZoom();
    const cell = zoom < 2 ? 58 : zoom < 4 ? 45 : zoom < 5.5 ? 34 : 28;
    const cells = new Map();
    const selectedVisible = current && visible.contains(point(current));
    for (const item of filtered) {
        const location = point(item);
        if (!visible.contains(location) || item === current) continue;
        const screen = map.project(location, zoom);
        const id = Math.floor(screen.x / cell) + "/" + Math.floor(screen.y / cell);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(item);
    }
    for (const group of cells.values()) {
        if (group.length === 1) {
            layers.addLayer(makePin(group[0]));
            continue;
        }
        const box = L.latLngBounds(group.map(point));
        const chip = element("span", "cluster", format(group.length));
        const cluster = L.marker(box.getCenter(), {
            icon: L.divIcon({ className: "cluster-shell", html: chip, iconSize: [36, 36], iconAnchor: [18, 18] }),
            title: group.length + " точек", alt: group.length + " точек",
        });
        cluster.on("click", () => {
            const span = map.project(box.getNorthEast(), zoom).distanceTo(map.project(box.getSouthWest(), zoom));
            if (zoom >= 6.5 || span < .5) showPile(group);
            else map.setView(box.getCenter(), Math.min(7, zoom + 1.5), { animate: false });
        });
        layers.addLayer(cluster);
    }
    if (selectedVisible) layers.addLayer(makePin(current));
    if (zoom > 1.5 && map.hasLayer(districtLayer)) map.removeLayer(districtLayer);
    if (zoom <= 1.5 && !map.hasLayer(districtLayer)) districtLayer.addTo(map);
}

function itemRow(item) {
    const category = categories.get(item.kind);
    const row = button("", "row", () => {
        goTo(item);
        showItem(item);
    });
    row.append(swatch(category));
    const names = element("span");
    names.append(element("strong", "", item.name),
        element("small", "", [item.type, item.area].filter(Boolean).join(" · ")));
    row.append(names);
    if (found.has(item.id) || saved.has(item.id)) {
        row.append(element("span", "count", found.has(item.id) ? "✓" : "★"));
    }
    return row;
}

function goTo(item) {
    current = item;
    search.blur();
    $("suggestions").hidden = true;
    map.setView(point(item), Math.max(5, map.getZoom()), { animate: false });
    schedulePaint();
}

function showItem(item) {
    const category = categories.get(item.kind);
    current = item;
    const content = sheet(item.name, "item");
    const badges = element("div");
    const categoryBadge = element("span", "badge", category.icon + " " + item.type);
    categoryBadge.style.setProperty("--hue", category.color);
    badges.append(categoryBadge);
    if (item.area) badges.append(element("span", "muted", item.area));
    content.append(badges);
    if (item.original) content.append(element("p", "muted", item.original));
    content.append(element("p", "description", item.description ||
        "В источнике указано местоположение. Подробное описание пока отсутствует."));
    const controls = element("div", "sheet-actions");
    controls.append(button(found.has(item.id) ? "✓ Найдено" : "Отметить найденным", "action primary", () => {
        if (found.has(item.id)) found.delete(item.id);
        else found.add(item.id);
        saveState();
        refresh();
        showItem(item);
    }), button(saved.has(item.id) ? "★ В избранном" : "☆ В избранное", "action", () => {
        if (saved.has(item.id)) saved.delete(item.id);
        else saved.add(item.id);
        saveState();
        refresh();
        showItem(item);
    }), button("Показать на карте", "action", () => {
        closeSheet();
        goTo(item);
    }));
    content.append(controls);
    content.append(link("Открыть точку в источнике ↗", sourceMap + encodeURIComponent(item.id)));
    schedulePaint();
}

function showList() {
    const content = sheet("Точки на карте", "list");
    const options = filtered;
    content.append(element("p", "sheet-intro", format(options.length) + " по текущим фильтрам"));
    if (!options.length) {
        content.append(element("p", "description", "Ничего не найдено. Попробуй название на русском или английском либо сбрось фильтры."));
        content.append(button("Сбросить поиск и фильтры", "action", () => {
            search.value = "";
            chosen.clear();
            progressFilter = "all";
            saveState();
            refresh();
            showList();
        }));
        return;
    }
    let offset = 0;
    const load = button("Ещё точки", "action", () => page());
    function page() {
        const fragment = document.createDocumentFragment();
        for (const item of options.slice(offset, offset + 70)) fragment.append(itemRow(item));
        offset += 70;
        content.insertBefore(fragment, load);
        load.hidden = offset >= options.length;
    }
    content.append(load);
    page();
}

function showFilters() {
    const content = sheet("Фильтры карты", "filters");
    const status = element("div", "sheet-actions");
    const display = [["all", "Все"], ["todo", "Не найденные"], ["found", "Найденные"], ["saved", "★ Избранное"]];
    for (const [value, name] of display) {
        const control = button(name, "action small" + (progressFilter === value ? " primary" : ""), () => {
            progressFilter = value;
            saveState();
            refresh();
            showFilters();
        });
        control.setAttribute("aria-pressed", String(progressFilter === value));
        status.append(control);
    }
    content.append(status, button("Показать все категории", "action small", () => {
        chosen.clear();
        saveState();
        refresh();
        showFilters();
    }));
    for (const group of catalog.groups) {
        content.append(element("h3", "group-title", group));
        for (const category of catalog.categories.filter(category => category.group === group)) {
            const row = element("label", "row");
            const input = element("input");
            input.type = "checkbox";
            input.checked = chosen.has(category.key);
            input.addEventListener("change", () => {
                if (input.checked) chosen.add(category.key);
                else chosen.delete(category.key);
                saveState();
                refresh();
            });
            row.append(input, swatch(category), element("strong", "", category.name),
                element("span", "count", format(typeIndex.get(category.key).length)));
            content.append(row);
        }
    }
}

function showProgress() {
    const total = catalog.items.filter(item => found.has(item.id)).length;
    const favorites = catalog.items.filter(item => saved.has(item.id));
    const content = sheet("Прогресс", "progress");
    const tracker = element("meter");
    tracker.max = catalog.items.length;
    tracker.value = total;
    tracker.setAttribute("aria-label", "Найденные точки");
    content.append(element("p", "sheet-intro", format(total) + " из " + format(catalog.items.length) + " точек отмечено"), tracker);
    if (favorites.length) {
        content.append(element("h3", "group-title", "Избранное · " + format(favorites.length)));
        for (const item of favorites) content.append(itemRow(item));
    }
    content.append(element("h3", "group-title", "По категориям"));
    for (const category of catalog.categories) {
        const all = typeIndex.get(category.key);
        const count = all.filter(item => found.has(item.id)).length;
        const row = button("", "row", () => {
            chosen = new Set([category.key]);
            progressFilter = "todo";
            search.value = "";
            saveState();
            refresh();
            showList();
        });
        row.append(swatch(category), element("strong", "", category.name),
            element("span", "count", format(count) + " / " + format(all.length)));
        content.append(row);
    }
}

function showDistricts() {
    const content = sheet("Выбрать район", "district");
    for (const district of catalog.districts) {
        content.append(button(district.name, "row", () => {
            current = null;
            closeSheet();
            map.setView(point(district), 2.5, { animate: false });
            $("district").textContent = district.name;
        }));
    }
}

function showAbout() {
    const content = sheet("Об атласе", "about");
    content.append(element("p", "description",
        "Офлайн-карта GTA VI. Поиск работает по названиям, районам и русским описаниям. Прогресс и избранное сохраняются на этом устройстве."));
    content.append(element("p", "muted",
        format(catalog.locations) + " игровых меток и " + format(catalog.places) + " именованных мест из версии сообщества. Где у источника есть описание, оно переведено. Имена собственные сохранены для сверки с игрой."));
    const credits = element("p", "description");
    credits.append(link("Open GTA 6 Map и участники", source), document.createTextNode(" · "),
        link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"));
    content.append(credits, element("p", "muted",
        "Базовая карта, координаты и описания взяты из указанного открытого источника. В этой версии добавлены русская локализация и заметки, тайлы уменьшены для телефона. Версия данных: " + catalog.revision.slice(0, 10) + "."));
    content.append(element("p", "muted", "Фанатское приложение без связи с Rockstar Games и Take-Two Interactive."));
}

async function initialize() {
    const response = await fetch("catalog.json");
    if (!response.ok) throw new Error("catalog " + response.status);
    catalog = await response.json();
    categories = new Map(catalog.categories.map(category => [category.key, category]));
    typeIndex = new Map(catalog.categories.map(category => [category.key, []]));
    for (const item of catalog.items) {
        const category = categories.get(item.kind);
        item.searchName = norm(item.name + " " + item.aliases);
        item.search = norm([item.name, item.original, item.type, item.area, item.areaOriginal,
            item.description, item.aliases, category.name].join(" "));
        typeIndex.get(item.kind).push(item);
    }
    const districtLabels = catalog.districts.map(district => {
        const label = element("span", "", district.name);
        const icon = L.divIcon({ html: label, className: "district-label", iconSize: [90, 18] });
        return L.marker(point(district), { icon, interactive: false, keyboard: false });
    });
    for (const label of districtLabels) districtLayer.addLayer(label);

    defaults.forEach((kind, index) => {
        const chip = button(shortcuts[index], "chip", () => {
            if (!kind || chosen.has(kind) && chosen.size === 1) chosen.clear();
            else chosen = new Set([kind]);
            progressFilter = "all";
            saveState();
            refresh();
        });
        $("shortcuts").append(chip);
    });

    const suggestions = element("div", "suggestions");
    suggestions.id = "suggestions";
    suggestions.hidden = true;
    document.querySelector(".top").append(suggestions);

    function suggest() {
        suggestions.replaceChildren();
        suggestions.hidden = norm(search.value).length < 2 || document.activeElement !== search;
        if (suggestions.hidden) return;
        for (const item of filtered.slice(0, 5)) suggestions.append(itemRow(item));
        suggestions.append(button("Все результаты · " + format(filtered.length), "action small", () => {
            suggestions.hidden = true;
            search.blur();
            showList();
        }));
    }

    search.addEventListener("input", () => { refresh(); suggest(); });
    search.addEventListener("focus", suggest);
    search.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            suggestions.hidden = true;
            search.blur();
            showList();
        }
    });
    document.addEventListener("pointerdown", event => {
        if (event.target !== search && !suggestions.contains(event.target)) suggestions.hidden = true;
    });

    $("zoom-in").onclick = () => map.zoomIn(1);
    $("zoom-out").onclick = () => map.zoomOut(1);
    $("reset-map").onclick = () => {
        current = null;
        $("district").textContent = "Выбрать район";
        map.fitBounds(playable, { padding: [12, 15] });
    };
    $("district").onclick = showDistricts;
    $("about").onclick = showAbout;
    $("copyright").onclick = showAbout;
    $("filters").onclick = showFilters;
    $("tab-list").onclick = showList;
    $("tab-progress").onclick = showProgress;
    $("tab-map").onclick = closeSheet;
    $("close-sheet").onclick = closeSheet;
    panel.addEventListener("close", () => { mode = ""; setTab(); });
    panel.addEventListener("click", event => { if (event.target === panel) closeSheet(); });
    map.on("moveend zoomend resize", () => { saveState(); schedulePaint(); });

    window.atlasBack = () => {
        if (panel.open) { closeSheet(); return true; }
        if (!suggestions.hidden || document.activeElement === search) {
            suggestions.hidden = true; search.blur(); return true;
        }
        return false;
    };

    $("loading").hidden = true;
    refresh();
}

initialize().catch(error => {
    console.error(error);
    $("loading").hidden = false;
    $("loading").textContent = "Не удалось открыть данные карты. Установи актуальную сборку атласа.";
});
