# AI 日知社

一个基于 Next.js 的全栈 AI 日报项目。服务端通过 AI HOT 匿名只读 API 拉取并整理数据，前端按五个固定版块呈现响应式日报。

## 功能

- 请求北京时间当天的 `/api/public/daily/{date}`；当天未生成（404）时查询 `/api/public/dailies` 并回退到最近一期
- 固定版块：模型发布/更新、产品发布/更新、行业动态、论文研究、技巧与观点
- 服务端统一清洗、连续编号、摘要截断（最多 60 个 Unicode 字符）与安全 URL 校验
- 免费观察雷达：从 AI HOT 今日精选池识别关键人物和国产模型厂商，不需要 X API 或付费 Token
- 雷达命中内容自动去重、在原五版块内优先排序，并显示“关键人物 / 国产模型 / 今日增补”徽标
- 首页支持选择往期日期、强制刷新、版块锚点和响应式卡片网格
- 内置标准化接口：`GET /api/daily?date=YYYY-MM-DD&fresh=1`
- AI HOT 数据默认缓存 15 分钟；`fresh=1` 可跳过缓存

## 本地运行

```bash
cp .env.example .env.local
npm install
npm run dev
```

打开 `http://localhost:3000`。

生产环境请把 `.env.local` 中的 `AIHOT_USER_AGENT` 联系信息替换成自己的邮箱或项目网址。AI HOT 无需 API Key，请勿把浏览器、Cookie 或账号信息传给接口。

## 接口示例

```text
GET /api/daily
GET /api/daily?date=2026-07-15
GET /api/daily?fresh=1
```

返回的是已经整理好的页面数据：五版块固定顺序、全局编号、中文人话时间与不超过 60 字的摘要。

## 免费观察雷达

观察名单维护在 `src/lib/watchlist.ts`，当前包含 10 位关键人物和 20 家国产模型或 AI 厂商，包括 DeepSeek、智谱 AI、月之暗面、MiniMax、阿里千问、腾讯混元、百度文心、字节豆包、阶跃星辰、百川智能、面壁智能等。

当访问北京时间当天日报时，服务端会额外请求一次 AI HOT 今日精选池并在本地匹配观察名单。历史日报只标记原日报已有条目，不混入今天的增量内容。

## 数据与版权

数据源为 [AI HOT](https://aihot.virxact.com/agent)。页面保留 AI HOT attribution、站内阅读页与第三方原文入口。摘要可能由 AI 生成，涉及数字、政策或原话时请回原文核对。
