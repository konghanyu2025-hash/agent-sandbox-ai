import { describe, expect, it } from "vitest";
import { createDemoWorld } from "../data/demoWorld";
import { buildAgentPrompt, buildChatCompletionsRequest } from "./llmClient";

describe("llm client", () => {
  it("builds an OpenAI-compatible chat completions request", () => {
    const request = buildChatCompletionsRequest(
      {
        baseUrl: "https://relay.example.com/v1/",
        apiKey: "test-key",
        model: "relay-model",
        providerLabel: "Relay"
      },
      [{ role: "user", content: "hello" }]
    );

    const headers = request.init.headers as Record<string, string>;
    const body = JSON.parse(request.init.body as string) as { model: string };

    expect(request.url).toBe("https://relay.example.com/v1/chat/completions");
    expect(headers.Authorization).toBe("Bearer test-key");
    expect(body.model).toBe("relay-model");
  });

  it("includes world, agent, goals, and memories in the action prompt", () => {
    const world = createDemoWorld();
    const messages = buildAgentPrompt(world, world.agents[0]);

    expect(messages[1].content).toContain(world.name);
    expect(messages[1].content).toContain(world.agents[0].name);
    expect(messages[1].content).toContain(world.agents[0].goals[0]);
    expect(messages[1].content).toContain(world.agents[0].memories[0].content);
  });
});

