# entroaxiom v3 · 公开接口约定

前端只请求**同源** `/api/public/*`，不需要 CORS。站长后台（Pure Admin / Naive UI Admin 等独立系统）走你自己的 `/api/admin/*`，前端站点不关心。

## 通用

- 响应信封：

  ```json
  { "success": true, "data": <payload>, "error": null }
  { "success": false, "data": null, "error": { "code": "VALIDATION_ERROR", "message": "人话", "details": [...] } }
  ```

- **404 要看端点**：
  - 详情（`/essays/{id}`、`/notes/{id}`、`/files/{id}`、`/shelf/{id}`）返回 404 → 页面显示「内容不存在」（正常语义）；
  - 列表（`/essays`、`/notes`、`/files`、`/shelf`、`/guestbook`）返回 404 → **当错误处理**，显示"加载失败"并提示检查反代，
    不能吞成空列表 —— 列表接口只会返回数据或空数组，404 只说明 `/api/public/*` 没转发到后端
    （前端抛 `ApiRequestError{status:404, code:'ENDPOINT_NOT_FOUND'}`）。
- 只返回 `visibility=public` 且 `status=published` 的内容。401/403/422/429/5xx/超时/网络错误分别有独立文案，不降级成"空内容"。
- 日期 `YYYY-MM-DD`；时间戳 ISO 8601（带时区）。可空字段返回 `null`。
- 随笔、笔记、文件和书影音列表默认返回全部公开条目的数组。传入 `page`（从 1 开始）或 `offset`（从 0 开始）及 `limit` 时，响应头 `X-Total-Count` 给出总数。分页默认每页 24 条，最多 100 条，`offset` 优先。
- 超时 15 秒；429 显示「提交太频繁了」。

## 首页、内容索引和版本

| 方法 | 路径 | data |
|---|---|---|
| GET | `/api/public/home` | `HomeData` 含各栏目统计、最近 3 篇随笔、6 篇笔记、6 条书影音、档案总字节数及标签数 |
| GET | `/api/public/content-index` | `ContentIndex` 含搜索、星图和随机漂流共用的摘要列表 |
| GET | `/api/public/content-version` | `{ version: string }`，页面可见时每 30 秒检查一次，返回页面时立即检查 |

首页和索引的 `failed` 数组给出读取失败的栏目，前台继续展示其他栏目。首页另行请求最近 8 条留言。公开内容版本发生变化时，页面清空请求和索引缓存并通知其他同源标签页。缓存有效期为 60 秒。

共享类型与接口路径见 [contract.generated.ts](../src/content/contract.generated.ts)。在后端仓库运行 `npm run contracts:sync` 同步前后台副本，用 `npm run contracts:check` 检查一致性。

## 随笔 essays

| 方法 | 路径 | data |
|---|---|---|
| GET | `/api/public/essays` | `Essay[]`（无 body） |
| GET | `/api/public/essays/{id}` | `Essay` |

```ts
interface Essay {
  id: string;              // slug，≤80
  title: string;           // ≤200
  summary: string | null;  // ≤500
  category: string | null;
  tags: string[] | null;
  date: string | null;     // 写作日期
  updated: string | null;
  mood: string | null;     // 心境，一两个字：晴 / 倦 / 微醺
  place: string | null;    // 写下它的地方
  body?: string;           // Markdown（GFM + $数学$），仅详情接口
}
```

随笔、笔记和书影音均读取已发布快照。编辑工作稿后，再次发布时前台才展示新的内容与封面。

## 学习笔记 notes

同 essays，路径 `/api/public/notes[/{id}]`，无 `mood/place`（与旧版完全兼容）。

## 文件库 files

| GET | `/api/public/files` | `File[]` |
|---|---|---|
| GET | `/api/public/files/{id}` | `File` |

```ts
interface File {
  id: string; name: string; ext: string;
  kind: 'image' | 'pdf' | 'archive' | 'doc' | 'other';   // 其它值按 other
  size: number;            // 字节
  updatedAt: string | null;
  src: string;             // 可下载地址，如 /uploads/public/xxx.pdf
  description: string | null;

  // —— 可选别名（后台新版会一起给；前台按 publicUrl → publicSrc → src 取第一个非空）——
  publicUrl?: string | null;
  publicSrc?: string | null;
  mime?: string | null;
  visible?: boolean;
  status?: 'ready' | 'processing' | 'failed';
}
```

约定：

- 公开文件的地址**只有一种**形态：`/uploads/public/<fileId>.<ext>`。历史文档里出现过的 `/media/...` 已作废
  （前台 Nginx 只反代 `/api/` 与 `/uploads/`，`/media/` 会返回 SPA 的 `index.html`，图片表现为"加载失败"）。
- 私密文件不返回地址：`src`/`publicUrl`/`publicSrc` 全为 `null`。前台遇到"没有地址"时显示「这张图片未公开，暂不显示」。
- 正文里不要残留 `asset:<id>` 这种编辑器内部引用：它是后台的私有写法，前台既不会请求也应显示占位。
  若真漏出来，前台会显示「这张图片未公开，暂不显示」而不是无限重试。

与旧版接口一致。

## 书影音 shelf

| GET | `/api/public/shelf` | `ShelfItem[]` |
|---|---|---|
| GET | `/api/public/shelf/{id}` | `ShelfItem` |

```ts
interface ShelfItem {
  id: string;
  kind: 'book' | 'film' | 'music';       // 未知值按 book
  title: string;
  creator: string | null;                // 作者 / 导演 / 音乐人
  year: number | null;
  rating: number | null;                 // 0–5，允许 .5；越界会被夹紧
  status: 'done' | 'doing' | 'want';     // 已抵达 / 航行中 / 待观测
  date: string | null;                   // 标记日期
  tags: string[] | null;
  quote: string | null;                  // 摘句
  review: string | null;                 // 短评，纯文本，空行分段
  cover: string | null;                  // 封面 URL；为空时前端生成星云封面
  coverUrl?: string | null;              // 优先读取的公开封面 URL
  link: string | null;                   // 外链（豆瓣等）
}
```

## 留言区 guestbook

### 列表

`GET /api/public/guestbook?offset=0&limit=12` 按时间倒序返回已审核留言，每次最多 50 条。

```ts
{
  items: {
    id: string;
    name: string;
    site: string | null;
    body: string;                          // 纯文本，前端不渲染 HTML
    sigil: 'sun'|'moon'|'mercury'|'venus'|'mars'|'jupiter'|'saturn' | null;  // 未知值按 moon
    createdAt: string;
    reply: { body: string; createdAt: string } | null;   // 站长回复
  }[];
  total: number;
}
```

**不要**在公开接口返回 email。

### 提交

`POST /api/public/guestbook`，请求头含 `Content-Type: application/json` 与 `X-Requested-With: entroaxiom`（可用于简单 CSRF 校验）：

```json
{ "name": "过路人", "email": "可选", "site": "https://可选", "body": "留言", "sigil": "venus" }
```

| 字段 | 规则 |
|---|---|
| name | 必填，去首尾空格，≤24 字 |
| body | 必填，2–500 字（按 Unicode 字符计） |
| email | 可选，≤120 |
| site | 可选，http(s)，≤200 |
| sigil | 上表七个之一 |

- 成功 201：`data = { id, status: 'pending' | 'approved', createdAt }`。`pending` 时前端在本机显示「等待审核」的虚线彗星。
- 校验失败 422：`error.details` 用 FastAPI 风格 `[{ "loc": ["body", "name"], "msg": "..." }]`，前端会高亮对应字段。
- 频率限制 429：`error.code = "RATE_LIMITED"`。
- 前端有隐藏蜜罐字段，机器人填写时直接不提交；后端仍应自行限流。

后台审核、回复或删除公开留言会更新内容版本。留言页刷新已展开的范围，同时保留本机待审内容和正在填写的表单。

## 会员 member

会话是 **httpOnly Cookie**（默认名 `mid`，30 天），前端读不到 token，同源请求自动携带。
响应信封与上文一致；未登录时 `/auth/me` 与 `/favorites` 返回 401 —— 这对前端是「匿名」而不是错误。

| 方法 | 路径 | 请求 | data |
|---|---|---|---|
| POST | `/api/public/auth/register` | `{ email, password, nickname?, avatar? }` → 201 | `{ member }` + Set-Cookie |
| POST | `/api/public/auth/login` | `{ email, password }` | `{ member }` + Set-Cookie |
| POST | `/api/public/auth/logout` | —— | `{ ok: true }`（未登录、重复登出也 200） |
| GET | `/api/public/auth/me` | —— | `{ member }`；匿名 401 `UNAUTHORIZED` |
| PATCH | `/api/public/auth/me` | `{ nickname?, avatar? }` | `{ member }` |
| GET | `/api/public/favorites` | —— | `{ items: [{ type, id, createdAt, summary }] }`，新的在前 |
| PUT / DELETE | `/api/public/favorites/{type}/{id}` | —— | `{ active: true / false }`，收藏与取消都幂等 |
| GET | `/api/public/favorites/counts?type=essay&ids=a,b` | —— | `{ counts: { <id>: <n> } }`；**匿名可读**，`type` 必填、`ids` 最多 60 个 |

```ts
interface Member {
  id: string;
  email: string;
  nickname: string;                 // 2–24 字，按 Unicode 码点计
  avatar: 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | null;
  createdAt: string;                // ISO 8601
}
```

- 口令 10–72 位，至少一个字母 + 一个数字；邮箱 ≤254；不传 `nickname` 时取邮箱 `@` 前的前 16 个字符。
- `PATCH` 只改出现的字段：`avatar` 显式传 `null` 才清空，省略表示保持原值。
- `avatar` 与留言区共用七个印记 key；前端按 key 渲染 SVG，不接受任意图片地址。
- 所有写请求（POST / PUT / PATCH / DELETE）必须同源（`Origin` 或 `Referer`）**且**带 `X-Requested-With: entroaxiom`，否则 403 `FORBIDDEN`。
- 收藏类型只有 `essay / note / shelf / file`；目标必须**当前公开**，否则 404 `NOT_FOUND`（不区分「不存在」与「私密」，避免泄露）。
- 收藏摘要 `summary` 为 `{ title: string, date: string | null }`。明确返回 `null` 时显示「这条内容已不在公开范围」。旧版接口省略该字段时显示资源 ID。请求失败时显示重试入口。
- 错误码：`EMAIL_TAKEN`(409)、`INVALID_CREDENTIALS`(401，邮箱不存在与口令错误同一句话)、`UNAUTHORIZED`(401)、`VALIDATION_ERROR`(422，`details: [{ loc, msg }]`)、`RATE_LIMITED`(429，`details.retryAfter` 为秒数)。

## 演示模式

`npm run dev:demo` / `build:demo` 不请求任何接口，数据来自 `src/content/demo/`；留言提交保存在浏览器 localStorage（`entroaxiom:demo-guestbook`）。
