export type TileKind = "grass" | "road" | "water" | "plaza" | "building";

export type EventType =
  | "move"
  | "conversation"
  | "task"
  | "memory"
  | "system";

export type TaskStatus = "pending" | "in_progress" | "done";

export type Position = {
  x: number;
  y: number;
};

export type MapTile = Position & {
  kind: TileKind;
};

export type WorldMap = {
  width: number;
  height: number;
  tiles: MapTile[];
};

export type Location = {
  id: string;
  name: string;
  type: string;
  position: Position;
  description: string;
};

export type Memory = {
  id: string;
  agentId: string;
  content: string;
  importance: number;
  createdAt: number;
  lastAccessedAt: number;
};

export type Relationship = {
  sourceAgentId: string;
  targetAgentId: string;
  label: string;
  affinity: number;
  notes: string;
};

export type Task = {
  id: string;
  agentId: string;
  title: string;
  status: TaskStatus;
  locationId: string;
  reason: string;
};

export type Agent = {
  id: string;
  name: string;
  avatarColor: string;
  personality: string;
  goals: string[];
  memories: Memory[];
  relationships: Relationship[];
  locationId: string;
  currentTaskId?: string;
};

export type SimulationEvent = {
  id: string;
  type: EventType;
  timestamp: number;
  participants: string[];
  payload: Record<string, string | number | boolean | null>;
};

export type WorldClock = {
  tick: number;
  day: number;
  hour: number;
  minute: number;
};

export type World = {
  id: string;
  name: string;
  description: string;
  map: WorldMap;
  locations: Location[];
  agents: Agent[];
  tasks: Task[];
  events: SimulationEvent[];
  clock: WorldClock;
};

export type LlmConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  providerLabel: string;
};

export type ScenarioSave = {
  schemaVersion: 1;
  world: World;
  llmConfig: LlmConfig;
  exportedAt: string;
};

