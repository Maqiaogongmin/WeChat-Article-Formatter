---
name: wenjian-theme-manager
description: Design, preview, refine, and manage reusable WeChat article themes in the Wenjian editor. Use when the user asks to create, revise, import, organize, or verify Wenjian themes.
---

# 文笺主题管理

## 网页版用户

- 用户在 [wenjian.limare.app](https://wenjian.limare.app/) 使用文笺时，按主题提供独立的 `.json` 文件。自定义主题保存在用户当前浏览器，修改已有主题时，先使用用户导出的 JSON 作为底稿。可从[项目仓库](https://github.com/Maqiaogongmin/WeChat-Article-Formatter)查阅 `src/theme.js` 的 `slots` 和默认主题 `themes/builtin/wechat-default.json`。
- 新主题从任一内置主题打开「调整主题 → 导入 JSON」，导入后可立即预览，定稿后点「保存为我的主题」。更新已有主题时，在该主题上打开「调整主题 → 导入 JSON → 保存修改」。并排比较多套时，可分别保存候选主题，再从「我的」切换。用户可以用「导出 JSON」把主题交给智能体继续修改或带到其他浏览器。

## 本地项目用户

- 在文笺项目根目录工作，先查看 `README.md` 的「让智能体制作主题」和示例 `themes/custom/custom-research-notes.json`。需要定位已有主题时，按名称查 `GET /api/themes` 返回的主题 ID，或查看 `themes/custom/`。
- 直接编辑 `themes/custom/custom-<英文名>.json`，也可以用 `PUT /api/themes/<id>` 保存。文件名是主题 ID，原地修改时保留文件名。保留文章正文、内置主题和无关文件。复用 `http://127.0.0.1:4177/` 上的服务。未运行时执行 `npm start`，依赖缺失时先执行 `npm ci`。用 `GET /api/themes` 检查主题是否读取成功。服务会自动刷新修改后的文件。若「调整主题」面板打开，先保存页面改动或关闭面板，再看文件里的更新。

## 设计、预览和定稿

1. `name` 是主题显示名，`swatch` 用六位十六进制颜色，`styles` 的键来自 `slots`，值是一段内联 CSS 声明。多个设计方向分别用独立 JSON，通过标题层级、留白、引用和高亮拉开差异。检查稿件实际用到的表格、代码块、图注和图片网格。文字背景优先用纯色，避免渐变触发公众号结构提示。
2. 用同一篇 Markdown 对比候选主题。顶部可以切换桌面、手机和浅深色预览。用户要求先比较时，给候选名加「试样」，按反馈迭代。定稿后去掉「试样」，保存到「我的」供复用。
3. 需要验证发布效果时，在文笺点「复制到公众号」，用公众号后台检查结构提示和深浅色预览。汇报实际完成的检查。
