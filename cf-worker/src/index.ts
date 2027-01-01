import { WispConnection } from './wisp/connection';
import { DEFAULT_STALL_TIMEOUT_MS } from './wisp/stream';

const WISP_V2_PROTOCOL = 'wisp-v2';

const MAIN_ORIGIN = 'https://djsjsdjdk982-cell.github.io';
const MAIN_PREFIX = '/linux-in-browser/';
const HUB_PREFIX = '/linux-in-browser-hub/';

// 跨源隔离：让页面拿到 SharedArrayBuffer 等跨源隔离能力
const ISOLATION_HEADERS: Record<string, string> = {
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Resource-Policy': 'cross-origin',
};

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		// WISP 中继：/wisp/（WebSocket 升级）
		if (url.pathname === '/wisp' || url.pathname === '/wisp/') {
			if ((request.headers.get('Upgrade') ?? '').toLowerCase() !== 'websocket') {
				return new Response('wisp server - connect with a wisp client over a websocket\n', {
					headers: { 'Content-Type': 'text/plain; charset=utf-8', ...ISOLATION_HEADERS },
				});
			}
			const offered = (request.headers.get('Sec-WebSocket-Protocol') ?? '')
				.split(',')
				.map((value) => value.trim())
				.filter((value) => value.length > 0);
			const protocol = offered.includes(WISP_V2_PROTOCOL) ? WISP_V2_PROTOCOL : offered[0];

			const [client, server] = Object.values(new WebSocketPair());
			server.binaryType = 'arraybuffer';
			server.accept();

			new WispConnection(
				server,
				protocol === undefined ? 1 : 2,
				env.DNS_DOH_URL,
				stallTimeout(env.WISP_STALL_TIMEOUT_MS),
			).start();

			const headers = new Headers();
			if (protocol !== undefined) headers.set('Sec-WebSocket-Protocol', protocol);
			return new Response(null, { status: 101, webSocket: client, headers });
		}

		// 静态站代理：/ -> linux-in-browser 主站；/hub/ -> linux-in-browser-hub
		let upstream: string;
		if (url.pathname.startsWith('/hub/')) {
			const rest = url.pathname.slice('/hub'.length);
			upstream = MAIN_ORIGIN + HUB_PREFIX.slice(0, -1) + rest + url.search;
		} else {
			const path = url.pathname === '/' ? MAIN_PREFIX : MAIN_PREFIX + url.pathname.replace(/^\/+/, '');
			upstream = MAIN_ORIGIN + path + url.search;
		}

		// 原文与重定向：默认处理
		// 关键：不向上游要 gzip（Android WebView 不解压 Content-Encoding: gzip，
		// 会让页面/JS 变成乱码）。删掉 Accept-Encoding，让 GitHub Pages 返回明文。
		const upHeaders = new Headers(request.headers);
		upHeaders.delete('accept-encoding');
		const upstreamRes = await fetch(upstream, {
			method: request.method,
			headers: upHeaders,
			redirect: 'manual',
		});

		// 相对路径重定向改写成站内路径
		const loc = upstreamRes.headers.get('Location');
		if (loc) {
			const next = new Headers(upstreamRes.headers);
			next.set('Location', loc.replace(MAIN_PREFIX, '/').replace(HUB_PREFIX, '/hub/'));
			const r = new Response(upstreamRes.body, { status: upstreamRes.status, statusText: upstreamRes.statusText, headers: next });
			applyIsolation(r.headers);
			return r;
		}

		const headers = new Headers(upstreamRes.headers);
		applyIsolation(headers);
		// 响应若是被 Workers 自动解压过的，去掉 Content-Encoding 头，避免 WebView 误会
		headers.delete('content-encoding');
		return new Response(upstreamRes.body, {
			status: upstreamRes.status,
			statusText: upstreamRes.statusText,
			headers,
		});
	},
} satisfies ExportedHandler<Env>;

function applyIsolation(headers: Headers): void {
	for (const [k, v] of Object.entries(ISOLATION_HEADERS)) headers.set(k, v);
	// 不要沿用上游的跨源相关头
	headers.delete('Location');
	// 禁止 Cloudflare 边缘及中间代理再压缩（Android WebView 不解压 gzip）
	headers.set('Cache-Control', 'no-store, no-transform');
	headers.delete('vary');
}

/** How long a client may leave the websocket backlog untouched before its streams are dropped. */
function stallTimeout(value: string | undefined): number {
	const ms = Number(value);
	return Number.isFinite(ms) && ms > 0 ? ms : DEFAULT_STALL_TIMEOUT_MS;
}
