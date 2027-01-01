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
		const upstreamRes = await fetch(upstream, {
			method: request.method,
			headers: request.headers,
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
		// fetch 已自动解压上游响应，去掉上游的 Content-Encoding，避免二次编码冲突
		headers.delete('content-encoding');
		headers.delete('content-length');
		const acceptGzip = (request.headers.get('Accept-Encoding') ?? '').includes('gzip');
		const ctype = (upstreamRes.headers.get('Content-Type') ?? '').toLowerCase();
		// 只压缩对文本/可压缩内容有效，且上游未自带编码（fetch 通常已自动解码，上游编码头需删掉）
		const compressible = /^text\/|javascript|json|wasm|svg|xml/.test(ctype);
		if (acceptGzip && compressible && request.method === 'GET' && upstreamRes.body) {
			const body = await upstreamRes.arrayBuffer();
			const gz = await gzipBytes(body);
			const outHeaders = new Headers(headers);
			outHeaders.set('Content-Encoding', 'gzip');
			outHeaders.set('Content-Length', String(gz.byteLength));
			outHeaders.set('Vary', 'Accept-Encoding');
			return new Response(gz, {
				status: upstreamRes.status,
				statusText: upstreamRes.statusText,
				headers: outHeaders,
			});
		}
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
}

/** gzip 压缩（Workers 运行时支持 CompressionStream） */
async function gzipBytes(buf: ArrayBuffer): Promise<Uint8Array> {
	const cs = new CompressionStream('gzip');
	const stream = new Response(buf).body!.pipeThrough(cs);
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** How long a client may leave the websocket backlog untouched before its streams are dropped. */
function stallTimeout(value: string | undefined): number {
	const ms = Number(value);
	return Number.isFinite(ms) && ms > 0 ? ms : DEFAULT_STALL_TIMEOUT_MS;
}
