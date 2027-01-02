# agy-paste-card

Antigravity 输入框**长文本粘贴自动折叠为引用卡片**扩展（`v2.2.1` 独立插件版，零依赖汉化补丁，同时兼容 `chuanban-antigravity-theme-patch` `v6.5.2` 及以下版本的 `user/` 挂载与自动互让）。懒得手动折腾的话，也可以直接把本仓库链接丢给你的 AI Agent 一键代装。

## 功能特性

- **粘贴即折叠，不撑爆输入框**：向 Antigravity 对话输入框粘贴超过 `500` 字或 `10` 行的纯文本时，自动拦截并折叠为输入框顶部的 `引用 N行/M字` 胶囊标签，支持同时挂接多段引用文本，也可手动将长文本收起
- **高可靠逐帧回读提交（v2.2.0 重点升级）**：针对 Antigravity Lexical 编辑器异步写入特性，提交与手动展开均采用持锁受限逐帧轮询回读（最多 18 帧 / 360ms），校验同一会话、同一编辑器、完整正文与发送按钮就绪状态，彻底解决引用已展开但提交中断或卡片残留问题
- **附言与引用分离发送 + 隐藏锁高防闪烁**：挂接引用胶囊后可继续在输入框内键入提示词或问题，也可不输入额外文字直接回车或点击发送；提交瞬间锁定编辑器高度并隐藏闪烁，再将折叠内容与附言合并提交，避免长文本在发送前突然撑开界面
- **历史气泡保持卡片形态**：发送完成后，用户消息气泡内自动还原为可点击的引用卡片 + 下方独立附言文本（支持刷新 / 切会话后通过 `localStorage` 与长度兜底继续保持折叠）
- **亚克力毛玻璃全文预览 & 就地编辑弹窗**：
  - 发送前点击胶囊：可在弹窗内**直接编辑文本**（实时同步字数/行数与胶囊预览，支持一键「还原」、`Ctrl+Enter`/`Esc` 收起与防误清空），也可点击「展开到输入框」完整写回或点右上角 `×` 移除
  - 发送后点击历史气泡卡片：弹出高透亚克力（Acrylic）全文预览窗，支持一键「复制全文」
- **独立免汉化 & 多插件共存**：自带零第三方依赖的 CDP 自动注入守护进程，热重载安全；可单独安装，也可与 `agy-compact-button`、`agy-search-jump`、`agy-selection-translate` 同时启用完全隔离无冲突

---

## 🤖 懒人一键安装（给 AI Agent 看）

如果你懒得手动折腾，直接把本仓库链接发给你的 AI 助手（Antigravity / Claude Code / Codex 等），说一句：

> **帮我按这个仓库的 README 安装 `agy-paste-card` 插件**

### AI Agent 执行指引

当用户要求你安装本插件时，请严格按以下步骤操作：

1. **检查环境**：确认本机已安装 `Node.js >= 22.0.0`（本插件仅使用内置 API，无需执行 `npm install`）
2. **确定安装目录**：
   - Windows：`%USERPROFILE%\.gemini\config\plugins\agy-paste-card\`
   - macOS / Linux：`~/.gemini/config/plugins/agy-paste-card/`
3. **备份已有目录（如有）**：若目标目录已存在且有文件，先完整备份到同级或 `backups\` 目录，严禁无备份覆盖用户自定义修改
4. **下载并落盘**：从本仓库最新 Release 下载 `AGY长文本折叠-v2.2.1.zip`（或拉取仓库文件），解压到上述目标目录，确保目录根下直接包含 `plugin.json`、`mcp_config.json`、`custom.js`、`custom.css`、`assets/`、`server/`；若存在 `SHA256.json`，逐项核对文件哈希
5. **避免重复挂载**：
   - 本插件自带 `theme-patch` 检测与互让机制，若用户已通过 `theme-patch/user/` 挂载同一插件，请勿重复写入两份
   - 可与 `agy-compact-button`、`agy-search-jump`、`agy-selection-translate` 共存，无需卸载它们
6. **安全边界**：**严禁**强杀或重启正在运行的 Antigravity 宿主进程，**严禁**修改 `app.asar`；文件落盘并校验完成后，提示用户在 Antigravity 的插件管理中启用 `agy-paste-card`（或方便时自行重启 Antigravity）即可生效

---

## 手动安装方式

### 方式一：独立 Antigravity 插件安装（推荐，零依赖汉化补丁）

1. 确保本机已安装 `Node.js 22+`，且 Antigravity 启动已开启调试端口（如 `--remote-debugging-port=9222` 或已生成 `DevToolsActivePort`）
2. 下载本仓库根目录或 Release 中的 `AGY长文本折叠-v2.2.1.zip`，完整解压至：
   - `%USERPROFILE%\.gemini\config\plugins\agy-paste-card\`
3. 在 Antigravity 插件管理中启用 `agy-paste-card`（或重启 Antigravity），MCP 守护进程会自动每 2 秒检查并注入脚本与样式

### 方式二：已有 `theme-patch` 用户挂载

若本机已安装 [chuanban-antigravity-theme-patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)，也可将根目录的 `custom.js` 与 `custom.css` 合并追加至 `theme-patch/user/` 目录，按 `Ctrl+R` 热重载生效

---

## 同系列插件（可独立安装，也可四件套共存）

- 一键压缩：[WYGHS6/agy-compact-button](https://github.com/WYGHS6/agy-compact-button)
- 长文本折叠（本仓库）：[WYGHS6/agy-paste-card](https://github.com/WYGHS6/agy-paste-card)
- 搜索定位：[WYGHS6/agy-search-jump](https://github.com/WYGHS6/agy-search-jump)
- 划词翻译：[WYGHS6/agy-selection-translate](https://github.com/WYGHS6/agy-selection-translate)

## 说明

- **适用版本**：Antigravity `2.36 ~ 2.43+`（已在 `2.43.1` 真实 Lexical 编辑器隔离实测 15/15 全通过，并兼容 `theme-patch v6.5.2`）
- **阈值配置**：默认在 `custom.js` 顶部通过 `PASTE_CHAR_THRESHOLD = 500` 与 `PASTE_LINE_THRESHOLD = 10` 控制，按需可自行调整
- 本插件仅作前端 UI 拦截与折叠展示，不修改 Antigravity 核心二进制文件

## License

MIT
