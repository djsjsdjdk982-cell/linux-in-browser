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

## Contributors

- [DeepSeek](https://www.deepseek.com/) — project author (built this browser Linux for v86)
