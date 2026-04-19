自动化测试脚本标准协议 (SANS-JSON v1.0)
1. 概述
本协议定义了一种基于 JSON 的声明式测试脚本格式。该格式将业务逻辑与具体的执行引擎（Playwright/Selenium 等）解耦，旨在作为 Chrome 录制插件生成脚本的标准输出格式。
2. 文件结构定义
一个标准的脚本文件包含三个顶级模块：
模块名
描述
强制性
protocol
协议版本标识，当前固定为 SANS-Framework-v1
是
metadata
脚本元数据（名称、描述、ID、创建时间等）
是
config
全局执行环境配置（BaseUrl, 视窗大小, 超时等）
是
steps
动作指令数组，按执行顺序排列
是

3. 详细字段规格
3.1 Metadata (元数据)
用于平台对脚本进行索引和管理。
case_id: 脚本唯一标识符。
name: 测试用例名称。
description: 业务逻辑描述。
version: 脚本修改的版本号。
3.2 Config (环境配置)
定义执行时的上下文环境。
baseUrl: 测试目标的根地址。
viewport: { "width": number, "height": number }，录制时的屏幕分辨率。
default_timeout: 默认全局等待超时（单位：毫秒）。
3.3 Steps (指令序列)
每个 Step 对象定义如下：
字段
类型
描述
step_id
String
步骤唯一 ID（建议使用时间戳）
action
String
动作关键字（详见第 4 节动作库）
selectors
Array
备选选择器数组：`[ { "type": "css
params
Object
动作参数（如输入文本内容、按键名称）
wait_strategy
Object
动作执行后的同步/等待逻辑
options
Object
screenshot (boolean: 是否截屏), failure_policy ("stop" 或 "continue")
assertion
Object
可选，该步骤执行后的验证逻辑

4. 标准动作库 (Action Registry)
录制插件应捕获 DOM 事件并映射为以下动作：
4.1 页面操作
Maps: 访问指定的 URL。
refresh: 刷新页面。
back: 浏览器后退。
4.2 元素交互
click: 点击元素。支持参数 button ("left"|"right") 和 click_count。
input: 表单填充。参数 value (字符串) 和 clear_first (布尔值)。
select: 下拉框选择。参数 option (值) 和 method ("value"|"label")。
hover: 鼠标悬停在元素上。
key_press: 模拟键盘按键（如 "Enter", "Tab", "Escape"）。
upload: 文件上传。参数 files (文件名数组)。
4.3 数据与逻辑
extract: 拾取页面文本或属性。参数 variableName (存储变量名) 和 attr (如 "innerText" 或 "value")。
scroll_to: 滚动至特定元素。
5. 等待机制 (Wait Strategy)
定义动作执行后的等待逻辑，以确保脚本稳定性：
mode:
network_idle: 等待所有网络请求结束（适合点击后有异步加载的场景）。
element_visible: 等待特定选择器指向的元素变为可见。
timeout: 强制等待固定时间（单位：毫秒）。
none: 执行后立即进入下一步。
6. 脚本样例 (Sample.json)

JSON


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
      "selectors": [{ "type": "css", "value": "#user-input" }],
      "params": { "value": "admin", "clear_first": true },
      "options": { "screenshot": false }
    },
    {
      "step_id": "s3",
      "action": "click",
      "selectors": [{ "type": "id", "value": "login-btn" }],
      "wait_strategy": { "mode": "network_idle", "timeout": 5000 },
      "options": { "screenshot": true },
      "assertion": {
        "type": "url_match",
        "expected": "/dashboard"
      }
    }
  ]
}
