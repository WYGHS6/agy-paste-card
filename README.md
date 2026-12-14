# agy-paste-card

Antigravity 输入框**长文本粘贴自动折叠为引用卡片**扩展（独立插件版，零依赖汉化补丁，同时兼容 `chuanban-antigravity-theme-patch` 的 `user/` 挂载）。

## 功能特性

- **粘贴即折叠，不撑爆输入框**：向 Antigravity 对话输入框粘贴超过 `500` 字或 `10` 行的纯文本时，自动拦截并折叠为输入框顶部的 `引用 N行/M字` 胶囊标签，支持同时挂接多段引用文本。
- **附言与引用分离发送**：挂接引用胶囊后可继续在输入框内键入提示词或问题；即使不输入额外文字，也可直接回车或点击发送按钮提交。
- **隐藏锁高防闪烁注入**：提交瞬间锁定编辑器高度并隐藏闪烁，再将折叠内容与附言合并提交，避免长文本在发送前突然撑开界面。
- **历史气泡保持卡片形态**：发送完成后，用户消息气泡内自动还原为可点击的引用卡片 + 下方独立附言文本（支持刷新 / 切会话后通过 `localStorage` 与长度兜底继续保持折叠）。
- **亚克力毛玻璃全文预览 & 就地编辑弹窗**：
  - 发送前点击胶囊：可在弹窗内**直接编辑文本**（实时同步字数/行数与胶囊预览，支持一键「还原」、`Ctrl+Enter`/`Esc` 收起与防误清空），也可点击「展开到输入框」完整写回或点右上角 `×` 移除。
  - 发送后点击历史气泡卡片：弹出高透亚克力（Acrylic）全文预览窗，支持一键“复制全文”。
- **独立免汉化 & 热重载安全**：自带 CDP 自动注入守护（零第三方 npm 依赖），独立运行不依赖其它插件；若同时安装 `agy-compact-button`、`agy-selection-translate` 也完全隔离无冲突。

## 安装方式

### 方式一：作为独立 Antigravity 插件安装（零依赖汉化补丁）

1. 确保 Antigravity 启动时带有调试端口参数（如 `--remote-debugging-port=9222` 或已生成 `DevToolsActivePort`）。
2. 下载本仓库或 Release 中的 `AGY长文本折叠插件_v2.1.0.zip` 并解压到 Antigravity 插件目录：
   - Windows 默认路径：`%USERPROFILE%\.gemini\config\plugins\agy-paste-card\`
   - 目录内需包含 `plugin.json`、`mcp_config.json`、`assets/`、`server/`、`custom.js`、`custom.css`。
3. 在 Antigravity 插件管理中启用 `agy-paste-card`（或重启 Antigravity），MCP 守护进程会自动每 2 秒检查并注入脚本与样式。

### 方式二：已有 `theme-patch` 用户直接挂载

若本机已安装 [chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)，也可直接将根目录的 `custom.js` 与 `custom.css` 放入 `theme-patch/user/` 目录（已启用其它 `user/` 脚本时直接合并追加即可）。

## 说明

- **适用版本**：Antigravity `2.36 ~ 2.40`（已在 `2.40.0` 实测通过）。
- **阈值配置**：默认在 `custom.js` 顶部通过 `PASTE_CHAR_THRESHOLD = 500` 与 `PASTE_LINE_THRESHOLD = 10` 控制，按需可自行调整。
- 本插件仅作前端 UI 拦截与折叠展示，不修改 Antigravity 核心二进制文件。

## License

MIT
