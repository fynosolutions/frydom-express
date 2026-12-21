# DESIGN.md — Frydom Express 官网的样子

色值和字体都是 2026-12-21 从本仓源码读出来的。改之前先看这页，改完同步这页。

## 颜色

| 用途 | 色值 | 在哪 |
|---|---|---|
| 主红（按钮、标题、色块） | `#c82c1b` | `--accent` / `--poster-red`，`src/styles/home-poster.css` |
| 深一点的红（悬停） | `#b82517` | `--accent-strong` |
| 页头店名字 | `#a3241a` | `src/styles/fyno-audit.css` |
| 黄（首页色块） | `#fbd65b` | `--poster-yellow` |
| 菜单页红 / 黄 / 白 | `#ed291c` / `#ffda50` / `#fffdf8` | `src/styles/menu-crav.css` |
| 奶油底 | `#f9ecd2`、`#faeec9` | `--cream` |
| 纸色底 | `#fff7e8` | `--paper` |
| 深棕字 | `#382318` | `--poster-ink` |

首页是红、奶油、黄三个大色块。别再加第四种主色。
`site.json` 里 `brand.colors` 那组橙色是最早迁移旧站时记的，现在页面主色以上表为准。

## 字体

字体文件都在 `public/assets/fonts/`，本站自己托管，不连外部字体服务。

| 用途 | 英文页 | 中文页 |
|---|---|---|
| 正文 | DM Sans | DM Sans + 系统黑体（苹方 / 微软雅黑） |
| 标题 | Frydom Display Wide，后备 Mouse Memoirs | Frydom Han Wide，后备 Smiley Sans（得意黑） |
| 字标、页脚大字 | Modak | 同左 |

中文字体做过子集（`src/styles/cjk-subset.css` 是脚本生成的，别手改）。新加的中文字如果显示成后备字体，重跑 `scripts/subset-cjk-fonts.py`。

## Logo 和吉祥物

- Logo 图标：`public/assets/original/a4753cd2-logo-mark-240.webp`，路径记在 `site.json` 的 `brand.logo`。
- 吉祥物小鸡（白公鸡、蓝背带裤、红披风）：`public/assets/offers/` 下的 `mascot-run-cup.webp`、`happy-mascot.webp`、`staff-mascot.webp`。
- Logo 和吉祥物只用现成文件，不让 AI 重画，不改色，不拉伸。

## 图片规矩

- 菜品图用店里真实的样子。手枪腿是店里自己的做法，不是脆皮款；不用白底 AI 鸡腿。
- 透明底菜品图放在色块上，保持食物原色，不加正片叠底。
- 不要花边、复古招牌风。实拍照片不拼成卡片网格。
- 字和吉祥物不互相盖住。
- 换图必须换新文件名（缓存一年）。
- 每张图写清楚内容的 `alt`。

## 文字规矩

- 默认英文，英文大、中文小，英文文案要短。
- 定位句：Chinese-style and Korean-style fried chicken + Taning lemon tea。不写 Korean-American。
- 标题不许一个字或一个词单独占一行；改字号后在 360 宽重看。

## 动效

- 首页开场动画、首屏小鸡沿 FRYDOM 字母跳、首页活动弹窗，都是定过的，别删。
- 系统开了「减少动态效果」时动效要停。新加的动效同样要守这条。
- 悬停放大只给用鼠标的设备，触屏不要。
