# Contributing

Agent Sandbox AI is early-stage. Contributions should make the simulator easier to run, easier to understand, or more expressive for creators.

## Local Setup

```bash
npm install
npm run dev
```

Before opening a pull request:

```bash
npm test
npm run build
```

## Good First Issues

- Add a new demo scenario.
- Improve the map editor.
- Add a new event type.
- Improve import/export validation.
- Add tests for an uncovered runtime behavior.
- Improve documentation for model relay setup.

## Design Principles

- Keep the first screen usable as a simulator, not a marketing page.
- Keep scenario data portable JSON.
- Prefer visible, inspectable simulation state over hidden magic.
- Make deterministic local mode work without an LLM key.
- Keep the LLM interface OpenAI-compatible.

