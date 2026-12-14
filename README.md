# MoyuLive 前端

直播首页、播放器、实时弹幕和管理后台。前端使用 React、TypeScript、MUI 和 Vite，配合 [MoyuLive API](https://github.com/MoyuLive/api) 与 SRS 6 运行。

## 本地开发

使用 Node.js 22.13 以上的 22.x 或 Node.js 24。Corepack 按 `package.json` 选择 pnpm 版本。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

打开 [本地首页](http://localhost:5173/)。Vite 开发服务器和生产镜像里的 Nginx 都通过同一站点提供页面和服务。

| 浏览器路径 | 本地上游 | Docker 上游 |
| --- | --- | --- |
| `/api/`、`/uploads/`、`/feeds/` | `127.0.0.1:9081` | `api:9081` |
| `/rtc/` | `127.0.0.1:1985` | `srs:1985` |
| `/live/` 下的 HLS 和 FLV 媒体 | `127.0.0.1:8080` | `srs:8080` |

## 连接配置

按需将 [.env.example](.env.example) 复制为 `.env.local`。Docker 构建时通过同名构建参数传值。浏览器可读取所有 `VITE_` 配置。

| 变量 | 用途 | 默认值 |
| --- | --- | --- |
| `VITE_API_BASE` | HTTP API、封面和房间 WebSocket | 当前站点 |
| `VITE_WHEP_BASE` | WebRTC 播放信令 | 当前站点 |
| `VITE_WHIP_BASE` | WebRTC 推流信令 | 当前站点 |
| `VITE_RTMP_HOST` | RTMP 推流地址 | 当前主机，端口 1935 |
| `VITE_SRT_HOST` | SRT 推流地址 | 当前主机，端口 10080 |
| `VITE_ICE_SERVERS` | WebRTC ICE 服务器的 JSON 数组 | Google STUN |

## 检查与构建

```sh
corepack pnpm lint
corepack pnpm test
corepack pnpm build
```

构建产物在 `dist/`。使用自有 Web 服务器时，将页面路由回退到 `index.html`，并按 [Nginx 配置](nginx.conf) 转发媒体和 WebSocket 请求。
