# 文笺

文笺是一款微信公众号 Markdown 排版器。导入或粘贴稿件，选主题，在浅色和深色预览中检查效果，再点「复制到公众号」。

## 在线使用

打开 [wenjian.limare.app](https://wenjian.limare.app/)，即可使用 25 套内置主题。稿件、图片、收藏和自定义主题保存在当前浏览器，可导出主题 JSON 带到另一台设备。

## 本地运行

需要 Node.js 22.12 或更高版本。

```sh
npm ci
npm start
```

打开 [http://127.0.0.1:4177/](http://127.0.0.1:4177/)。日常使用只需运行 `npm start`，主题文件修改会自动更新。用 `npm run build` 检查生产构建，`npm run preview` 在同一地址预览构建结果。

## 排版

- 导入 `.md` 或 `.markdown`，或者从飞书、Notion、Word 粘贴剪贴板提供的富文本。常用标题、列表、链接、表格及加粗、斜体会转成 Markdown。
- 粘贴截图、拖放或选择图片。导入的 Markdown 如果引用了本地图片，再选择这些图片即可按文件名补回原位。静态图片在浏览器端缩放和压缩，GIF 保留原文件。连续图片会排成两列或三列。文章和收藏保存在当前浏览器，图片保存在 IndexedDB。
- 复制结果包含内联 CSS 和本地图片数据。允许跨域读取的网络图片会一并嵌入，其他网络图片保留原地址。微信公众号后台会处理粘贴的 HTML，发布前可以在公众号后台预览。
- 公众号复制会移除背景和边框渐变，同时保留已设置的纯色底色。制作主题时可直接使用 `background-color` 设置文章、引用和表格的底色。
- 含有 GIF 时可以选择是否一起复制。「复制到 X」提供 X Articles 使用的简化富文本。
- 点击顶部的主题名称打开主题库，再选择「调整主题」。可以调主色、字号和行距，也可以逐个元素编辑 CSS，实时预览后存为自己的主题。

## 让智能体制作主题

点击文笺首页顶部的「复制 AI 技能口令」，把 GitHub 技能地址和安装要求粘贴给智能体。安装后即可调用 [`wenjian-theme-manager` 技能](.agents/skills/wenjian-theme-manager/SKILL.md) 设计和管理主题。

- **网页版**：让智能体交付主题 JSON。在任一内置主题上打开「调整主题」，点「导入 JSON」。右侧可以预览，满意后点「保存为我的主题」。编辑已有主题时，也可以先导出 JSON 给智能体。
- **本地项目**：可以让智能体直接改 `themes/custom/`。目录中附带一套可修改的 [研究笔记](themes/custom/custom-research-notes.json)，也可以复制 [默认主题](themes/builtin/wechat-default.json) 作为起点。文件名以 `custom-` 开头，使用小写英文、数字和连字符。修改后，本地页面会自动刷新主题。

主题 JSON 包含 `name`、`swatch` 和 `styles`。样式项来自 [src/theme.js](src/theme.js) 的 `slots`，每个值是一段 CSS 声明。

```json
{
  "name": "研究笔记",
  "swatch": "#31594b",
  "styles": {
    "container": "font-family: system-ui, sans-serif; font-size: 16px; line-height: 1.85; color: #302c28;",
    "h2": "font-size: 22px; line-height: 1.45; color: #31594b; margin: 24px 0 12px;",
    "blockquote": "margin: 16px 0; padding: 8px 16px; background-color: #f1eee8; border-left: 3px solid #31594b;",
    "mark": "background-color: #f1eee8; color: inherit;"
  }
}
```

本地版「我的」读取并写入 `themes/custom/`。智能体也可以通过 `GET /api/themes` 读取主题，通过 `PUT /api/themes/<id>` 保存，或用 `DELETE` 删除用户指定的自定义主题。

## 部署

使用 Cloudflare Workers 静态资源托管。登录 Wrangler 后，在项目根目录运行 `npm run build:cloudflare` 和 `wrangler deploy`。域名配置在 [wrangler.jsonc](wrangler.jsonc)，发布包只包含内置主题。

部分内置主题来自 [花生公众号排版器](https://github.com/alchaincyf/huasheng_editor)，[保留 MIT 署名和许可](themes/builtin/LICENSE-huasheng.txt)。公众号 HTML 输出参考了 [WeMD](https://github.com/tenngoxars/WeMD) 的内联排版思路。
