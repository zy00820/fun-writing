# 轻阅社区 · 手机版社区前端（Supabase 后端 + 恒擎云授权登录）

一个「互发作品 + 追更连载」的阅读社区。**单文件 `index.html`**（Supabase SDK 与应用逻辑已全部内联，双击即可打开），数据落在 **Supabase**，登录与私信复用 **恒擎云** 账号体系。

> 前身是「趣作文社区」，现已更名为 **轻阅社区**，并按恒擎云的前后端规范重做。

---

## 目录

```
fun-writing/
├── index.html            ← 交付物：单文件应用（SDK + 逻辑内联）
├── build.py              ← 重新打包（改了 src/ 后跑一次）
├── scripts/
│   └── setup_supabase.py ← 后端一键装配 + 端到端联调
├── src/
│   ├── index.src.html    ← 页面骨架（含顶部 CONFIG 配置区）
│   ├── app.js            ← 应用逻辑（数据层 + 授权登录 + 私信）
│   └── vendor/supabase-sdk.js
└── supabase/
    ├── schema.sql        ← 建表 + RLS + 计数触发器
    └── seed.sql          ← 演示种子数据
```

---

## 功能

**底部导航（首页 / 私信 / 我的）**，手机端固定在底部（含安全区适配），桌面端收成悬浮胶囊条。

| 页面 | 内容 |
|---|---|
| 首页 | 发布框、今日命题、筛选 Tab（推荐/最新/追更中/已完结）、作品卡片流（连载进度条 + 下一章预告）、章节抽屉、留言、追更/点赞 |
| 私信 | 直接拉取 **恒擎云私信表 `dm_messages`**：会话列表 → 聊天窗 → 发送消息（写入恒擎云同一张表） |
| 我的 | 恒擎云身份卡与资料（昵称 / UID / 等级 / 角色 / 金币 / 余额 / 手表 ID / 注册邮箱 / 注册时间 / 账号状态）+ 轻阅社区统计 + 官方入口 + 退出登录 |

## 恒擎云对接（沿用其前后端规范）

调研自 `zy00820/zhanxu-gongfang`：

- **前端**：单文件 SPA、原生 JS + 内联 CSS（无框架）、移动优先、仅 `@media(min-width:640px)` 一个断点；配色直接用 Tailwind 色板（主色 `#2563eb`、底色 `#f7f8fa`、边框 `#e5e7eb`、文字 `#111827/#1f2937/#6b7280`）——轻阅社区沿用同一套色板与断点策略。
- **后端**：Supabase；表名 snake_case 且无统一前缀（`profiles`、`posts`、`dm_messages`…）；权限靠「表 RLS + `security definer` RPC」；仓库里另有 `*-records.json` 作历史快照兜底。
- **私信**：恒擎云 `dm_messages` 字段为 `id, from_uid, to_uid, text, packet_id, created_at`，收发双方用 **恒擎云 uid**（不是 auth uuid）；读取用 `.or('from_uid.eq.X,to_uid.eq.X')`，写入用 `{from_uid, to_uid, text}`。轻阅社区完全照搬这套写法。

## 后端表结构

| 表 | 用途 |
|---|---|
| `writing_profiles` | 社区档案（`auth_id` 关联 auth.users，`hengqing_uid` 关联恒擎云身份） |
| `stories` | 作品/连载（`cur_chapters`/`total_chapters`/`next_chapter`、计数字段） |
| `story_chapters` | 章节 |
| `story_follows` / `story_likes` | 追更 / 点赞 |
| `story_comments` | 留言 |

RLS：作品与章节公开可读；追更/点赞/留言只能本人写；作品与章节只能作者本人改删。
触发器自动维护 `follow_count`/`like_count`/`comment_count` 与「已更章节数」（总章节数保留作者声明值）。

## 部署与运维

- 站点：<https://zy00820.github.io/fun-writing/>（独立仓库 `zy00820/fun-writing`），主站副本在 `zy00820.github.io/zhanxu-gongfang/fun-writing/`。
- 后端装配（已执行过，脚本保留可复跑）：
  ```bash
  SUPABASE_PAT=sbp_xxx python3 scripts/setup_supabase.py
  ```
  脚本会建表 → 灌种子 → 临时账号端到端联调（发布/追更/点赞/留言 + 触发器计数校验）→ 全部清理。
- 配置：页面顶部 `QZW_CONFIG` 配置区，或右下角「后端配置 CONFIG」卡片（存 localStorage，保存后刷新生效）。

## 常见问题

**左栏显示「演示数据（后端未就绪）」**：说明表不存在，执行 `supabase/schema.sql`（或跑上面的脚本）。
**私信页显示「暂时拉不到恒擎云私信」**：说明 `dm_messages` 的 RLS 未放行当前账号，或该账号没有恒擎云 UID（`profiles` 无对应行）。此时可用快照兜底，真实数据建议在恒擎云后台放开对应策略。
**恒擎云账号与轻阅账号**：同一套 Supabase auth，恒擎云用户登录后自动同步 UID/等级/金币；非恒擎云邮箱注册的账号属于「纯轻阅账号」，没有恒擎云资料与私信。
