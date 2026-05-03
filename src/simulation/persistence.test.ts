import { describe, expect, it } from "vitest";
import { createDemoWorld } from "../data/demoWorld";
import { DEFAULT_LLM_CONFIG } from "./llmClient";
import { createScenarioSave, parseScenarioSave, serializeScenario } from "./persistence";

describe("persistence", () => {
  it("round-trips a complete scenario save", () => {
    const save = createScenarioSave(createDemoWorld(), DEFAULT_LLM_CONFIG);
    const parsed = parseScenarioSave(serializeScenario(save));

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.world.id).toBe(save.world.id);
    expect(parsed.world.agents).toHaveLength(10);
    expect(parsed.llmConfig.baseUrl).toBe(DEFAULT_LLM_CONFIG.baseUrl);
  });

  it("accepts raw world JSON for creator-friendly imports", () => {
    const world = createDemoWorld();
    const parsed = parseScenarioSave(JSON.stringify(world));

    expect(parsed.world.name).toBe(world.name);
    expect(parsed.llmConfig.model).toBe(DEFAULT_LLM_CONFIG.model);
  });
});

