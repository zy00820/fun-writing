# 趣作文社区 · 单文件前端 + Supabase 后端 + 恒擎云授权登录

一个「互发作文 + 追更连载」的社区前端：**单文件 `index.html`**（Supabase SDK 与应用逻辑已全部内联，双击即可打开），数据落在 **Supabase**，登录复用 **恒擎云** 账号体系。

---

## 目录

```
fun-writing/
├── index.html            ← 交付物：单文件应用（SDK + 逻辑已内联）
├── build.py              ← 重新打包脚本（改了 src/ 后跑一次）
├── src/
│   ├── index.src.html    ← 页面骨架（含顶部 CONFIG 配置区）
│   └── app.js            ← 应用逻辑（数据层 + 授权登录）
└── supabase/
    ├── schema.sql        ← 建表 + RLS + 计数触发器
    └── seed.sql          ← 演示种子数据
```

---

## 三步接上真实后端

1. **建表**：Supabase Dashboard → SQL Editor → 新建查询，把 `supabase/schema.sql` 全文粘进去执行；再执行 `supabase/seed.sql`（可选，用来灌入和页面一致的示例作品）。
2. **核对配置**：打开 `index.html`，找到文件顶部的 `CONFIG 配置区`，确认：

   ```js
   window.QZW_CONFIG = {
     supabase: { url: 'https://dtqvmhknipzqbuflutob.supabase.co',
                 key:  'sb_publishable_csJKpjMoN2IN4Vezf6wfTw_jtQiEUF9' },
     hengqing: { promoUrl: 'https://zy00820.github.io/zhanxu-gongfang/promo.html',
                 loginUrl: 'https://zy00820.github.io/zhanxu-gongfang/admin.html' },
     demo: false
   };
   ```

   页面右下角也有「后端配置 CONFIG」卡片，运行时可直接改并保存到 localStorage（改完自动刷新）。
3. **打开页面**：双击 `index.html`。左栏的状态灯会显示 **已连接 Supabase** 或 **演示数据（后端未就绪）**。

> ⚠️ publishable key 写在前端是安全的；**service_role key 绝对不要写进这个文件**。

---

## 恒擎云授权登录是怎么打通的

恒擎云本身就运行在同一个 Supabase 项目（`dtqvmhknipzqbuflutob`）上：恒擎云用户的登录身份就是 Supabase `auth.users` 里的记录，业务资料存在 `profiles` 表（`uid` / `username` / `level` / `role` / `coin` …）。

所以趣作文**不再单独维护一套账号**：

| 步骤 | 做法 |
|---|---|
| 1. 验证身份 | 前端调用 `supabase.auth.signInWithPassword({email, password})`，走的就是恒擎云同一套 auth，密码只在浏览器与 Supabase 之间传递，本地不存储 |
| 2. 同步身份 | 登录成功后读 `profiles` 表中 `auth_id = 当前用户` 的行，取出恒擎云 **UID / 昵称 / 等级**，在顶栏与左栏展示 |
| 3. 建立趣作文档案 | 首次登录时 upsert 一行 `writing_profiles`（按 `auth_id` 唯一），把 `hengqing_uid` 一并记下 |

因此：**恒擎云账号 = 趣作文账号**，换设备登录后追更、留言、书架都跟着账号走。登录弹窗里也放了「了解恒擎云」和「去恒擎云登录页」两个入口（后者指向 `admin.html`）。

想更「标准」的第三方授权体验（跳转授权页、拿 code 换 token），需要恒擎云侧新增一个 `authorize` 端点或 Edge Function——目前恒擎云只有邮箱密码 + 扫码登录，没有对外的 OAuth/OIDC 端点。

---

## 数据表

| 表 | 用途 | 关键字段 |
|---|---|---|
| `writing_profiles` | 趣作文用户档案 | `auth_id`（关联 auth.users）、`hengqing_uid`、`nickname` |
| `stories` | 作品 / 连载 | `title`、`tags`、`status`、`cur_chapters`/`total_chapters`、`next_chapter`、`next_update_at`、各计数字段 |
| `story_chapters` | 章节 | `story_id`、`idx`、`title`、`content`、`published_at` |
| `story_follows` | 追更关系 | `story_id` + `user_auth_id` 唯一 |
| `story_likes` | 点赞 | `story_id` + `user_auth_id` 唯一 |
| `story_comments` | 留言 | `story_id`、`author_name`、`content` |

RLS 策略：作品与章节公开可读；追更 / 点赞 / 留言只能本人写；作品与章节只能作者本人改删。
触发器自动维护 `follow_count` / `like_count` / `comment_count` 与连载进度，避免计数漂移。

---

## 常见问题

**左栏状态灯显示「演示数据（后端未就绪）」**
说明 `writing_profiles` 表还不存在。先执行 `supabase/schema.sql`；想让页面继续以离线演示态预览，把 `CONFIG.demo` 设为 `true`。

**登录提示「恒擎云账号或密码不正确」**
说明请求已真实发到恒擎云的 auth 服务。若恒擎云侧账号用的是「账号」而非邮箱，请用注册时绑定的邮箱登录。

**发布 / 留言报 RLS 错误**
检查 `author_auth_id` 是否等于当前登录用户的 `auth.uid()`，以及对应表的 insert policy 是否已创建。

**改了 `src/` 里的代码**
跑一次 `python3 build.py` 重新生成单文件 `index.html`。

---

## 可以接着做的

- 连载更新提醒：新增 `notifications` 表 + 定时任务/Edge Function，作者发章后给追更者推送
- 互评互改：红笔批注数据模型（`annotations` 表），老师/同伴在原文上圈画
- 恒擎云联动：把趣作文做成一个 rpk 应用挂到恒擎云开发者中心，沿用恒擎云账号与腕上畅聊
