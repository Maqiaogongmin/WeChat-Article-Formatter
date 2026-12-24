# 文笺

文笺是本地运行的微信公众号 Markdown 排版器。把稿件粘贴或导入，在右侧预览，再用「复制到公众号」把富文本放进剪贴板。

## 启动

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
- 点击预览上方的当前主题名称，打开主题库，再选择「调整主题」。可以调整主色、正文大小和行距，也可以逐个元素编辑 CSS，实时预览后存为自己的主题。

## 让智能体制作主题

点击文笺首页顶部的「复制 AI 技能口令」，把 GitHub 技能地址和安装要求粘贴给智能体。安装后即可调用 [`wenjian-theme-manager` 技能](.agents/skills/wenjian-theme-manager/SKILL.md) 设计和管理主题。

「我的」中已附带一套可修改的 [研究笔记](themes/custom/custom-research-notes.json)。也可以复制 [内置默认主题](themes/builtin/wechat-default.json) 到 `themes/custom/custom-你的英文主题名.json`，修改 `name`、`swatch` 和需要调整的 `styles`。文件名只用小写英文、数字和连字符，以 `custom-` 起头。可用元素在 [src/theme.js](src/theme.js) 的 `slots` 中定义，也和界面下拉选项一致。每个值是一段 CSS 声明，例如：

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

浏览器「我的」会读取这些文件。页面里保存、删除主题，也会直接修改同一个目录。导出的 JSON 可以交给另一台电脑导入。智能体可以检查 `GET /api/themes` 返回的 `themes` 和 `errors`，也可通过 `PUT /api/themes/custom-你的英文主题名` 写入 JSON，或用 `DELETE` 删除其创建的模板。

内置主题来自 [花生公众号排版器](https://github.com/alchaincyf/huasheng_editor)，[保留 MIT 署名和许可](themes/builtin/LICENSE-huasheng.txt)。公众号 HTML 输出参考了 [WeMD](https://github.com/tenngoxars/WeMD) 的内联排版思路。
