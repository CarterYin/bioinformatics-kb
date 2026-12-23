#!/bin/sh
set -eu
cd -P "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:${PATH:-/usr/bin:/bin}"
if ! command -v python3 >/dev/null 2>&1; then
    printf '%s\n' '启动本机服务需要 Python 3.9 或更新版本。离线浏览请直接打开 index.html。' >&2
    exit 1
fi
exec python3 -I -B -X utf8 ./serve.py "$@"
