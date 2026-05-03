import type {
  Agent,
  Location,
  MapTile,
  Memory,
  Relationship,
  Task,
  World
} from "../types/simulation";

const locationSeeds: Location[] = [
  {
    id: "town-hall",
    name: "Town Hall",
    type: "civic",
    position: { x: 5, y: 4 },
    description: "The civic center where notices, votes, and public debates happen."
  },
  {
    id: "market",
    name: "Market",
    type: "commerce",
    position: { x: 3, y: 4 },
    description: "A busy market for trade, rumors, and daily errands."
  },
  {
    id: "workshop",
    name: "Workshop",
    type: "craft",
    position: { x: 8, y: 5 },
    description: "A compact workshop for building tools, prototypes, and repairs."
  },
  {
    id: "school",
    name: "School",
    type: "education",
    position: { x: 7, y: 2 },
    description: "A classroom and library used for teaching, planning, and research."
  },
  {
    id: "garden",
    name: "Garden",
    type: "social",
    position: { x: 2, y: 7 },
    description: "A calm garden where agents reflect, meet friends, and rest."
  },
  {
    id: "clinic",
    name: "Clinic",
    type: "care",
    position: { x: 10, y: 3 },
    description: "A small clinic for care work, checkups, and emergencies."
  },
  {
    id: "studio",
    name: "Studio",
    type: "culture",
    position: { x: 5, y: 7 },
    description: "A shared studio for art, media, performance, and town stories."
  },
  {
    id: "station",
    name: "Transit Station",
    type: "transport",
    position: { x: 1, y: 2 },
    description: "The town gateway where visitors arrive and travel plans begin."
  }
];

const agentSeeds = [
  {
    id: "mira",
    name: "Mira Chen",
    color: "#1f9d8a",
    personality: "Curious, diplomatic, and practical. Mira tries to connect people before conflicts grow.",
    goals: ["Keep the town informed", "Help newcomers find useful contacts"],
    locationId: "town-hall",
    memories: ["Mira promised to publish a clear town bulletin before noon."]
  },
  {
    id: "jonas",
    name: "Jonas Park",
    color: "#dd6b20",
    personality: "Methodical, reserved, and reliable. Jonas prefers plans with measurable progress.",
    goals: ["Repair the market clock", "Track resource shortages"],
    locationId: "workshop",
    memories: ["Jonas needs a rare gear from the market vendor."]
  },
  {
    id: "sana",
    name: "Sana Rao",
    color: "#4f46e5",
    personality: "Warm, observant, and careful. Sana notices small emotional changes in others.",
    goals: ["Check on isolated residents", "Reduce stress before the evening forum"],
    locationId: "clinic",
    memories: ["Sana saw Theo looking worried after breakfast."]
  },
  {
    id: "theo",
    name: "Theo Alvarez",
    color: "#d94670",
    personality: "Bold, expressive, and impatient. Theo loves big ideas and public experiments.",
    goals: ["Organize a night market show", "Convince the council to fund public art"],
    locationId: "studio",
    memories: ["Theo wants a public stage near the market tonight."]
  },
  {
    id: "nora",
    name: "Nora Wells",
    color: "#2563eb",
    personality: "Analytical, skeptical, and fair. Nora asks direct questions before trusting a claim.",
    goals: ["Prepare a debate on town budgeting", "Interview residents about safety"],
    locationId: "school",
    memories: ["Nora heard that market rents may increase next week."]
  },
  {
    id: "kai",
    name: "Kai Morgan",
    color: "#059669",
    personality: "Energetic, playful, and loyal. Kai moves fast and learns by trying things.",
    goals: ["Map the fastest routes through town", "Introduce visitors to local groups"],
    locationId: "station",
    memories: ["Kai met a visitor asking about the garden path."]
  },
  {
    id: "lena",
    name: "Lena Brooks",
    color: "#ca8a04",
    personality: "Patient, creative, and persuasive. Lena frames problems through stories.",
    goals: ["Write a town chronicle", "Collect memories about the old plaza"],
    locationId: "garden",
    memories: ["Lena found an old photo of the plaza before the station existed."]
  },
  {
    id: "omar",
    name: "Omar Reed",
    color: "#7c3aed",
    personality: "Competitive, strategic, and charming. Omar sees every gathering as a negotiation.",
    goals: ["Build a new vendor alliance", "Win support for a market expansion"],
    locationId: "market",
    memories: ["Omar knows three vendors are unhappy with the new stall layout."]
  },
  {
    id: "ivy",
    name: "Ivy Lin",
    color: "#0f766e",
    personality: "Quiet, precise, and inventive. Ivy likes prototypes more than speeches.",
    goals: ["Design a shared task board", "Test a low-cost town sensor"],
    locationId: "workshop",
    memories: ["Ivy needs field notes from Kai before testing the sensor."]
  },
  {
    id: "rafa",
    name: "Rafa Silva",
    color: "#be123c",
    personality: "Social, witty, and conflict-aware. Rafa uses humor to keep groups talking.",
    goals: ["Host a market conversation circle", "Learn why Nora distrusts Omar's proposal"],
    locationId: "market",
    memories: ["Rafa noticed Nora and Omar avoiding each other yesterday."]
  }
];

function createTiles(width: number, height: number): MapTile[] {
  const tiles: MapTile[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const isMainRoad = y === 4 || x === 5;
      const isWater = x >= 0 && x <= 1 && y >= 6;
      const isPlaza = x >= 4 && x <= 6 && y >= 3 && y <= 5;
      tiles.push({
        x,
        y,
        kind: isWater ? "water" : isPlaza ? "plaza" : isMainRoad ? "road" : "grass"
      });
    }
  }
  return tiles;
}

function memory(agentId: string, content: string, index: number): Memory {
  return {
    id: `mem-${agentId}-${index}`,
    agentId,
    content,
    importance: 7,
    createdAt: 0,
    lastAccessedAt: 0
  };
}

function rel(sourceAgentId: string, targetAgentId: string, label: string, affinity: number, notes: string): Relationship {
  return {
    sourceAgentId,
    targetAgentId,
    label,
    affinity,
    notes
  };
}

function createAgents(): Agent[] {
  const agents = agentSeeds.map<Agent>((seed) => ({
    id: seed.id,
    name: seed.name,
    avatarColor: seed.color,
    personality: seed.personality,
    goals: [...seed.goals],
    memories: seed.memories.map((content, index) => memory(seed.id, content, index)),
    relationships: [],
    locationId: seed.locationId
  }));

  const byId = new Map(agents.map((agent) => [agent.id, agent]));
  const pairs: Array<[string, string, string, number, string]> = [
    ["mira", "nora", "council allies", 52, "They trust each other during public meetings."],
    ["jonas", "ivy", "workshop partners", 68, "They build prototypes together."],
    ["sana", "theo", "concerned friend", 46, "Sana thinks Theo is taking on too much."],
    ["theo", "lena", "creative peers", 61, "They trade ideas for public events."],
    ["omar", "rafa", "market regulars", 57, "They both understand the market rumor network."],
    ["nora", "omar", "policy rivals", 28, "Nora doubts Omar's expansion plan."],
    ["kai", "lena", "story contacts", 49, "Kai shares travel stories with Lena."],
    ["mira", "kai", "town guides", 55, "Mira relies on Kai for visitor updates."]
  ];

  for (const [source, target, label, affinity, notes] of pairs) {
    byId.get(source)?.relationships.push(rel(source, target, label, affinity, notes));
    byId.get(target)?.relationships.push(rel(target, source, label, affinity, notes));
  }

  return agents;
}

function createTasks(agents: Agent[]): Task[] {
  return agents.map((agent, index) => ({
    id: `task-${agent.id}-0`,
    agentId: agent.id,
    title: agent.goals[index % agent.goals.length],
    status: "pending",
    locationId: agent.locationId,
    reason: "Initial daily goal"
  }));
}

export function createDemoWorld(): World {
  const agents = createAgents();
  const tasks = createTasks(agents);

  return {
    id: "demo-town",
    name: "Small Harbor",
    description: "A compact coastal town preparing for an evening public forum and night market.",
    map: {
      width: 12,
      height: 9,
      tiles: createTiles(12, 9)
    },
    locations: locationSeeds.map((location) => ({ ...location, position: { ...location.position } })),
    agents: agents.map((agent) => ({
      ...agent,
      memories: agent.memories.map((item) => ({ ...item })),
      relationships: agent.relationships.map((item) => ({ ...item })),
      currentTaskId: `task-${agent.id}-0`
    })),
    tasks,
    events: [
      {
        id: "event-open-0",
        type: "system",
        timestamp: 0,
        participants: [],
        payload: {
          text: "The town wakes up with a public forum scheduled for tonight."
        }
      }
    ],
    clock: {
      tick: 0,
      day: 1,
      hour: 8,
      minute: 0
    }
  };
}

