# linux-in-browser

在浏览器里本地启动 Linux：使用 [v86](https://copy.sh/v86/) x86 模拟器（WebAssembly）加载 Buildroot 编译的 Linux 内核镜像 (bzImage)。所有内容均在本地运行，不涉及远程服务器。

## 目录结构

- `index.html` — 主页面，嵌入 v86 模拟器并加载 Linux 内核
- `build/libv86.js` — v86 模拟器主脚本
- `build/v86.wasm` — v86 WebAssembly 核心
- `build/v86-fallback.wasm` — v86 备用 WebAssembly 模块
- `bios/seabios.bin`、`bios/vgabios.bin` — 模拟机 BIOS（v86 必需，缺了内核起不来）
- `image/alpine-virt-3.25.1-x86.iso` — Alpine Linux 3.25.1 (x86) 官方 ISO，作为光驱直接启动
- `start.sh` — 启动本地静态服务器的脚本

## 在线链接

GitHub Pages 已启用，可通过以下链接直接使用（无需本地启动服务器）：

```
https://djsjsdjdk982-cell.github.io/linux-in-browser/
```

## 如何启动（本地）

> 网络：`start.sh` 会同时启动静态服务和一个**本地 WISP 中转**（`@mercuryworkshop/wisp-js`，同一个端口 8080），
> 页面里的 `network_relay_url` 指向 `ws://<当前主机>:<端口>/`，不需要第三方中转。
> 首次需要执行一次 `npm install`（依赖已写进 `package.json`）。

```sh
npm install
./start.sh
```

启动后，在浏览器打开：`http://127.0.0.1:8080/index.html`

## 网络中继说明

- **默认**：留空网络中继输入时，使用**浏览器内联网络**（v86 `inbrowser` 模式，基于 BroadcastChannel，
  全在浏览器 JS 内实现，无需外部 WISP 服务器）。启动时页面会自动在页内 iframe 嵌入
  https://djsjsdjdk982-cell.github.io/linux-in-browser-hub/ 作为对端（DHCP/ARP/DNS + fetch HTTP 代理），
  无需手动开标签页。
- **上网**：可手动填一个 WISP 中继地址（如 `wisps://wisp.freewisp.org/`）。GitHub Pages 是 HTTPS，
  `wisps://`（wss://）可用，`wisp://`（ws://）会被浏览器阻止（混合内容）。也可以自建 wisp server（start.sh）。
- 纯内联模式只能代理 HTTP（经 fetch），HTTPS（443）无法代理；完整 HTTPS/TCP 联网需要 WISP 中继。
- `wisp://` 自动转成 `ws://`，`wisps://` 自动转成 `wss://`，二者仅影响安全性。

## 注意事项

- 浏览器需要支持 **WebAssembly** 才能运行 v86 模拟器。
- 静态托管（GitHub Pages）只能跑离线/浏览器内联模式；要联网需自行提供 WISP 中继。

## 界面功能

- 顶部工具栏：重启、关机（关机时会自动下载硬盘 `.img`）、下载硬盘、下载 ISO、清除串口、暂停/继续、全屏、VGA 缩放、Ctrl+Alt+Del、保存串口、硬盘保存到本地/从本地恢复、发送文本到虚拟机
- 启动前设置：CPU 频率（200-2000 MHz，步长 1）、内存固定 1024 MB、虚拟硬盘文件选择（raw/qcow2/专用 raw）、「从硬盘启动」复选框（勾选后不加载 ISO 内核/initrd，由 SeaBIOS 从该盘引导）、网络中继（留空=浏览器内联网络；可填 `wisp://`/`wisps://` 中继）
- 串口窗口（ttyS0）：下方显示串口输出，可输入一行发送给串口
- 资源窗口：CPU 指令速率、内存、硬盘、光驱、串口状态
- 虚拟硬盘：浏览器内存里的 256MB 裸盘（hda）；启动时 `pkgs=alpine-conf,alpine-base` 会装好 `setup-alpine`，
  可直接 `setup-alpine` 安装到 `/dev/sda`；需要手动格式化时用 `mkfs.ext4 /dev/sda`
- 硬盘下载采用分块流式（`showSaveFilePicker` 优先，否则 1MB 分块 Blob），关机按钮先停 VM 再导出，避免移动端内存不足闪退
- apk 源：通过 `alpine_repo` 参数指向 `dl-cdn.alpinelinux.org` 网络源（不是光驱里的本地源），
  并在 initramfs 阶段通过 DHCP 获取网络；进入系统后 `/etc/resolv.conf` 由 DHCP/initramfs 设置

## Contributors

- [DeepSeek](https://www.deepseek.com/) — project author (built this browser Linux for v86)

- 硬盘下载（「⬇ 下载硬盘」）：点后选择 `raw` 或 `qcow2`；raw 输出带专属文件头（`Deepseek`，
  即 44 65 65 70 73 65 65 6b + 8 字节长度），qcow2 是 v3 无压缩格式
- 硬盘加载（「⬆ 加载硬盘」）：自动识别——带专属 raw 头 → 解包；QCOW2 魔数 `QFI\xfb` → 用 qcow2 解析器；
  否则按普通 raw 处理，加载后重建虚拟机
