import { describe, expect, it } from "vitest";
import type { Agent } from "../types/simulation";
import { remember, retrieveMemories } from "./memory";

function testAgent(): Agent {
  return {
    id: "agent-test",
    name: "Test Agent",
    avatarColor: "#147d74",
    personality: "Careful and observant",
    goals: ["Understand market events"],
    locationId: "market",
    memories: [
      {
        id: "mem-low",
        agentId: "agent-test",
        content: "Walked through the garden quietly.",
        importance: 2,
        createdAt: 1,
        lastAccessedAt: 1
      },
      {
        id: "mem-market",
        agentId: "agent-test",
        content: "Heard a market vendor discuss rent pressure.",
        importance: 6,
        createdAt: 2,
        lastAccessedAt: 2
      },
      {
        id: "mem-high",
        agentId: "agent-test",
        content: "Promised to protect the town budget process.",
        importance: 9,
        createdAt: 3,
        lastAccessedAt: 3
      }
    ],
    relationships: []
  };
}

describe("memory", () => {
  it("retrieves memories by relevance, importance, and recency", () => {
    const results = retrieveMemories(testAgent(), "market rent", 10, 2);

    expect(results).toHaveLength(2);
    expect(results[0].id).toBe("mem-market");
    expect(results[0].lastAccessedAt).toBe(10);
  });

  it("adds bounded memories with normalized importance", () => {
    const agent = remember(testAgent(), "A new town event happened.", 99, 12);

    expect(agent.memories[0].content).toBe("A new town event happened.");
    expect(agent.memories[0].importance).toBe(10);
  });
});

