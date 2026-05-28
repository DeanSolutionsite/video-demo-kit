# Video Demo Kit

> Agent-native product demo video generator. 从大纲到带配音讲解的 MP4 演示视频，全程本地运行，零 API 费用。

## 是什么

一套为 AI Agent 设计的标准化管线：

```
大纲 JSON → 风格匹配(36主题) → HTML 画面 → Edge TTS 配音 → FFmpeg 合成 → MP4
```

- **Agent-native**：标准化 JSON 输入，Agent 可以独立完成从大纲到成品视频的全流程
- **Zero API cost**：Edge TTS 免费 + 本地 FFmpeg，不依赖任何付费 API
- **Style library**：36 个即用主题，覆盖暗色科技/浅色商务/复古/个性全方向

## 快速开始

### 1. 环境依赖

| 依赖 | 用途 | 安装 |
|------|------|------|
| **Node.js** ≥ 18 | 渲染管线 | https://nodejs.org |
| **Edge 或 Chrome** | 浏览器截图引擎 | Windows/macOS 自带或下载 |
| **FFmpeg** | 视频编码合成 | `winget install Gyan.FFmpeg` (Win) / `brew install ffmpeg` (Mac) / `apt install ffmpeg` (Linux) |
| **Python** ≥ 3.10 | TTS 语音合成 | https://python.org |
| **edge-tts** | Edge TTS Python 包 | `pip install edge-tts` |

### 2. 安装

```bash
npm install puppeteer-core
pip install edge-tts
```

管线会自动检测 Edge/Chrome、FFmpeg、Python 的安装路径，无需手动配置。

### 3. 运行

```bash
# 无配音版
node render.js video.html output 30 30

# 配音版（默认女声·晓晓）
node render-tts.js video.html output

# 配音版（男声）
node render-tts.js video.html output --voice zh-CN-YunxiNeural
```

### 4. 验证大纲格式

```bash
node validate-outline.js my-outline.json
```

## 文件结构

```
├── env.js                 # 环境自动检测（Edge/FFmpeg/Python）
├── render.js              # 无配音渲染管线
├── render-tts.js          # 配音版渲染管线
├── tts.py                 # Edge TTS 语音合成
├── validate-outline.js    # 大纲 JSON 验证器
├── video-styles/
│   ├── preview.html       # 36 主题画廊预览
│   ├── outline-template.json   # 大纲模板（含示例）
│   ├── outline-schema.json     # 大纲 JSON Schema
│   ├── theme-index.json        # 主题元数据索引
│   ├── themes/            # 36 个 CSS 主题文件
│   └── README.md          # 风格库说明
└── example/
    └── template.html    # 通用视频模板
```

## 大纲格式

```json
{
  "title": "产品名称",
  "segments": [
    {"type":"cover",    "narration":"封面配音", "duration":4},
    {"type":"pain",     "narration":"痛点配音", "duration":6, "title":"...", "stats":[...]},
    {"type":"overview", "narration":"概述配音", "duration":7, "title":"...", "cards":[...]},
    {"type":"detail",   "narration":"详解配音", "duration":7, "title":"...", "tags":[...]},
    {"type":"business", "narration":"模式配音", "duration":7, "title":"...", "steps":[...]},
    {"type":"closing",  "narration":"结尾配音", "duration":5, "title":"..."}
  ]
}
```

6 种段落类型：`cover | pain | overview | detail | business | closing`

完整字段定义见 `video-styles/outline-schema.json`，示例数据见 `video-styles/outline-template.json`。

## 配音声线

| 声线 | 代码 | 风格 |
|------|------|------|
| 🎤 晓晓（女） | `zh-CN-XiaoxiaoNeural` | 活泼自然，**默认** |
| 🎤 云希（男） | `zh-CN-YunxiNeural` | 稳重专业 |
| 🎤 云健（男） | `zh-CN-YunjianNeural` | 旁白叙述 |

语速会根据每段时长自动调整（±30%），中文约 4 字/秒。

## 风格主题

36 个主题来自 html-ppt-skill 项目，分五大类：

| 分类 | 数量 | 代表主题 |
|------|------|---------|
| 暗色·科技/赛博 | 7 | Tokyo Night, Cyberpunk Neon, Nord, Dracula |
| 暗色·经典/复古 | 5 | Terminal Green, Vaporwave, Retro TV |
| 浅色·商务/专业 | 8 | Corporate Clean, Swiss Grid, Pitch Deck VC |
| 浅色·创意/生活 | 8 | 小红书白, 杂志粗体, 日式侘寂 |
| 特殊·个性/实验 | 8 | Neo Brutalism, Blueprint, Aurora, Bauhaus |

浏览器打开 `video-styles/preview.html` 可预览全部 36 个主题。

## 基于的开源项目

### html-ppt-skill

本项目风格主题库（36 个 CSS 主题文件）来自 [html-ppt-skill](https://github.com/fkeai/html-ppt-skill)，作者 lewis (sudolewis@gmail.com)，MIT 协议授权。

原始项目是一个面向 AI Agent 的 HTML PPT 制作工具，包含 36 个主题、31 种版式布局、47 种动画效果。我们提取了其 CSS 主题变量的设计系统，适配到视频演示场景。

```
MIT License — Copyright (c) lewis
```

### Edge TTS

语音合成基于 [edge-tts](https://github.com/rany2/edge-tts)（GPL-3.0），调用微软 Edge 浏览器的免费 TTS 服务。

## 致谢

本项目使用 [OpenHanako](https://github.com/liliMozi/openhanako) 的 Agent + Skill 体系辅助开发完成。从管线设计、风格匹配到 TTS 集成，整个工作流由 OpenHanako 的 AI Agent 驱动实现。感谢 liliMozi 和 OpenHanako 社区提供如此强大的 Agent 基础设施。

## 许可证

MIT

## 作者

OpenHanako 社区贡献者
