---
name: verify
description: Frydom 官网（frydomexpressny.com）改完后的验收：一条命令查价格、按钮、破图、手机溢出、地址电话营业时间，再自己看手机和电脑两套截图。改了这个仓的任何页面、菜单、样式，报「做完」之前必跑；毛说「验收 / verify / 检查一下网站」也用它。
---

# 验收 Frydom 官网

目标：毛不用自己打开网站找错。跑完下面几步、手里有截图，才可以说「做完」。全程只在本机，**不推分支、不上线**（推 main 就是发布给真客人）。

## 1. 跑命令（约 50 秒；坏的地方多时约 70 秒）

```bash
[ -d node_modules ] || npm ci      # 新开的 worktree 才需要；缺浏览器再跑 npx playwright install chromium webkit
npm run -s verify; echo "退出码 $?"
```

它自己构建、起本地服务器（随机空端口）、查完关掉。

| 退出码 | 意思 | 你做什么 |
|---|---|---|
| 0 | 全过 | 去第 2 步 |
| 1 | 有新问题，逐条列在「新问题」下 | 先当成这次改动弄坏的，修完重跑 |
| 3 | 没有新问题，只剩登记过、等人定的 | 可以去第 2 步，汇报里写明还剩几个、等谁 |
| 2 | 没跑起来（构建失败） | 按提示处理，不算查过 |

**不许为了变绿**改检查脚本、往 `known.json` 加行、把菜从 `NAME` 里拿掉。检查真的判错了，单独说明证据再改。

它查什么（能单跑的在 `scripts/verify-site/`，单跑前先 `npm run build`）：
- 价格 `check-prices.mjs`：中英文菜单每个规格，对 Chowbus 现读的店内收银价和线上点单价；首页和活动页的手枪腿、大炸鸡桶价
- 按钮 `check-links.mjs`：每个链接的文字和去向；外部网址用真浏览器打开看是不是本店
- 走一遍 `check-walk.mjs`：20 页 × 4 种屏幕的破图和横向溢出；手机、电脑各走一趟并录屏，核对地址、电话、营业时间
- 原有的 `npm test`（站内链接、菜单、结构）和 `npm run test:browser`（152 条交互测试）

「提醒」不算错，汇报时带上（例：收银在卖、官网菜单没有的菜）。

改价格：`src/data/site.json` 中英两份，加 `scripts/verify.mjs` 里的 `printedPrices`，三处一起改，只改一处会红。

## 2. 自己看截图

命令最后一行印出文件夹（默认 `~/Desktop/01_餐厅客户/001_Frydom/10_官网/MM-DD-官网验收/时分/`）。用 Read **逐张打开** `手机-*.png` 和 `电脑-*.png`：

| 走到哪 | 要看到 |
|---|---|
| 首页、中文首页 | 小鸡、FRYDOM 大字、点单按钮；没有空一大块 |
| 弹窗 | 6 秒后出一次，海报完整，能关掉 |
| 菜单、菜单-鸡翅 | 菜图是那道菜，小份大份价都在 |
| 点单框、点单到 Chowbus | 两个平台；点 Order direct 到了 Frydom Express (Brooklyn) |
| 团餐询价表 | 四个必填项和发送按钮；只看，不发 |
| 地址电话营业时间 | 781 61st St、929-805-0718、周日到周四 11–9、周五六 11–10 |

这次改的页面不在上面几张里，就另外截手机和电脑各一张：先 `PORT=4390 npm run preview`，看完关掉自己起的。改了设计或版式，再按全局 skill `verify` 的「网站」那行跑 `phone-check` 和 `design-critic`。

## 3. 清理和汇报

- 命令会把 `npm test` 改写的 `docs/qa/` 报告放回原样；`git status` 应只剩你自己的改动
- 截图录屏**留着**，那是证据
- 汇报写：退出码、新问题几个、老问题还剩几个等谁、截图文件夹、下面没查到的

## 查不到的（汇报时照实说）

- 这是模拟的手机，不是真 iPhone
- 打烊时跑，Uber Eats 和 Chowbus 只能认出是本店；停没停单要在 11:30–20:00 再单跑一次 `node scripts/verify-site/check-links.mjs`（由主仓 `tools/site_truth.py` 去看）
- 加盟表单交给总部的 HubSpot，信到总部谁手里我们看不到；团餐询价是打开客人自己的邮件程序
- 海报图和 PDF 菜单里印的价没查；活动内容（九折、满额赠品、盲盒）没有正本可对
- 店里改营业时间，网站数据和 `check-walk.mjs`（`FACT` 和 Google 那段）要一起改。Chowbus 上的线上点单时间本来就早半小时收
- 首页默认跳英文靠 `vercel.json`，本地不跑，只能线上看
- 上线后：线上只跑一遍 `CTA_BASE=https://frydomexpressny.com node scripts/verify-site/check-walk.mjs`，别连跑（还没在线上试过）

## 出现「没核实」时:先去看,不许原样交出去

1. 单跑一次那条命令;多半是对方临时没应答
2. 还不行,用 Orca 浏览器(skill `orca-browser`)自己打开那一页,截图存进证据文件夹。Uber Eats 在 Orca 里也要人机验证,这家店我们没有 Uber 商家后台,只能过一会儿再跑
3. 两条路都看不到,才写「核实不了」,并写清试过哪两条、差哪一步

## 出毛病时

- 「营业时间 | … 和 Google 商家页对不上」:先问店里哪个对,再改

- 「读不到 Chowbus」：单跑 `python3 ~/Desktop/CC-Max-2026/restaurant/frydom-001-verify/read_chowbus.py`（只读），看是登录还是网络。不用旧价顶
- 「在店内收银里找不到」：先看 Chowbus 是改名还是下架。改名才改 `check-prices.mjs` 的 `NAME`
- 只有一条交互测试新红、又和改动无关：单跑那条 `npx playwright test -g "测试名"`，稳定红才算真的
- 读价脚本和 `known.json` 在主仓 `restaurant/frydom-001-verify/`，只在这台 Mac 上有。本仓是公开的，别把它们抄进来
