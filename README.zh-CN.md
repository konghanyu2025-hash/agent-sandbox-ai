# Agent Sandbox AI

[English](./README.md)

Agent Sandbox AI 是一个面向创作者和玩家的开源 AI 小镇模拟器。它可以创建一个可运行的小型 AI 社会，包含可编辑角色、记忆、关系、地点、任务、事件日志和可分享的 JSON 存档。

首版采用本地优先设计，重点不是做庞大的研究框架，而是提供一个能直接运行、能观察状态、能编辑剧本的多 Agent 沙盒。

![Agent Sandbox AI preview](./docs/screenshot-placeholder.svg)

## 为什么做这个项目

普通聊天产品很难长期维护一个可视化世界：多个角色、长期状态、记忆、关系、位置、任务、事件、存档和分享都需要被当作一等对象来处理。Agent Sandbox AI 把这些对象做成可编辑、可运行、可导出的模拟系统。

参考方向：

- [Generative Agents](https://arxiv.org/abs/2304.03442)：Smallville 风格 Agent 模拟的经典论文。
- [AI Town](https://github.com/a16z-infra/ai-town)：可部署的 AI 小镇模板。
- [Concordia](https://github.com/google-deepmind/concordia)：生成式社会模拟库。
- [Sotopia](https://github.com/sotopia-lab/sotopia)：社会智能模拟与评测环境。

## 当前 MVP

- 可编辑的 2D AI 小镇地图。
- 10 个内置示例角色，包含性格、目标、记忆和关系。
- 运行、暂停、单步、速度调整和重置控制。
- 支持移动、对话、任务推进、记忆写入和事件日志的 runtime。
- 角色、地点、关系、剧本和模型配置面板。
- 完整场景 JSON 导入/导出。
- OpenAI-compatible 模型配置，默认提供推荐中转占位。
- 支持英文和简体中文界面。
- 覆盖记忆检索、模拟 tick、存档和模型请求构造的测试。

## 快速开始

```bash
npm install
npm run dev
```

然后打开 Vite 输出的本地地址。

检查项目：

```bash
npm test
npm run build
```

## 模型配置

如果要配置默认中转服务或模型网关，可以复制 `.env.example`。界面里仍然可以编辑模型配置，并把配置一起导出到场景存档。

场景存档里的模型配置形态如下：

```json
{
  "baseUrl": "https://your-relay.example.com/v1",
  "apiKey": "",
  "model": "gpt-4o-mini",
  "providerLabel": "Recommended relay"
}
```

接口形态兼容 OpenAI，所以可以指向你的中转服务、OpenAI-compatible 网关或本地模型网关。没有 API Key 时，本地确定性 runtime 仍然可以正常运行。

## 场景存档格式

核心公开接口是 JSON 存档：

```ts
type ScenarioSave = {
  schemaVersion: 1;
  world: World;
  llmConfig: LlmConfig;
  exportedAt: string;
};
```

核心对象包括 `Agent`、`World`、`Location`、`Memory`、`Relationship`、`Task` 和 `Event`。完整类型见 `src/types/simulation.ts` 和 `schemas/scenario-save.schema.json`。

## 路线图

- AI 公司、AI 学校、辩论场、NPC 世界等剧本模板。
- 面向托管部署的可选服务端 LLM 代理。
- 可视化事件时间线和关系图。
- 面向社区分享的场景包仓库。
- 自定义 Agent 策略和记忆策略的插件接口。

## 许可证

MIT。

