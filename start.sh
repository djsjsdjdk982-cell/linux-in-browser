#!/bin/sh
# 在本地启动静态服务 + 本地 WISP 网络中转（同一个端口，同一个进程）。
# 响应带有跨源隔离头（COOP/COEP），页面可检测 crossOriginIsolated。
# 浏览器打开 http://127.0.0.1:8080/index.html
# 页面里的 network_relay_url 指向 wisp://127.0.0.1:8080/，由本进程处理，不需要第三方中转。
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-8080}"
HOST="${HOST:-0.0.0.0}"

if [ ! -d node_modules/@mercuryworkshop/wisp-js ]; then
  echo "缺少依赖：请先在本目录执行  npm install  （需要 @mercuryworkshop/wisp-js）" >&2
  exit 1
fi

exec node server.mjs
