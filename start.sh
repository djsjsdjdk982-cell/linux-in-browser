#!/bin/sh
# 在本地启动一个静态 HTTP 服务，供浏览器运行 linux-in-browser。
# 使用 python3 -m http.server，默认端口 8080；若被占用，请改为其他空闲端口。
# 启动后在浏览器打开：http://127.0.0.1:8080/index.html
cd "$(dirname "$0")"
exec python3 -m http.server 8080
