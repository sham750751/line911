#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
revision="$(cat "$root/upstream-revision.txt")"
dest="${1:?Укажи каталог для исходной карты.}"
git init -q "$dest"
git -C "$dest" remote add origin https://github.com/fbritoferreira/gta6.git
git -C "$dest" sparse-checkout init --cone
git -C "$dest" sparse-checkout set public/data public/tiles/day
git -C "$dest" fetch --depth=1 --filter=blob:none origin "$revision"
git -C "$dest" checkout --detach FETCH_HEAD
