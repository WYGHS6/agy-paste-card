# agy-paste-card

Antigravity 输入框**长文本粘贴自动折叠为引用卡片**扩展，基于 [chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) 的 `user/custom.js` + `user/custom.css` 钩子机制。

## 功能特性

- **粘贴即折叠，不撑爆输入框**：向 Antigravity 对话输入框粘贴超过 `500` 字或 `10` 行的纯文本时，自动拦截并折叠为输入框顶部的 `引用 N行/M字` 胶囊标签，支持同时挂接多段引用文本。
- **附言与引用分离发送**：挂接引用胶囊后可继续在输入框内键入提示词或问题；即使不输入额外文字，也可直接回车或点击发送按钮提交。
- **隐藏锁高防闪烁注入**：提交瞬间锁定编辑器高度并隐藏闪烁，再将折叠内容与附言合并提交，避免长文本在发送前突然撑开界面。
- **历史气泡保持卡片形态**：发送完成后，用户消息气泡内自动还原为可点击的引用卡片 + 下方独立附言文本（支持刷新 / 切会话后通过 `localStorage` 与长度兜底继续保持折叠）。
- **亚克力毛玻璃全文预览弹窗**：
  - 发送前点击胶囊：可查看全文、单键“展开到输入框”还原编辑，或点击右上角 `×` 移除。
  - 发送后点击历史气泡卡片：弹出高透亚克力（Acrylic）全文预览窗，支持一键“复制全文”。
- **热重载安全**：内置独立 `cleanupAll` 清理钩子，支持与 `agy-compact-button`、`agy-selection-translate` 等其它 `user/custom.js` 扩展并存。

## 安装方式

前置条件：已安装并启用 [chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)。

1. 下载本仓库中的 `custom.js` 和 `custom.css`（或 Release 压缩包）。
2. 将两份文件放入 `theme-patch` 的 `user/` 目录：
   - Windows 默认常见路径：`%USERPROFILE%\.gemini\antigravity\theme-patch\user\`
   - 若已启用其它 `user/custom.js` 扩展，可将各自 IIFE 代码段与 CSS 样式直接合并进同一份 `custom.js` / `custom.css`。
3. 常驻守护进程通常会在数秒内自动热重载；如未立即生效，可执行：
   ```bash
   node install.mjs verify
   ```

## 说明

- **适用版本**：Antigravity `2.36 ~ 2.37`（已在 `2.37.0` 实测通过）。
- **阈值配置**：默认在 `custom.js` 顶部通过 `PASTE_CHAR_THRESHOLD = 500` 与 `PASTE_LINE_THRESHOLD = 10` 控制，按需可自行调整。
- 本扩展仅作前端 UI 拦截与折叠展示，不修改 Antigravity 核心二进制文件。

## License

MIT
