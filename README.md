# AI 架构图生成器

<p align="center">
  <strong>智能生成专业架构图、流程图、时序图等技术图表</strong>
</p>

<p align="center">
  输入文字描述，AI 自动生成 Mermaid 图表代码并提供实现建议
</p>

<p align="center">
  <a href="https://jinlei665.coze.site/" target="_blank">
    <img src="https://img.shields.io/badge/在线体验-点击访问-blue?style=for-the-badge&logo=vercel" alt="在线体验" />
  </a>
</p>

---

## ✨ 功能特性

- **🤖 AI 智能生成** - 输入自然语言描述，自动生成专业的技术图表
- **📊 多种图表类型** - 支持流程图、架构图、AWS 云架构、时序图、类图、状态图、ER 图、思维导图等
- **⚡ 实时渲染** - 流式输出，实时预览图表生成过程
- **🎨 美观交互** - 深色主题、节点悬停效果、拖拽平移、滚轮缩放
- **💡 实现建议** - 自动生成技术栈推荐、实现步骤、最佳实践等建议
- **📥 多格式导出** - 支持 PNG、JPG、HTML、Markdown 格式导出

## 🖼️ 支持的图表类型

| 图表类型 | 说明 | 适用场景 |
|---------|------|---------|
| 流程图 | 业务流程、决策流程 | 业务分析、流程优化 |
| 技术架构图 | 系统架构、微服务架构 | 系统设计、技术方案 |
| AWS 云架构 | AWS 云服务架构 | 云原生应用设计 |
| 时序图 | 交互流程、API 调用 | 接口设计、系统交互 |
| 类图 | UML 类关系 | 面向对象设计 |
| 状态图 | 状态流转 | 订单状态、工作流 |
| ER 图 | 数据库实体关系 | 数据库设计 |
| 思维导图 | 知识结构、脑图 | 知识整理、头脑风暴 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- pnpm 9+

### 安装依赖

```bash
pnpm install
```

### 启动开发服务器

```bash
coze dev
```

访问 http://localhost:5000 查看应用。

### 构建生产版本

```bash
coze build
coze start
```

## 📖 使用指南

### 1. 选择图表类型

在左侧面板选择要生成的图表类型。

### 2. 输入描述

在文本框中输入您的需求描述，例如：

```
设计一个电商微服务架构，包含：
- 用户服务
- 商品服务
- 订单服务
- 支付服务
使用 API 网关统一接入，消息队列异步通信
```

### 3. 生成图表

点击"生成图表"按钮，AI 将自动生成图表代码并实时渲染。

### 4. 查看建议

生成完成后，底部面板会显示：
- 架构概述
- 技术栈推荐
- 实现步骤
- 替代方案
- 最佳实践

### 5. 导出图表

点击右上角"导出"按钮，选择导出格式：
- **PNG/JPG** - 高清图片，适合分享和演示
- **HTML** - 包含图表和源代码，适合文档
- **Markdown** - 纯文本格式，适合博客

## 🎯 示例提示词

### 电商微服务架构
```
设计一个完整的电商微服务架构，包含客户端层、接入层、服务层、数据层和外部服务。
```

### 高可用 AWS 架构
```
设计一个高可用的 Web 应用 AWS 架构，跨两个可用区部署。
```

### 订单支付时序图
```
绘制订单支付流程时序图，包含用户、客户端、订单服务、支付服务等参与者。
```

### 电商系统 ER 图
```
设计电商系统的数据库 ER 图，包含用户、商品、订单等实体。
```

## 🛠️ 技术栈

- **框架**: Next.js 16 (App Router)
- **UI 库**: React 19
- **语言**: TypeScript 5
- **图表引擎**: Mermaid.js 11
- **UI 组件**: shadcn/ui
- **样式**: Tailwind CSS 4
- **图标**: Lucide React
- **AI 集成**: coze-coding-dev-sdk

## 📁 项目结构

```
src/
├── app/
│   ├── page.tsx              # 主页面
│   ├── layout.tsx            # 根布局
│   ├── globals.css           # 全局样式
│   └── api/
│       └── generate/
│           └── route.ts      # AI 生成 API
├── components/
│   ├── ui/                   # shadcn/ui 基础组件
│   ├── mermaid-renderer.tsx  # 图表渲染组件
│   ├── export-button.tsx     # 导出功能组件
│   └── recommendation-panel.tsx # 建议面板组件
└── lib/
    └── utils.ts              # 工具函数
```

## 🔧 开发指南

### 添加新的图表类型

1. 在 `src/app/page.tsx` 的 `DIAGRAM_TYPES` 数组中添加新类型
2. 更新 API 提示词模板

### 自定义主题

修改 `src/app/globals.css` 中的 CSS 变量：

```css
:root {
  --primary: ...;
  --secondary: ...;
  /* ... */
}
```

### 修改 AI 提示词

编辑 `src/app/api/generate/route.ts` 中的系统提示词。

## 📝 开发规范

- **包管理器**: 必须使用 pnpm
- **组件优先**: 优先使用 shadcn/ui 组件
- **类型安全**: 使用 TypeScript
- **代码风格**: 遵循 ESLint 配置

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

---

<p align="center">
  Made with ❤️ using Next.js & Mermaid.js
</p>
