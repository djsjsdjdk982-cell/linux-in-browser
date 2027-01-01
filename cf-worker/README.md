# Cloudflare Worker 部署（COOP/COEP 静态代理 + WISP 中继）

这个 Worker 做两件事：

1. **静态代理 + 跨源隔离**：把 `https://djsjsdjdk982-cell.github.io/linux-in-browser/`
   代理到根路径，并给所有响应加 `Cross-Origin-Opener-Policy: same-origin` 和
   `Cross-Origin-Embedder-Policy: require-corp`，页面因此 `crossOriginIsolated = true`。
   - `/` → 主站；`/hub/` → linux-in-browser-hub；
   - 页面里会自动显示「隔离」状态。
2. **WISP 中继**：`/wisp/` 端点，WebSocket（`wisps://<域名>/wisp/`）。
   用 Cloudflare Workers 的 `cloudflare:sockets` `connect()` 做 TCP 转发，UDP/53 走 DoH。
   页面里「网络中继」填 `wisps://uuueey737.dpdns.org/wisp/` 即可完整联网（含 HTTPS / apt 源）。

WISP 协议实现源自 [lichon/wisp-worker](https://github.com/lichon/wisp-worker)（MIT）。

## 部署

```sh
cd cf-worker
npm install
wrangler deploy
```

需要 Cloudflare 账号已激活 workers.dev，且 zone `uuueey737.dpdns.org` 已接入 Cloudflare。
`wrangler.jsonc` 里已配置自定义域 `uuueey737.dpdns.org`（指向本 Worker）。

## 已验证

- `https://uuueey737.dpdns.org/` 返回主页面，响应带 COOP/COEP。
- `wss://uuueey737.dpdns.org/wisp/` 可用：CONNECT neverssl.com:80 后收到 312 字节 HTTP 响应。
- `https://linux-in-browser-cf.djsjsdjdk982.workers.dev/` 是同一 Worker 的 workers.dev 地址（自定义域启用后 workers.dev 默认关闭）。
