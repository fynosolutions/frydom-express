# AGENTS.md — Frydom Express 布鲁克林店官网

给在这个仓里干活的 AI 助手和同事。先读完这页再动手。配色、字体、图片规矩在 `DESIGN.md`。

## 这是什么

- Frydom Express 布鲁克林店（Fyno 内部店号 001）的店铺官网。中英双语，Astro 静态站。
- 正式域名：https://frydomexpressny.com （`www` 跳到根域名）。
- `frydomexpress.com` 是品牌总部的加盟站，不归我们，别当成本站域名。加盟页的规范网址指回总部站，是故意的。
- `README.md` 里的「wei34 项目」「frydomexpress.com 当正式域名」「私有仓库」是 2026-10 的旧说法，以本页为准。

## 怎么上线

- 推 `main` = 直接上正式站。Vercel 项目 `frydom-express-preview` 连着本仓，生产分支是 `main`（2026-12-21 核对）。
- 所以：先开分支，开 PR，看过再合并。合并后等一两分钟，打开正式域名回读改动。
- `frydom-express-preview.vercel.app` 会永久跳到正式域名，不是独立预览；`vercel.preview.json` 是带「不收录」响应头的预览配置，只给单独的预览部署用，别拿它覆盖 `vercel.json`。

## 本地怎么跑（Node 22.12 以上）

```sh
npm ci
npm run dev          # 改源码时用
npm run build        # 出静态站到 dist/
npm run preview      # 看构建结果，默认 http://127.0.0.1:4321 ，端口被占用就 PORT=别的端口
npm test             # 静态检查：页面、菜单、链接、资源
npm run test:browser # Playwright：多种屏宽、交互、表单
```

关预览只关自己起的进程，别用 `pkill` 一把关。

## 改哪里

- 菜单、门店、时间、文案：`src/data/site.json`（唯一内容来源，中英两份都要改）。
- 样式：只往 `src/styles/fyno-audit.css` 末尾加（它最后加载），别改前面那些历史样式文件。
- 页面短文案和结构化数据：`src/lib/site.ts`、`src/components/`。
- 跳转和响应头：`vercel.json`。

## 不能碰

- 不跑 `npm run migrate`：它会用旧快照覆盖 `src/data/site.json`。
- 不删 `vercel.json` 里的跳转、统计代码、表单收件设置；要改先问 Fyno。
- 不写老板姓名、私人电话、经营公司名。页面上只出现餐厅名和店的公开电话、地址。
- 菜名和价格只按店里确认的菜单写。没核实的价格留空，不填 0，不猜。
- 中文菜单里「肶翼双飞套餐」的「肶」是对的，别改成「腿」。

## 容易踩的坑

- `/assets/*` 缓存一年：换图必须换新文件名，同名替换客人看到的还是旧图。
- 首页默认英文靠 `vercel.json` 的跳转（没有 `frydom-lang=zh` 这个 cookie 就去 `/en/`）。本地预览不跑这条跳转，只能在线上验。
- 箭头这类符号字符在构建时由 `scripts/postbuild.mjs` 换成内联图标，源码里照常写。
- 首页有开场动画和弹窗（一次访问只弹一次），截图前先等它们结束；长截图里菜单卡「没图」多半是懒加载。

## 交付前检查

先跑 `npm run -s verify`（步骤和退出码见 `.claude/skills/verify/SKILL.md`），再过下面几条。

1. `npm run build` 和 `npm test` 通过；动了表单、导航、布局再跑 `npm run test:browser`。
2. 手机尺寸看一遍每个改过的页：iPhone 390 宽、安卓 360 宽。没有横向滚动，图不破，按钮字不变蓝。这是模拟，汇报里写明，请人用真手机再看一眼。
3. 标题不许一个字或一个词单独占一行。
4. 改过的按钮和链接逐个点：文字和去向一致，点单、电话、导航都通。
5. 中文页和英文页都看。
6. 合并后回读正式域名，确认改动在线上，首页状态正常。
