#!/bin/sh
# Add a Finder shortcut to the existing launcher. No copy of the library,
# installed background agent, or third-party dependencies.
set -eu
PATH='/usr/bin:/bin:/usr/sbin:/sbin'
export PATH
root=$(CDPATH='' cd -P "$(dirname "$0")" && pwd -P)
desktop=${BIO_DESKTOP_DIR:-"$HOME/Desktop"}
shortcut="$desktop/生物信息学知识库.command"
launcher="$root/start.command"
for file in start.command serve.py index.html; do
    if [ ! -f "$root/$file" ] || [ ! -r "$root/$file" ]; then
        printf '未找到 %s。请先完整解压知识库。\n' "$file" >&2
        exit 1
    fi
done
[ -x "$launcher" ] || chmod u+x "$launcher"
if [ -L "$shortcut" ] && [ "$(readlink "$shortcut")" = "$launcher" ]; then
    printf '桌面快捷方式已就绪。\n'
    exit 0
fi
for item in "$shortcut" "$desktop/生物信息学知识库" "$desktop/生物信息学知识库.app"; do
    if [ -e "$item" ] || [ -L "$item" ]; then
        printf '桌面已有同名项目，已保留原文件。移动知识库后，请先移走旧快捷方式再重新安装。\n' >&2
        exit 1
    fi
done
ln -s "$launcher" "$shortcut"
printf '%s\n' '已创建桌面快捷方式「生物信息学知识库.command」。以后双击即可打开，桌面端 Codex 仅供复习。'
