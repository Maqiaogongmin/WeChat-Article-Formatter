---
name: wenjian-theme-manager
description: Design, preview, refine, and manage reusable WeChat article themes in the Wenjian editor. Use when the user asks to create, revise, import, organize, or verify Wenjian themes.
---

# 文笺主题管理

## 找到主题库

- 在[文笺项目](https://github.com/Maqiaogongmin/WeChat-Article-Formatter)的根目录工作。先读 `README.md` 的「让智能体制作主题」，再查看 `themes/custom/custom-research-notes.json` 和 `src/theme.js` 的 `slots`。需要定位已有主题时，按名称查 `GET /api/themes` 返回的主题 ID，或读取 `themes/custom/` 下的 JSON。
- 自定义主题保存在 `themes/custom/custom-<英文名>.json`。文件名是主题 ID，原地修改时保留文件名。`name` 是页面显示名，`swatch` 用六位十六进制颜色，`styles` 的键来自 `slots`，值是一段内联 CSS 声明。参考现有主题补齐需要的元素。浏览器保存和智能体编辑写的是同一套文件。
- 能访问本地项目时，直接编辑主题 JSON，也可以用 `PUT /api/themes/<id>` 保存。按需求修改、复制、改名或删除指定主题。保留文章正文、内置主题和无关文件。若智能体无法访问用户的本地目录，交付独立 JSON，并引导用户从任一内置主题打开「调整主题 → 导入 JSON → 保存为我的主题」。

## 设计、预览和定稿

1. 根据用户的文章类型、风格参考和使用场景设计。需要多个方向时，每套用独立 JSON，风格差异体现在标题层级、字距行距、留白、引用和高亮。检查文章实际用到的表格、代码块、图注和图片网格。公众号文字背景优先用 `background-color`，边框用纯色，避免渐变触发公众号结构提示。
2. 复用 `http://127.0.0.1:4177/` 上的文笺服务。未运行时在项目根目录执行 `npm start`，依赖缺失时先执行 `npm ci`。用 `GET /api/themes` 确认主题已读取，检查 `errors`。在页面左侧「我的」点选主题，用同一篇 Markdown 对比，右侧可切换「手机端」。`npm start` 下文件修改会自动刷新主题。若「调整主题」面板打开，先保存自己的改动或关闭面板，再看文件里的更新。
3. 用户要求看方案再定稿时，用带「试样」的显示名交付候选，告知名称和预览入口，按反馈迭代同一文件。用户选定后去掉成品的「试样」字样，保留在「我的」供复用。页面支持「调整主题」后保存修改、另存副本、删除和导出 JSON，星标可收藏。
4. 需要验证发布效果时，在文笺「复制到公众号」，用公众号后台检查结构提示和深浅色预览。汇报实际做过的检查，区分本地预览和公众号后台验收。
