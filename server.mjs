// 本地静态文件服务 + WISP 中转，额外带上跨源隔离响应头（COOP/COEP）。
// 这样浏览器会暴露 SharedArrayBuffer（crossOriginIsolated=true），后续可启用多线程能力。
// 启动：node server.mjs  （或 ./start.sh）
import http from "node:http";
import path from "node:path";
import { promises as fs } from "fs";
import { fileURLToPath } from "node:url";
import { server as wisp, logging } from "@mercuryworkshop/wisp-js/server";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "0.0.0.0";
const STATIC = path.resolve(process.env.STATIC || ".");

logging.set_level(logging.WARN);
// 允许访问宿主机本地服务：guest 里可以 curl http://127.0.0.1:8080/ 等
wisp.options.allow_loopback_ips = true;
wisp.options.allow_private_ips = true;
wisp.options.wisp_version = 1;

const MIME = {
  ico: "image/x-icon", html: "text/html", js: "text/javascript", mjs: "text/javascript",
  json: "application/json", css: "text/css", png: "image/png", jpg: "image/jpeg",
  wav: "audio/wav", mp3: "audio/mpeg", svg: "image/svg+xml", pdf: "application/pdf",
  zip: "application/zip", ttf: "application/x-font-ttf", wasm: "application/wasm",
  bin: "application/octet-stream", img: "application/octet-stream",
};

// 跨源隔离响应头：启用 SharedArrayBuffer 等需要跨源隔离的能力
const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, "http://localhost/");
    let servedPath = path.join(STATIC, decodeURIComponent(parsed.pathname));
    const st = await fs.stat(servedPath);
    if (st.isDirectory()) servedPath = path.join(servedPath, "index.html");
    const data = await fs.readFile(servedPath);
    const ext = servedPath.split(".").reverse()[0];
    const contentType = MIME[ext] || "application/octet-stream";
    res.writeHead(200, Object.assign({ "Content-Type": contentType }, ISOLATION_HEADERS));
    res.end(data);
  } catch (err) {
    if (err && err.code === "ENOENT") {
      res.writeHead(404, Object.assign({ "Content-Type": "text/plain" }, ISOLATION_HEADERS));
      res.end("404 not found");
    } else {
      res.writeHead(500, Object.assign({ "Content-Type": "text/plain" }, ISOLATION_HEADERS));
      res.end("500 internal server error:\n" + err);
    }
  }
});

server.on("upgrade", (req, socket, head) => {
  wisp.routeRequest(req, socket, head);
});

server.on("listening", () => {
  logging.info(`HTTP server listening on ${HOST}:${PORT}`);
});

server.listen(PORT, HOST);
