# Agent Sandbox AI

[简体中文](./README.zh-CN.md)

Agent Sandbox AI is an open source AI town simulator for creators and players. It lets people create a small AI society with editable agents, memories, relationships, locations, tasks, event logs, and shareable scenario saves.

The first release is intentionally local-first. It focuses on a playable town editor and a transparent simulation loop instead of a large research framework.

![Agent Sandbox AI preview](./docs/screenshot-placeholder.svg)

## Why This Exists

Most chat products cannot maintain a visible world with many agents, long-running state, memory, relationships, locations, task logs, events, saves, and scenario sharing. This project treats those pieces as first-class simulation objects.

Related inspiration:

- [Generative Agents](https://arxiv.org/abs/2304.03442), the classic paper behind Smallville-style agent simulations.
- [AI Town](https://github.com/a16z-infra/ai-town), a deployable AI town starter kit.
- [Concordia](https://github.com/google-deepmind/concordia), a generative social simulation library.
- [Sotopia](https://github.com/sotopia-lab/sotopia), a social intelligence simulation and evaluation environment.

## Current MVP

- Editable 2D AI town with a grid map.
- 10 built-in demo agents with personalities, goals, memories, and relationships.
- Simulation controls for play, pause, single-step, speed, and reset.
- Runtime loop for movement, conversations, task progress, memory writes, and event logging.
- Agent, location, relationship, scenario, and model configuration panels.
- JSON import/export for complete scenario saves.
- OpenAI-compatible model configuration with a recommended relay placeholder.
- Unit tests for memory retrieval, simulation ticks, persistence, and model request building.

## Quick Start

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

Run checks:

```bash
npm test
npm run build
```

## Model Configuration

Copy `.env.example` if you want a documented default for your relay or model gateway. The UI still lets users edit the configuration and export it inside scenario saves.

The app stores model configuration as part of the scenario save:

```json
{
  "baseUrl": "https://your-relay.example.com/v1",
  "apiKey": "",
  "model": "gpt-4o-mini",
  "providerLabel": "Recommended relay"
}
```

The interface is OpenAI-compatible, so the same shape can point at your relay service, OpenAI-compatible gateways, or local model gateways. The deterministic local runtime works without an API key.

## Scenario Save Format

The public interface is a JSON save:

```ts
type ScenarioSave = {
  schemaVersion: 1;
  world: World;
  llmConfig: LlmConfig;
  exportedAt: string;
};
```

Core objects include `Agent`, `World`, `Location`, `Memory`, `Relationship`, `Task`, and `Event`. See `src/types/simulation.ts` and `schemas/scenario-save.schema.json` for the full schema.

## Roadmap

- Scenario template gallery for AI companies, schools, debate rooms, and NPC worlds.
- Optional server-side LLM proxy for hosted deployments.
- Visual event timeline and relationship graph.
- Scenario package registry for community sharing.
- Plugin hooks for custom agent policies and memory strategies.

## License

MIT.
