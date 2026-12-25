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

## 如何启动

> 网络：`start.sh` 会同时启动静态服务和一个**本地 WISP 中转**（`@mercuryworkshop/wisp-js`，同一个端口 8080），
> 页面里的 `network_relay_url` 指向 `ws://<当前主机>:<端口>/`，不需要第三方中转。
> 首次需要执行一次 `npm install`（依赖已写进 `package.json`）。

```sh
npm install
./start.sh
```

启动后，在浏览器打开：`http://127.0.0.1:8080/index.html`

## 如何启动（旧说明）

```sh
./start.sh
# 或者：sh start.sh
```

启动后，在浏览器打开：

```
http://127.0.0.1:8080/index.html
```

整个模拟器在浏览器里运行（v86 把 x86 指令翻译成 WebAssembly），服务端只负责提供静态文件；内核镜像下载完成后就完全离线可跑。
手机上点一下屏幕会弹出键盘，输入会传给 Linux 终端。

如 8080 端口已被占用，请修改 `start.sh` 中的端口号为其他空闲端口，或改用 `python3 -m http.server <端口>`。

## 注意事项

- 浏览器需要支持 **WebAssembly** 才能运行 v86 模拟器。
- 请在本地运行，不要部署到远程服务器或公网访问。

## 界面功能

- 顶部工具栏：重启、关机（关机时会自动下载硬盘 `.img`）、下载硬盘、下载 ISO、清除串口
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
