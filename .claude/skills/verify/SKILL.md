---
name: verify
description: Zen 官网（zenramensushiny.com）改完后的验收：一条命令查价格、按钮、破图、手机溢出，再自己看手机和电脑两套截图。改了这个仓的任何页面、菜单、样式，报「做完」之前必跑；毛说「验收 / verify / 检查一下网站」也用它。
---

# 验收 Zen 官网

目标：毛不用自己打开网站找错。跑完这四步、手里有截图，才可以说「做完」。全程只在本机，**不推分支、不上线**（push main 就是发布给真客人，推别的分支也会生成公开预览网址）。

## 1. 跑命令（约 1 分钟）

```bash
[ -d node_modules ] || npm ci      # 新开的 worktree 才需要；缺浏览器再跑 npx playwright install chromium webkit
npm run -s verify; echo "退出码 $?"
```

它自己构建、起本地服务器、查完关掉。

| 退出码 | 意思 | 你做什么 |
|---|---|---|
| 0 | 全过 | 去第 2 步 |
| 1 | 有新问题，逐条列在「新问题」下 | 先当成这次改动弄坏的，修完重跑 |
| 3 | 没有新问题，只剩登记过、等人定的 | 可以去第 2 步，汇报里写明还剩几个、等谁 |
| 2 | 没跑起来（构建失败或端口被占） | 按提示处理，不算查过 |

**不许为了变绿**改检查脚本、往 `known.json` 加行、把菜塞进 `NO_POS`。检查真的判错了，单独说明证据再改。

它查什么：
- 价格：`/menu/` 和 `/zrm-menu/`（二维码页）上客人看到的价，逐道对 Toast 现读的价。单跑 `node seo/check-prices.mjs`
- 走一遍：19 页 × 4 种屏幕的破图和横向溢出；手机、电脑各走一趟并录屏；点单、订位真的点到 Toast、Resy。单跑 `node seo/check-walk.mjs`
- 按钮：1,600 多条链接的文字和去向、站内链接能打开、锚点落对。单跑 `npm run links`
- 原有的交互测试、SEO、类型、手机符号、菜品图

改价格：晚餐、午市、Happy Hour 要同时改 `content/menus.json` 和 `content/photo-menu.json`，只改一处会红。

## 2. 自己看截图

命令最后一行印出文件夹（默认 `~/Desktop/01_餐厅客户/024_Zen/10_官网/MM-DD-官网验收/时分/`）。用 Read **逐张打开** `手机-*.png` 和 `电脑-*.png`：

| 走到哪 | 要看到 |
|---|---|
| 首页 | 首屏有大图、点单按钮、营业状态；没有空一大块 |
| 菜单（晚餐、午市便当） | 菜名、现金价、刷卡价都在，图是那道菜 |
| 点单 | 下拉里四个入口；点 ORDER DIRECT 到了 Toast 的 Zen Ramen & Sushi |
| 订位 | 到了 Resy 的 Zen Ramen & Sushi |
| 地址电话营业时间 | 150 W 36th St、(646) 870-7509、四行营业时间 |

这次改的页面不在上面几张里，就另外截手机和电脑各一张：先 `npm run preview`（127.0.0.1:3001），看完把它关掉。改了设计或版式，再按全局 skill `verify` 的「网站」那行跑 `phone-check` 和 `design-critic`。

## 3. 改大了再加跑

- 改了弹层、页签、颜色、会自己动的东西：`npm run a11y`（约 1 分钟，CI 也会跑）
- 改了手机导航、视频、相册：`ONLY=iPhone node seo/check-mobile.mjs`（约 1 分钟）。2026-12-28 起已知误报：每页都说「横向溢出 390>390 SVGAnimatedString」，那是右边缘半露头的小猫，不是溢出
- 改了文章、跳转、网址：`GATES-seo-equity.md`

## 4. 清理和汇报

- 命令起的服务器和浏览器自己会关。确认：`lsof -nP -iTCP:3001 -iTCP:3078 -sTCP:LISTEN` 没有输出。自己起的 `npm run preview` 自己关，只关自己起的
- 截图录屏**留着**，那是证据
- 汇报写：退出码、新问题几个、老问题还剩几个等谁、截图文件夹、下面没查到的

## 查不到的（汇报时照实说）

- 这是模拟的手机，不是真 iPhone
- 打烊时跑，Uber Eats 只能认出是本店；停没停单要在 12:30–21:00 再单跑一次 `node seo/check-walk.mjs`（Uber、Yelp 都由主仓 `tools/site_truth.py` 去看）
- Happy Hour 在 Toast 里没有单独菜单，只查官网自己写的统一价
- 宴会菜单（Catering）、加料、大部分清酒、甜品在收银菜单里没有对应，没比价；文章正文里写的价格没查
- 营业时间每次和 Google 一周七天对；店里改时间，网站和 `seo/check-walk.mjs` 的 `FACT` 一起改
- 上线后：线上只跑一遍，`CTA_BASE=https://zenramensushiny.com node seo/check-walk.mjs`，别连跑（10-06 连跑触发过防护，全站 403 一小时）

## 出现「没核实」时:先去看,不许原样交出去

1. 单跑一次那条命令;多半是对方临时没应答
2. 还不行,用 Orca 浏览器(skill `orca-browser`)自己打开那一页,截图存进证据文件夹。Uber Eats 在 Orca 里也要人机验证,这家店我们没有 Uber 商家后台,只能过一会儿再跑
3. 两条路都看不到,才写「核实不了」,并写清试过哪两条、差哪一步

## 出毛病时

- 「营业时间 | … 和 Google 商家页对不上」:先问店里哪个对,再改

- 「正本没能现读」：Toast 登录过期。7 天内会用上次的价并写明日期。重新登录用 skill `orca-browser`，再单跑 `node ~/Desktop/CC-Max-2026/restaurant/zen-024-verify/read_toast.mjs`（只读）
- 「在 Toast 里找不到同名的菜」：先去看 Toast 是改名还是下架。改名加进 `seo/check-prices.mjs` 的 `ALIAS`；真没有才放 `NO_POS`
- 价格正本和 `known.json` 在主仓 `restaurant/zen-024-verify/`。本仓是公开的，别把它们抄进来
