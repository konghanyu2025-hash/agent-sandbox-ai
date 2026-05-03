import type { Agent, Memory } from "../types/simulation";

const MEMORY_LIMIT = 24;

function tokenize(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .map((token) => token.trim())
      .filter(Boolean)
  );
}

export function scoreMemory(memory: Memory, query: string, currentTick: number): number {
  const queryTokens = tokenize(query);
  const memoryTokens = tokenize(memory.content);
  let overlap = 0;

  for (const token of queryTokens) {
    if (memoryTokens.has(token)) {
      overlap += 1;
    }
  }

  const recency = Math.max(0, 20 - Math.abs(currentTick - memory.lastAccessedAt));
  return memory.importance * 2 + overlap * 5 + recency * 0.25;
}

export function retrieveMemories(agent: Agent, query: string, currentTick: number, limit = 5): Memory[] {
  return [...agent.memories]
    .sort((a, b) => scoreMemory(b, query, currentTick) - scoreMemory(a, query, currentTick))
    .slice(0, limit)
    .map((memory) => ({ ...memory, lastAccessedAt: currentTick }));
}

export function remember(agent: Agent, content: string, importance: number, currentTick: number): Agent {
  const cleanContent = content.trim();
  if (!cleanContent) {
    return agent;
  }

  const nextMemory: Memory = {
    id: `mem-${agent.id}-${currentTick}-${agent.memories.length}`,
    agentId: agent.id,
    content: cleanContent,
    importance: Math.max(1, Math.min(10, importance)),
    createdAt: currentTick,
    lastAccessedAt: currentTick
  };

  const memories = [nextMemory, ...agent.memories]
    .sort((a, b) => b.importance - a.importance || b.createdAt - a.createdAt)
    .slice(0, MEMORY_LIMIT);

  return {
    ...agent,
    memories
  };
}

