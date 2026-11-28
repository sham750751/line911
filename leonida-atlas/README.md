# Атлас Леониды

Русскоязычное Android-приложение с офлайн-картой GTA VI. Карта открывается без подключения, а история находок и избранное хранятся на устройстве. Поиск поддерживает оригинальные названия, русские описания и районы.

- 5 838 игровых меток и 1 021 именованное место, 48 категорий.
- Оружие, тайники, сейфы, транспорт и точки его появления, гонки, коллекции и ориентиры.
- На точках с описанием показан русский перевод. Переводы автоматические, отдельные подсказки выверены вручную. У точек без текста в источнике показано положение и категория.
- [Точка Emperor Sultan SPD DMN](https://leonidex.app/?place=d8634832b9) входит в карту.

## APK

Готовые сборки этой ветки публикуются в Releases. Поддерживается Android 8 и новее.

## Сборка

Нужны JDK 17+, Python 3.10+ с Pillow, Android SDK Platform 35 и Build Tools 35.0.0.

```sh
scripts/fetch-source.sh /tmp/leonida-map
gzip -dkf data-ru.json.gz
python3 scripts/prepare-catalog.py /tmp/leonida-map --revision "$(cat upstream-revision.txt)"
python3 scripts/prepare-tiles.py /tmp/leonida-map
scripts/build-apk.sh
```

Сборка использует `ANDROID_SDK_ROOT` или `ANDROID_HOME`. Чтобы сохранить возможность обновления поверх предыдущей версии, укажи свой ключ подписи через `LEONIDA_KEYSTORE`, `LEONIDA_KEY_PASSWORD` и при необходимости `LEONIDA_KEY_ALIAS`.

## Источники и лицензии

Карта, исходные координаты и описания — [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) и участники проекта, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). В приложении используются уменьшенные тайлы, русская локализация и собственные заметки. Точное состояние исходника записано в `upstream-revision.txt`.

[Leaflet](https://leafletjs.com/) распространяется под BSD-2-Clause. Лицензия находится в `app/src/main/assets/vendor/Leaflet-LICENSE.txt`.

Фанатский проект без связи с Rockstar Games или Take-Two Interactive.
