import type {
  Agent,
  Location,
  Relationship,
  SimulationEvent,
  Task,
  World,
  WorldClock
} from "../types/simulation";
import { remember, retrieveMemories } from "./memory";

const MAX_EVENTS = 300;

function advanceClock(clock: WorldClock): WorldClock {
  const totalMinutes = clock.day * 24 * 60 + clock.hour * 60 + clock.minute + 15;
  const day = Math.floor(totalMinutes / (24 * 60));
  const minutesInDay = totalMinutes % (24 * 60);
  return {
    tick: clock.tick + 1,
    day,
    hour: Math.floor(minutesInDay / 60),
    minute: minutesInDay % 60
  };
}

function eventId(type: string, tick: number, index: number): string {
  return `event-${type}-${tick}-${index}`;
}

function createEvent(
  type: SimulationEvent["type"],
  tick: number,
  index: number,
  participants: string[],
  payload: SimulationEvent["payload"]
): SimulationEvent {
  return {
    id: eventId(type, tick, index),
    type,
    timestamp: tick,
    participants,
    payload
  };
}

function chooseLocation(agent: Agent, locations: Location[], tick: number, agentIndex: number): Location {
  const seed = agent.goals.join(" ").length + agent.personality.length + tick + agentIndex * 3;
  return locations[seed % locations.length];
}

function getAgentName(world: World, agentId: string): string {
  return world.agents.find((agent) => agent.id === agentId)?.name ?? agentId;
}

function upsertTask(tasks: Task[], agent: Agent, location: Location, tick: number): { tasks: Task[]; taskId: string } {
  const existingTask = tasks.find((task) => task.id === agent.currentTaskId);
  if (existingTask && existingTask.status !== "done") {
    return {
      tasks: tasks.map((task) =>
        task.id === existingTask.id
          ? {
              ...task,
              status: "in_progress",
              locationId: location.id,
              reason: `Current focus at ${location.name}`
            }
          : task
      ),
      taskId: existingTask.id
    };
  }

  const goal = agent.goals[tick % Math.max(1, agent.goals.length)] ?? "Explore the town";
  const task: Task = {
    id: `task-${agent.id}-${tick}`,
    agentId: agent.id,
    title: goal,
    status: "in_progress",
    locationId: location.id,
    reason: `Selected from ${agent.name}'s goals`
  };

  return {
    tasks: [task, ...tasks].slice(0, 80),
    taskId: task.id
  };
}

function improveRelationship(agent: Agent, targetId: string): Agent {
  const existing = agent.relationships.find((relationship) => relationship.targetAgentId === targetId);
  const relationships = existing
    ? agent.relationships.map((relationship) =>
        relationship.targetAgentId === targetId
          ? {
              ...relationship,
              affinity: Math.min(100, relationship.affinity + 2),
              notes: relationship.notes || "They have started talking more often."
            }
          : relationship
      )
    : [
        ...agent.relationships,
        {
          sourceAgentId: agent.id,
          targetAgentId: targetId,
          label: "new contact",
          affinity: 35,
          notes: "They met during the simulation."
        } satisfies Relationship
      ];

  return {
    ...agent,
    relationships
  };
}

function conversationLine(agent: Agent, partner: Agent, location: Location, tick: number): string {
  const memory = retrieveMemories(agent, `${partner.name} ${location.name}`, tick, 1)[0];
  const goal = agent.goals[tick % Math.max(1, agent.goals.length)] ?? "understand the town";
  if (memory) {
    return `${agent.name} mentions ${memory.content.toLowerCase()} while discussing ${goal.toLowerCase()}.`;
  }
  return `${agent.name} asks ${partner.name} about ${goal.toLowerCase()} at ${location.name}.`;
}

export function tickWorld(world: World): World {
  const nextClock = advanceClock(world.clock);
  let agents = world.agents.map((agent) => ({
    ...agent,
    memories: agent.memories.map((memory) => ({ ...memory })),
    relationships: agent.relationships.map((relationship) => ({ ...relationship }))
  }));
  let tasks = world.tasks.map((task) => ({ ...task }));
  const events: SimulationEvent[] = [];

  for (let index = 0; index < agents.length; index += 1) {
    const agent = agents[index];
    const currentLocation = world.locations.find((location) => location.id === agent.locationId) ?? world.locations[0];
    const nearbyAgent = agents.find((candidate) => candidate.id !== agent.id && candidate.locationId === agent.locationId);
    const shouldTalk = Boolean(nearbyAgent) && (nextClock.tick + index) % 3 === 0;

    if (shouldTalk && nearbyAgent) {
      const line = conversationLine(agent, nearbyAgent, currentLocation, nextClock.tick);
      const response = conversationLine(nearbyAgent, agent, currentLocation, nextClock.tick + 1);
      events.push(
        createEvent("conversation", nextClock.tick, events.length, [agent.id, nearbyAgent.id], {
          location: currentLocation.name,
          text: `${line} ${response}`
        })
      );

      agents = agents.map((candidate) => {
        if (candidate.id === agent.id) {
          return remember(
            improveRelationship(candidate, nearbyAgent.id),
            `Talked with ${nearbyAgent.name} at ${currentLocation.name}.`,
            6,
            nextClock.tick
          );
        }
        if (candidate.id === nearbyAgent.id) {
          return remember(
            improveRelationship(candidate, agent.id),
            `Talked with ${agent.name} at ${currentLocation.name}.`,
            6,
            nextClock.tick
          );
        }
        return candidate;
      });
      continue;
    }

    const activeTask = tasks.find((task) => task.id === agent.currentTaskId && task.status !== "done");
    if (activeTask && activeTask.locationId === agent.locationId) {
      const taskTitle = activeTask.title;
      tasks = tasks.map((task) => (task.id === activeTask.id ? { ...task, status: "done" } : task));
      agents = agents.map((candidate) =>
        candidate.id === agent.id
          ? remember(
              {
                ...candidate,
                currentTaskId: activeTask.id
              },
              `Worked on "${taskTitle}" at ${currentLocation.name}.`,
              5,
              nextClock.tick
            )
          : candidate
      );
      events.push(
        createEvent("task", nextClock.tick, events.length, [agent.id], {
          agent: agent.name,
          task: taskTitle,
          location: currentLocation.name
        })
      );
      continue;
    }

    const targetLocation = chooseLocation(agent, world.locations, nextClock.tick, index);
    const { tasks: nextTasks, taskId } = upsertTask(tasks, agent, targetLocation, nextClock.tick);
    tasks = nextTasks;

    if (targetLocation.id !== agent.locationId) {
      agents = agents.map((candidate) =>
        candidate.id === agent.id
          ? remember(
              {
                ...candidate,
                locationId: targetLocation.id,
                currentTaskId: taskId
              },
              `Moved from ${currentLocation.name} to ${targetLocation.name}.`,
              4,
              nextClock.tick
            )
          : candidate
      );
      events.push(
        createEvent("move", nextClock.tick, events.length, [agent.id], {
          agent: agent.name,
          from: currentLocation.name,
          to: targetLocation.name
        })
      );
    } else {
      const taskTitle = tasks.find((task) => task.id === taskId)?.title ?? agent.goals[0] ?? "Explore the town";
      tasks = tasks.map((task) => (task.id === taskId ? { ...task, status: "done" } : task));
      agents = agents.map((candidate) =>
        candidate.id === agent.id
          ? remember(
              {
                ...candidate,
                currentTaskId: taskId
              },
              `Worked on "${taskTitle}" at ${currentLocation.name}.`,
              5,
              nextClock.tick
            )
          : candidate
      );
      events.push(
        createEvent("task", nextClock.tick, events.length, [agent.id], {
          agent: agent.name,
          task: taskTitle,
          location: currentLocation.name
        })
      );
    }
  }

  if (events.length === 0) {
    events.push(
      createEvent("system", nextClock.tick, 0, [], {
        text: "The town continues quietly."
      })
    );
  }

  const trimmedEvents = [...world.events, ...events].slice(-MAX_EVENTS);

  return {
    ...world,
    clock: nextClock,
    agents,
    tasks,
    events: trimmedEvents
  };
}

export function formatEvent(event: SimulationEvent, world: World, locale: "en" | "zh-CN" = "en"): string {
  if (event.type === "move") {
    if (locale === "zh-CN") {
      return `${event.payload.agent} 从 ${event.payload.from} 移动到 ${event.payload.to}。`;
    }
    return `${event.payload.agent} moved from ${event.payload.from} to ${event.payload.to}.`;
  }
  if (event.type === "conversation") {
    const names = event.participants.map((agentId) => getAgentName(world, agentId)).join(" and ");
    if (locale === "zh-CN") {
      const zhNames = event.participants.map((agentId) => getAgentName(world, agentId)).join(" 和 ");
      return `${zhNames}：${event.payload.text}`;
    }
    return `${names}: ${event.payload.text}`;
  }
  if (event.type === "task") {
    if (locale === "zh-CN") {
      return `${event.payload.agent} 在 ${event.payload.location} 推进了 ${event.payload.task}。`;
    }
    return `${event.payload.agent} worked on ${event.payload.task} at ${event.payload.location}.`;
  }
  if (typeof event.payload.text === "string") {
    return event.payload.text;
  }
  return `${event.type} event`;
}
