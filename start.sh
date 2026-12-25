#!/bin/sh
# 在本地启动静态服务 + 本地 WISP 网络中转（同一个端口，同一个进程）。
# 浏览器打开 http://127.0.0.1:8080/index.html
# 页面里的 network_relay_url 指向 ws://127.0.0.1:8080/ ，由本进程处理，不需要第三方中转。
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-8080}"
HOST="${HOST:-127.0.0.1}"

if [ ! -x node_modules/.bin/wisp-js-server ]; then
  echo "缺少依赖：请先在本目录执行  npm install  （需要 @mercuryworkshop/wisp-js）" >&2
  exit 1
fi

# 允许访问宿主机本地服务（loopback/内网）：guest 里可以 curl http://127.0.0.1:8080/ 等
exec node_modules/.bin/wisp-js-server -H "$HOST" -P "$PORT" -S . -L WARN \
  -O '{"allow_loopback_ips":true,"allow_private_ips":true,"wisp_version":1}'
