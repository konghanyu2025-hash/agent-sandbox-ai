import type { LlmConfig, ScenarioSave, World } from "../types/simulation";
import { DEFAULT_LLM_CONFIG } from "./llmClient";

export const SCHEMA_VERSION = 1;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertWorld(value: unknown): asserts value is World {
  if (!isRecord(value)) {
    throw new Error("Scenario world must be an object");
  }
  if (typeof value.id !== "string" || typeof value.name !== "string") {
    throw new Error("Scenario world must include id and name");
  }
  if (!isRecord(value.map) || !Array.isArray(value.locations) || !Array.isArray(value.agents)) {
    throw new Error("Scenario world is missing map, locations, or agents");
  }
  if (!Array.isArray(value.tasks) || !Array.isArray(value.events) || !isRecord(value.clock)) {
    throw new Error("Scenario world is missing tasks, events, or clock");
  }
}

function normalizeLlmConfig(value: unknown): LlmConfig {
  if (!isRecord(value)) {
    return { ...DEFAULT_LLM_CONFIG };
  }

  return {
    baseUrl: typeof value.baseUrl === "string" ? value.baseUrl : DEFAULT_LLM_CONFIG.baseUrl,
    apiKey: typeof value.apiKey === "string" ? value.apiKey : "",
    model: typeof value.model === "string" ? value.model : DEFAULT_LLM_CONFIG.model,
    providerLabel:
      typeof value.providerLabel === "string" ? value.providerLabel : DEFAULT_LLM_CONFIG.providerLabel
  };
}

export function createScenarioSave(world: World, llmConfig: LlmConfig = DEFAULT_LLM_CONFIG): ScenarioSave {
  return {
    schemaVersion: SCHEMA_VERSION,
    world,
    llmConfig,
    exportedAt: new Date().toISOString()
  };
}

export function serializeScenario(save: ScenarioSave): string {
  return JSON.stringify(
    {
      ...save,
      exportedAt: new Date().toISOString()
    },
    null,
    2
  );
}

export function parseScenarioSave(raw: string): ScenarioSave {
  const parsed = JSON.parse(raw) as unknown;

  if (!isRecord(parsed)) {
    throw new Error("Scenario save must be a JSON object");
  }

  const maybeWorld = parsed.world ?? parsed;
  assertWorld(maybeWorld);

  return {
    schemaVersion: 1,
    world: maybeWorld,
    llmConfig: normalizeLlmConfig(parsed.llmConfig),
    exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : new Date().toISOString()
  };
}

