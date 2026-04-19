# 自动化测试脚本标准协议（SANS-JSON v1.0）

## 1. 概述

本协议定义了一种基于 JSON 的声明式测试脚本格式。该格式将业务逻辑与具体的执行引擎（如 Playwright、Selenium 等）解耦，旨在作为 Chrome 录制插件生成脚本的标准输出格式。

---

## 2. 文件结构定义

一个标准的脚本文件包含以下 4 个顶级模块：

| 模块名 | 描述 | 强制性 |
|---|---|---|
| `protocol` | 协议版本标识，当前固定为 `SANS-Framework-v1` | 是 |
| `metadata` | 脚本元数据（名称、描述、ID、创建时间等） | 是 |
| `config` | 全局执行环境配置（`baseUrl`、视窗大小、超时等） | 是 |
| `steps` | 动作指令数组，按执行顺序排列 | 是 |

---

## 3. 详细字段规格

### 3.1 `metadata`（元数据）

用于平台对脚本进行索引和管理。

| 字段名 | 类型 | 描述 |
|---|---|---|
| `case_id` | `string` | 脚本唯一标识符 |
| `name` | `string` | 测试用例名称 |
| `description` | `string` | 业务逻辑描述 |
| `version` | `number` | 脚本修改版本号 |

### 3.2 `config`（环境配置）

定义执行时的上下文环境。

| 字段名 | 类型 | 描述 |
|---|---|---|
| `baseUrl` | `string` | 测试目标的根地址 |
| `viewport` | `object` | 录制时的屏幕分辨率，格式为 `{ "width": number, "height": number }` |
| `default_timeout` | `number` | 默认全局等待超时，单位为毫秒 |

### 3.3 `steps`（指令序列）

每个 `step` 对象定义如下：

| 字段名 | 类型 | 描述 |
|---|---|---|
| `step_id` | `string` | 步骤唯一 ID（建议使用时间戳或稳定序号） |
| `action` | `string` | 动作关键字（详见第 4 节动作库） |
| `selectors` | `array` | 备选选择器数组 |
| `params` | `object` | 动作参数（如输入文本内容、按键名称） |
| `wait_strategy` | `object` | 动作执行后的同步 / 等待逻辑 |
| `options` | `object` | 扩展执行选项，如 `screenshot`、`failure_policy` |
| `assertion` | `object` | 可选。该步骤执行后的验证逻辑 |

#### `selectors` 建议格式

```json
[
  { "type": "css", "value": "#user-input" },
  { "type": "id", "value": "login-btn" }
]
```

#### `options` 建议字段

| 字段名 | 类型 | 描述 |
|---|---|---|
| `screenshot` | `boolean` | 是否在该步骤执行后截图 |
| `failure_policy` | `string` | 失败策略，可选 `stop` 或 `continue` |

---

## 4. 标准动作库（Action Registry）

录制插件应捕获 DOM 事件并映射为以下标准动作。

### 4.1 页面操作

| 动作名 | 描述 |
|---|---|
| `navigate` | 访问指定 URL |
| `refresh` | 刷新页面 |
| `back` | 浏览器后退 |

### 4.2 元素交互

| 动作名 | 描述 | 典型参数 |
|---|---|---|
| `click` | 点击元素 | `button`（`left` / `right`）、`click_count` |
| `input` | 表单填充 | `value`、`clear_first` |
| `select` | 下拉框选择 | `option`、`method`（`value` / `label`） |
| `hover` | 鼠标悬停在元素上 | 无 |
| `key_press` | 模拟键盘按键 | `key`，如 `Enter`、`Tab`、`Escape` |
| `upload` | 文件上传 | `files`（文件名数组） |

### 4.3 数据与逻辑

| 动作名 | 描述 | 典型参数 |
|---|---|---|
| `extract` | 提取页面文本或属性值 | `variableName`、`attr`（如 `innerText`、`value`） |
| `scroll_to` | 滚动至特定元素 | 无 |

---

### 4.4 自定义下拉菜单与弹出菜单约束

`select` 动作只表示原生 HTML `<select>` 元素。对于 Element Plus、Ant Design、MUI、Headless UI 等组件库实现的自定义下拉菜单、菜单按钮、组合框或弹出菜单，不得强行记录为 `select`，必须拆分为基础交互动作。

#### 4.4.1 点击触发型下拉

当控件通过点击展开菜单时，应记录为：

1. `click` 触发按钮或触发元素
2. `wait_strategy.mode = "element_visible"` 等待弹出菜单可见
3. `click` 目标菜单项

触发元素通常具备以下特征之一：

- `aria-haspopup`
- `aria-expanded`
- `aria-controls`
- `role="button"`
- 组件库下拉容器内的 `button`

示例：

```json
{
  "step_id": "s_menu_open",
  "action": "click",
  "selectors": [
    { "type": "css", "value": "button.el-button[aria-haspopup=\"menu\"]" }
  ],
  "params": {
    "button": "left",
    "click_count": 1,
    "role": "button",
    "text": "システム設定"
  },
  "wait_strategy": {
    "mode": "element_visible",
    "timeout": 3000,
    "selectors": [
      { "type": "css", "value": "[role=\"menu\"]:not([hidden])" },
      { "type": "css", "value": ".el-dropdown__popper:not([aria-hidden=\"true\"])" }
    ]
  },
  "options": { "screenshot": false, "failure_policy": "stop" }
}
```

#### 4.4.2 悬停触发型下拉

当控件通过鼠标悬停展开菜单时，应记录为：

1. `hover` 触发按钮或触发元素
2. `wait_strategy.mode = "element_visible"` 等待弹出菜单可见
3. `click` 目标菜单项

示例：

```json
{
  "step_id": "s_menu_hover",
  "action": "hover",
  "selectors": [
    { "type": "css", "value": "button.el-button[aria-haspopup=\"menu\"]" }
  ],
  "params": {
    "source_event": "mouseover",
    "role": "button",
    "text": "システム設定"
  },
  "wait_strategy": {
    "mode": "element_visible",
    "timeout": 3000,
    "selectors": [
      { "type": "css", "value": "[role=\"menu\"]:not([hidden])" },
      { "type": "css", "value": ".el-dropdown__popper:not([aria-hidden=\"true\"])" }
    ]
  },
  "options": { "screenshot": false, "failure_policy": "stop" }
}
```

菜单项选择仍使用 `click`，并建议记录 `role`、`text`、`aria_label` 等辅助参数，以便回放时优先匹配可见菜单项：

```json
{
  "step_id": "s_menu_item",
  "action": "click",
  "selectors": [
    { "type": "css", "value": "[role=\"menuitem\"]" }
  ],
  "params": {
    "button": "left",
    "click_count": 1,
    "role": "menuitem",
    "text": "設定項目"
  },
  "wait_strategy": { "mode": "none" },
  "options": { "screenshot": false, "failure_policy": "stop" }
}
```

#### 4.4.3 选择器与可见性约束

录制器和执行器应遵守以下规则：

- 点击或悬停事件的目标应归一化到最近的真实交互元素，例如 `button`、`[role="button"]`、`[aria-haspopup]`、`[role="menuitem"]`、`[role="option"]`，不得优先记录内部图标或纯文本节点。
- `el-id-*`、`radix-*`、`headlessui-*`、`mui-*`、`:r*` 等运行时生成 ID 不应作为稳定选择器优先项。
- `aria-controls` 可用于回放时从当前触发元素动态定位弹出层，但不应把录制时的动态 ID 当作长期稳定选择器。
- `element_visible` 必须匹配真实可见元素；隐藏元素、`hidden`、`aria-hidden="true"`、`inert`、`display: none`、`visibility: hidden`、`opacity: 0`、`pointer-events: none` 或不在视口内的元素不得视为可见。
- 当同一选择器匹配多个元素时，执行器应优先选择可见元素；对于菜单项，应优先选择同时匹配 `role`、`text`、`aria_label` 等辅助参数的可见元素。

---

## 5. 等待机制（Wait Strategy）

用于定义动作执行后的等待逻辑，以确保脚本稳定性。

### 5.1 `mode` 枚举

| 模式 | 描述 |
|---|---|
| `network_idle` | 等待所有网络请求结束，适合点击后存在异步加载的场景 |
| `element_visible` | 等待特定选择器指向的元素变为可见 |
| `timeout` | 强制等待固定时间，单位为毫秒 |
| `none` | 执行后立即进入下一步 |

### 5.2 建议结构

```json
{
  "mode": "network_idle",
  "timeout": 5000
}
```

对于 `element_visible` 模式，建议补充目标选择器，例如：

```json
{
  "mode": "element_visible",
  "timeout": 5000,
  "selectors": [
    { "type": "css", "value": ".table-loaded" }
  ]
}
```

---

## 6. 断言（Assertion）

`assertion` 为可选字段，用于定义步骤执行后的验证逻辑。

### 6.1 示例结构

```json
{
  "type": "url_match",
  "expected": "/dashboard"
}
```

### 6.2 常见断言类型（建议）

| 类型 | 描述 |
|---|---|
| `url_match` | 校验当前 URL 是否匹配预期 |
| `text_contains` | 校验目标元素文本是否包含指定内容 |
| `element_visible` | 校验目标元素是否可见 |
| `value_equals` | 校验输入框或属性值是否等于预期 |

> 注：断言类型可由执行引擎扩展，但建议保留统一命名规范。

---

## 7. 脚本样例（`sample.json`）

```json
{
  "protocol": "SANS-Framework-v1",
  "metadata": {
    "case_id": "crud_test_001",
    "name": "Master表创建测试",
    "version": 1
  },
  "config": {
    "baseUrl": "https://sys.example.com",
    "viewport": { "width": 1440, "height": 900 },
    "default_timeout": 10000
  },
  "steps": [
    {
      "step_id": "s1",
      "action": "navigate",
      "params": { "url": "/login" }
    },
    {
      "step_id": "s2",
      "action": "input",
      "selectors": [
        { "type": "css", "value": "#user-input" }
      ],
      "params": { "value": "admin", "clear_first": true },
      "options": { "screenshot": false }
    },
    {
      "step_id": "s3",
      "action": "click",
      "selectors": [
        { "type": "id", "value": "login-btn" }
      ],
      "wait_strategy": { "mode": "network_idle", "timeout": 5000 },
      "options": { "screenshot": true },
      "assertion": {
        "type": "url_match",
        "expected": "/dashboard"
      }
    }
  ]
}
```

---

## 8. 设计目标

本协议的设计目标包括：

1. **声明式**：测试脚本只描述“做什么”，而不是绑定某个特定引擎的实现细节。  
2. **可录制**：适合作为浏览器录制插件的标准输出格式。  
3. **可执行**：可由 Playwright、Selenium 等执行器进行解释执行。  
4. **可扩展**：动作库、断言库、等待机制均可在后续版本中扩展。  
5. **可管理**：通过 `metadata` 支持平台级索引、版本管理与用例治理。  

---

## 9. 后续建议（协议层面）

从协议演进角度，后续可以考虑增加以下能力：

- 变量引用与上下文传值（如 `${token}`、`${orderNo}`）
- 条件分支（`if / else`）
- 循环结构（如表格逐行处理）
- 多用户会话切换
- 权限校验专用动作
- 数据准备 / 清理钩子
- 报告元数据扩展（标签、模块、优先级、作者）

---

## 10. 版本标识

- 协议名称：`SANS-JSON`
- 当前版本：`v1.0`
- 当前协议值：`SANS-Framework-v1`

