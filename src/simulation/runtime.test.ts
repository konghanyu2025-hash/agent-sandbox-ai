import { describe, expect, it } from "vitest";
import { createDemoWorld } from "../data/demoWorld";
import { formatEvent, tickWorld } from "./runtime";

describe("runtime", () => {
  it("keeps core world state intact across many ticks", () => {
    let world = createDemoWorld();
    const agentCount = world.agents.length;
    const locationIds = new Set(world.locations.map((location) => location.id));

    for (let index = 0; index < 30; index += 1) {
      world = tickWorld(world);
    }

    expect(world.clock.tick).toBe(30);
    expect(world.agents).toHaveLength(agentCount);
    expect(world.agents.every((agent) => locationIds.has(agent.locationId))).toBe(true);
    expect(world.agents.every((agent) => agent.memories.length > 0)).toBe(true);
  });

  it("records movement, conversation, and task events", () => {
    let world = createDemoWorld();

    for (let index = 0; index < 18; index += 1) {
      world = tickWorld(world);
    }

    const eventTypes = new Set(world.events.map((event) => event.type));

    expect(eventTypes.has("move")).toBe(true);
    expect(eventTypes.has("conversation")).toBe(true);
    expect(eventTypes.has("task")).toBe(true);
  });

  it("formats event text in Simplified Chinese", () => {
    let world = createDemoWorld();
    for (let index = 0; index < 6; index += 1) {
      world = tickWorld(world);
    }
    const moveEvent = world.events.find((event) => event.type === "move");

    expect(moveEvent).toBeDefined();
    expect(formatEvent(moveEvent!, world, "zh-CN")).toContain("移动到");
  });
});
