import type { Agent, LlmConfig, World } from "../types/simulation";

const env = import.meta.env;

export const DEFAULT_LLM_CONFIG: LlmConfig = {
  baseUrl: env.VITE_DEFAULT_LLM_BASE_URL ?? "https://your-relay.example.com/v1",
  apiKey: "",
  model: env.VITE_DEFAULT_LLM_MODEL ?? "gpt-4o-mini",
  providerLabel: env.VITE_DEFAULT_LLM_PROVIDER_LABEL ?? "Recommended relay"
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ChatCompletionsRequest = {
  url: string;
  init: RequestInit;
};

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function buildChatCompletionsRequest(config: LlmConfig, messages: ChatMessage[]): ChatCompletionsRequest {
  const body = {
    model: config.model,
    messages,
    temperature: 0.7,
    max_tokens: 180
  };

  return {
    url: `${normalizeBaseUrl(config.baseUrl)}/chat/completions`,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify(body)
    }
  };
}

export function buildAgentPrompt(world: World, agent: Agent): ChatMessage[] {
  const location = world.locations.find((item) => item.id === agent.locationId);
  const memories = agent.memories
    .slice(0, 5)
    .map((memory) => `- ${memory.content}`)
    .join("\n");
  const goals = agent.goals.map((goal) => `- ${goal}`).join("\n");

  return [
    {
      role: "system",
      content:
        "You are selecting the next concise action for a simulated town agent. Return one sentence only."
    },
    {
      role: "user",
      content: [
        `World: ${world.name}`,
        `Town context: ${world.description}`,
        `Agent: ${agent.name}`,
        `Personality: ${agent.personality}`,
        `Current location: ${location?.name ?? agent.locationId}`,
        `Goals:\n${goals}`,
        `Relevant memories:\n${memories || "- No memories yet"}`,
        "Write the next believable action."
      ].join("\n\n")
    }
  ];
}

export async function requestAgentAction(config: LlmConfig, world: World, agent: Agent): Promise<string> {
  if (!config.apiKey.trim()) {
    throw new Error("Missing API key");
  }

  const request = buildChatCompletionsRequest(config, buildAgentPrompt(world, agent));
  const response = await fetch(request.url, request.init);
  if (!response.ok) {
    throw new Error(`Model request failed with ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("Model response did not contain an action");
  }

  return content;
}
