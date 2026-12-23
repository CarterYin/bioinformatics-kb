#!/bin/sh
set -eu
# The Finder shortcut is an absolute link. Running this script directly also works.
launcher=$0
if [ -L "$launcher" ]; then
    target=$(readlink "$launcher")
    case "$target" in
        /*) launcher=$target ;;
        *) launcher="$(dirname "$launcher")/$target" ;;
    esac
fi
cd -P "$(dirname "$launcher")"
export PATH="/opt/homebrew/bin:/usr/local/bin:${PATH:-/usr/bin:/bin}"
if ! command -v python3 >/dev/null 2>&1; then
    printf '%s\n' '启动本机服务需要 Python 3.9 或更新版本。请直接打开 index.html 离线检索。' >&2
    if [ "$#" -eq 0 ] && [ -x /usr/bin/open ]; then exec /usr/bin/open index.html; fi
    exit 1
fi
if [ "$#" -gt 0 ]; then
    exec python3 -I -B -X utf8 ./serve.py "$@"
fi

# Keep the service alive if the user closes the terminal window.
nohup python3 -I -B -X utf8 ./serve.py --quick </dev/null >/dev/null 2>&1 &
pid=$!
sleep 1
if ! kill -0 "$pid" 2>/dev/null && ! wait "$pid"; then
    printf '%s\n' '本机服务启动失败，请检查 Python 版本和知识库文件。已改用本地检索。' >&2
    exec /usr/bin/open index.html
fi
printf '%s\n' '已启动生物信息学知识库，可以关闭此窗口。桌面端 Codex 仅供复习。'
