# SANS-Recorder

SANS-Recorder 是一个 Manifest V3 Chrome Extension，用于录制页面操作、在当前页面 Dry-Run 回放，并导出符合 `SANS-JSON.md` 的标准 JSON 测试脚本。

## 工程分层

### 1. shared：协议与数据层

位置：`src/shared`

- `sans-types.ts`：SANS-JSON v1.0 的 TypeScript 类型定义。
- `sans-schema.ts`：无第三方运行时依赖的 Schema 校验、JSON 导入、JSON 导出。
- `sans-factory.ts`：创建空脚本、追加步骤、替换步骤等数据构造函数。
- `messages.ts`：Side Panel、Background、Content Script 之间的消息协议。

这一层是全工程唯一的数据契约入口。录制、回放、导出都必须先经过这里定义的类型和校验函数。

### 2. content：页面业务层

位置：`src/content`

- `controller.ts`：当前标签页的应用控制器，持有录制状态、脚本状态和回放状态。
- `recorder.ts`：捕获 `click`、`input`、`change`、`select`、`submit`，转换为 SANS Step。
- `playback-engine.ts`：执行 SANS Step，处理 `wait_strategy`，回放时跳过截图。
- `selector-engine.ts`：生成并解析多候选选择器，支持 `id`、`name`、`data-testid`、`css`。
- `network-monitor.ts`：注入页面主世界，监控 `fetch` 和 `XMLHttpRequest`，用于自动追加 `network_idle`。
- `dom-events.ts`：封装原生事件模拟，确保 React/Vue 等框架能响应输入和选择变更。
- `debug-overlay.ts`：回放时黄色边框闪烁，断言模式显示十字光标。

### 3. background：扩展协调层

位置：`src/background`

MV3 Service Worker 不保存业务状态，只负责打开 Side Panel，并把 Side Panel 命令转发给当前活动标签页。

### 4. sidepanel：界面层

位置：`src/sidepanel`

Side Panel 负责：

- 开始/停止录制。
- 进入断言模式。
- 触发当前页面 Dry-Run 回放。
- 实时显示步骤卡片。
- 为单步切换 `options.screenshot`。
- 导入/导出标准 SANS-JSON。

## 核心业务约束

- 所有导出 JSON 都会经过 `validateSansScript()`。
- 密码输入框会自动脱敏为 `{{ENV_PWD}}`。
- Side Panel 提供 `ENV_PWD` 环境参数输入框；该值只用于本地回放替换，不写入导出 JSON。
- Side Panel 提供默认步骤间等待时间；该值只用于本地回放，不写入导出 JSON。
- 每个步骤卡片可单独设置等待时间；单步设置会写入该步骤的 `wait_strategy.timeout` 并参与导出。
- 每个动作会保存多个候选选择器，回放时按顺序容错查找。
- 如果动作附近观察到网络请求，会自动追加：

```json
{
  "mode": "network_idle",
  "timeout": 5000
}
```

- 回放模式不会执行截图，只保留并展示 `options.screenshot` 标记。
- 输入和下拉选择回放时会触发 `input`、`change`、`blur`、`focusout`，用于兼容常见前端框架和表单库。

## 构建

本工程运行时无第三方依赖，构建期依赖 `typescript` 与 `esbuild`。

```bash
npm install
npm run build
```

生成产物位于 `dist/`，在 Chrome 扩展管理页选择“加载已解压的扩展”，加载 `dist` 目录。

当前环境未确认系统级 Node/NPM，因此本次提交未实际执行构建。
