import {
  Brain,
  Clock3,
  Download,
  MapPin,
  Pause,
  Play,
  Plus,
  RefreshCcw,
  Save,
  Settings,
  StepForward,
  Trash2,
  Upload,
  Users
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { createDemoWorld } from "./data/demoWorld";
import { DEFAULT_LLM_CONFIG, requestAgentAction } from "./simulation/llmClient";
import { remember } from "./simulation/memory";
import { createScenarioSave, parseScenarioSave, serializeScenario } from "./simulation/persistence";
import { formatEvent, tickWorld } from "./simulation/runtime";
import type { Agent, Location, Memory, Relationship, ScenarioSave, SimulationEvent, World } from "./types/simulation";

type PanelTab = "agents" | "world" | "model";

const avatarColors = ["#1f9d8a", "#dd6b20", "#4f46e5", "#d94670", "#2563eb", "#059669", "#ca8a04"];

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatClock(world: World): string {
  return `Day ${world.clock.day}, ${world.clock.hour.toString().padStart(2, "0")}:${world.clock.minute
    .toString()
    .padStart(2, "0")}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function memoryLines(agent: Agent): string {
  return [...agent.memories]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((memory) => memory.content)
    .join("\n");
}

function createMemoriesFromText(agentId: string, raw: string, tick: number): Memory[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((content, index) => ({
      id: `mem-${agentId}-edit-${index}`,
      agentId,
      content,
      importance: 5,
      createdAt: tick,
      lastAccessedAt: tick
    }));
}

function getRelationship(agent: Agent, targetId: string): Relationship {
  return (
    agent.relationships.find((relationship) => relationship.targetAgentId === targetId) ?? {
      sourceAgentId: agent.id,
      targetAgentId: targetId,
      label: "contact",
      affinity: 35,
      notes: ""
    }
  );
}

export default function App() {
  const [scenario, setScenario] = useState<ScenarioSave>(() =>
    createScenarioSave(createDemoWorld(), DEFAULT_LLM_CONFIG)
  );
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selectedAgentId, setSelectedAgentId] = useState(scenario.world.agents[0]?.id ?? "");
  const [selectedLocationId, setSelectedLocationId] = useState(scenario.world.locations[0]?.id ?? "");
  const [tab, setTab] = useState<PanelTab>("agents");
  const [openingEvent, setOpeningEvent] = useState("");
  const [modelStatus, setModelStatus] = useState("Local runtime ready");
  const [modelBusy, setModelBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const world = scenario.world;
  const selectedAgent = world.agents.find((agent) => agent.id === selectedAgentId) ?? world.agents[0];
  const selectedLocation =
    world.locations.find((location) => location.id === selectedLocationId) ?? world.locations[0];
  const recentEvents = useMemo(() => [...world.events].reverse().slice(0, 14), [world.events]);

  useEffect(() => {
    if (!running) {
      return;
    }

    const interval = window.setInterval(() => {
      setScenario((current) => ({
        ...current,
        world: tickWorld(current.world)
      }));
    }, Math.max(220, 1200 / speed));

    return () => window.clearInterval(interval);
  }, [running, speed]);

  useEffect(() => {
    if (!world.agents.some((agent) => agent.id === selectedAgentId)) {
      setSelectedAgentId(world.agents[0]?.id ?? "");
    }
    if (!world.locations.some((location) => location.id === selectedLocationId)) {
      setSelectedLocationId(world.locations[0]?.id ?? "");
    }
  }, [selectedAgentId, selectedLocationId, world.agents, world.locations]);

  function updateWorld(updater: (world: World) => World) {
    setScenario((current) => ({
      ...current,
      world: updater(current.world)
    }));
  }

  function updateSelectedAgent(updater: (agent: Agent) => Agent) {
    if (!selectedAgent) {
      return;
    }
    updateWorld((current) => ({
      ...current,
      agents: current.agents.map((agent) => (agent.id === selectedAgent.id ? updater(agent) : agent))
    }));
  }

  function updateSelectedLocation(updater: (location: Location) => Location) {
    if (!selectedLocation) {
      return;
    }
    updateWorld((current) => ({
      ...current,
      locations: current.locations.map((location) =>
        location.id === selectedLocation.id ? updater(location) : location
      )
    }));
  }

  function runSingleTick() {
    setScenario((current) => ({
      ...current,
      world: tickWorld(current.world)
    }));
  }

  function resetDemo() {
    const demo = createScenarioSave(createDemoWorld(), scenario.llmConfig);
    setRunning(false);
    setScenario(demo);
    setSelectedAgentId(demo.world.agents[0]?.id ?? "");
    setSelectedLocationId(demo.world.locations[0]?.id ?? "");
    setModelStatus("Demo reset");
  }

  function addAgent() {
    const location = selectedLocation ?? world.locations[0];
    const id = createId("agent");
    const agent: Agent = {
      id,
      name: "New Resident",
      avatarColor: avatarColors[world.agents.length % avatarColors.length],
      personality: "Observant, adaptive, and still forming a role in town.",
      goals: ["Meet nearby residents", "Find a useful daily routine"],
      memories: [
        {
          id: `mem-${id}-0`,
          agentId: id,
          content: "Arrived in town and started looking for a role.",
          importance: 6,
          createdAt: world.clock.tick,
          lastAccessedAt: world.clock.tick
        }
      ],
      relationships: [],
      locationId: location.id
    };

    updateWorld((current) => {
      const event: SimulationEvent = {
        id: createId("event-agent"),
        type: "system",
        timestamp: current.clock.tick,
        participants: [id],
        payload: {
          text: `${agent.name} joined ${current.name}.`
        }
      };

      return {
        ...current,
        agents: [...current.agents, agent],
        events: [...current.events, event].slice(-300)
      };
    });
    setSelectedAgentId(id);
    setTab("agents");
  }

  function removeSelectedAgent() {
    if (!selectedAgent || world.agents.length <= 1) {
      return;
    }
    const nextAgent = world.agents.find((agent) => agent.id !== selectedAgent.id);
    updateWorld((current) => ({
      ...current,
      agents: current.agents.filter((agent) => agent.id !== selectedAgent.id),
      tasks: current.tasks.filter((task) => task.agentId !== selectedAgent.id),
      events: current.events.filter((event) => !event.participants.includes(selectedAgent.id))
    }));
    setSelectedAgentId(nextAgent?.id ?? "");
  }

  function addLocation() {
    const id = createId("location");
    const location: Location = {
      id,
      name: "New Place",
      type: "custom",
      position: { x: 1, y: 1 },
      description: "A new location waiting for a role in the town."
    };
    updateWorld((current) => ({
      ...current,
      locations: [...current.locations, location]
    }));
    setSelectedLocationId(id);
    setTab("world");
  }

  function removeSelectedLocation() {
    if (!selectedLocation || world.locations.length <= 1) {
      return;
    }
    const fallback = world.locations.find((location) => location.id !== selectedLocation.id) ?? world.locations[0];
    updateWorld((current) => ({
      ...current,
      locations: current.locations.filter((location) => location.id !== selectedLocation.id),
      agents: current.agents.map((agent) =>
        agent.locationId === selectedLocation.id ? { ...agent, locationId: fallback.id } : agent
      ),
      tasks: current.tasks.map((task) =>
        task.locationId === selectedLocation.id ? { ...task, locationId: fallback.id } : task
      )
    }));
    setSelectedLocationId(fallback.id);
  }

  function updateRelationship(targetId: string, patch: Partial<Relationship>) {
    updateSelectedAgent((agent) => {
      const current = getRelationship(agent, targetId);
      const next = { ...current, ...patch };
      const exists = agent.relationships.some((relationship) => relationship.targetAgentId === targetId);
      return {
        ...agent,
        relationships: exists
          ? agent.relationships.map((relationship) =>
              relationship.targetAgentId === targetId ? next : relationship
            )
          : [...agent.relationships, next]
      };
    });
  }

  function addOpeningEvent() {
    const text = openingEvent.trim();
    if (!text) {
      return;
    }

    updateWorld((current) => {
      const event: SimulationEvent = {
        id: createId("event-script"),
        type: "system",
        timestamp: current.clock.tick,
        participants: [],
        payload: {
          text
        }
      };

      return {
        ...current,
        events: [...current.events, event].slice(-300)
      };
    });
    setOpeningEvent("");
  }

  function exportScenario() {
    const blob = new Blob([serializeScenario(scenario)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${world.id || "agent-sandbox"}-save.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importScenario(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const nextScenario = parseScenarioSave(text);
      setRunning(false);
      setScenario(nextScenario);
      setSelectedAgentId(nextScenario.world.agents[0]?.id ?? "");
      setSelectedLocationId(nextScenario.world.locations[0]?.id ?? "");
      setModelStatus(`Imported ${nextScenario.world.name}`);
    } catch (error) {
      setModelStatus(error instanceof Error ? error.message : "Import failed");
    } finally {
      event.target.value = "";
    }
  }

  async function askModelForAction() {
    if (!selectedAgent) {
      return;
    }
    setModelBusy(true);
    setModelStatus("Requesting action");
    try {
      const action = await requestAgentAction(scenario.llmConfig, world, selectedAgent);
      const modelEvent: SimulationEvent = {
        id: createId("event-model"),
        type: "system",
        timestamp: world.clock.tick,
        participants: [selectedAgent.id],
        payload: {
          text: `${selectedAgent.name}: ${action}`
        }
      };
      updateWorld((current) => ({
        ...current,
        agents: current.agents.map((agent) =>
          agent.id === selectedAgent.id ? remember(agent, `Model suggested action: ${action}`, 6, current.clock.tick) : agent
        ),
        events: [...current.events, modelEvent].slice(-300)
      }));
      setModelStatus("Model action added");
    } catch (error) {
      setModelStatus(error instanceof Error ? error.message : "Model request failed");
    } finally {
      setModelBusy(false);
    }
  }

  return (
    <div className="app">
      <input ref={fileInputRef} className="file-input" type="file" accept="application/json,.json" onChange={importScenario} />

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">AS</div>
          <div>
            <h1>Agent Sandbox AI</h1>
            <p>{world.name}</p>
          </div>
        </div>

        <div className="clock-strip" aria-label="simulation clock">
          <Clock3 size={18} />
          <span>{formatClock(world)}</span>
          <span>Tick {world.clock.tick}</span>
        </div>

        <div className="toolbar" aria-label="simulation controls">
          <button className="icon-button primary" onClick={() => setRunning((value) => !value)} title={running ? "Pause" : "Play"}>
            {running ? <Pause size={18} /> : <Play size={18} />}
            <span>{running ? "Pause" : "Play"}</span>
          </button>
          <button className="icon-button" onClick={runSingleTick} title="Step">
            <StepForward size={18} />
            <span>Step</span>
          </button>
          <label className="speed-control">
            <span>Speed</span>
            <input
              type="range"
              min="1"
              max="5"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
            <strong>{speed}x</strong>
          </label>
          <button className="icon-button" onClick={resetDemo} title="Reset demo">
            <RefreshCcw size={18} />
          </button>
          <button className="icon-button" onClick={() => fileInputRef.current?.click()} title="Import JSON">
            <Upload size={18} />
          </button>
          <button className="icon-button" onClick={exportScenario} title="Export JSON">
            <Download size={18} />
          </button>
        </div>
      </header>

      <main className="workspace">
        <section className="map-panel" aria-label="town map">
          <div
            className="town-grid"
            style={{
              gridTemplateColumns: `repeat(${world.map.width}, minmax(38px, 1fr))`
            }}
          >
            {world.map.tiles.map((tile) => {
              const location = world.locations.find(
                (item) => item.position.x === tile.x && item.position.y === tile.y
              );
              const agentsHere = location ? world.agents.filter((agent) => agent.locationId === location.id) : [];
              return (
                <button
                  key={`${tile.x}-${tile.y}`}
                  className={`tile tile-${tile.kind} ${location?.id === selectedLocationId ? "selected-location" : ""}`}
                  onClick={() => location && setSelectedLocationId(location.id)}
                  type="button"
                  title={location?.name ?? tile.kind}
                >
                  {location && (
                    <span className="location-name">
                      <MapPin size={12} />
                      {location.name}
                    </span>
                  )}
                  {agentsHere.length > 0 && (
                    <span className="agent-stack" aria-label={`${agentsHere.length} agents`}>
                      {agentsHere.slice(0, 4).map((agent) => (
                        <span
                          key={agent.id}
                          className={`avatar ${agent.id === selectedAgentId ? "selected-agent" : ""}`}
                          style={{ backgroundColor: agent.avatarColor }}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedAgentId(agent.id);
                            setTab("agents");
                          }}
                        >
                          {initials(agent.name)}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="side-panel">
          <div className="tabs">
            <button className={tab === "agents" ? "active" : ""} onClick={() => setTab("agents")}>
              <Users size={16} />
              Agents
            </button>
            <button className={tab === "world" ? "active" : ""} onClick={() => setTab("world")}>
              <MapPin size={16} />
              World
            </button>
            <button className={tab === "model" ? "active" : ""} onClick={() => setTab("model")}>
              <Settings size={16} />
              Model
            </button>
          </div>

          {tab === "agents" && selectedAgent && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>Roster</h2>
                <button className="icon-button" onClick={addAgent} title="Add agent">
                  <Plus size={16} />
                </button>
              </div>

              <div className="agent-list">
                {world.agents.map((agent) => (
                  <button
                    key={agent.id}
                    className={`agent-row ${agent.id === selectedAgent.id ? "active" : ""}`}
                    onClick={() => setSelectedAgentId(agent.id)}
                  >
                    <span className="avatar" style={{ backgroundColor: agent.avatarColor }}>
                      {initials(agent.name)}
                    </span>
                    <span>
                      <strong>{agent.name}</strong>
                      <small>{world.locations.find((location) => location.id === agent.locationId)?.name}</small>
                    </span>
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <label>
                  Name
                  <input
                    value={selectedAgent.name}
                    onChange={(event) => updateSelectedAgent((agent) => ({ ...agent, name: event.target.value }))}
                  />
                </label>
                <label>
                  Location
                  <select
                    value={selectedAgent.locationId}
                    onChange={(event) =>
                      updateSelectedAgent((agent) => ({ ...agent, locationId: event.target.value }))
                    }
                  >
                    {world.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="span-2">
                  Personality
                  <textarea
                    value={selectedAgent.personality}
                    onChange={(event) =>
                      updateSelectedAgent((agent) => ({ ...agent, personality: event.target.value }))
                    }
                  />
                </label>
                <label className="span-2">
                  Goals
                  <textarea
                    value={selectedAgent.goals.join("\n")}
                    onChange={(event) =>
                      updateSelectedAgent((agent) => ({
                        ...agent,
                        goals: event.target.value
                          .split("\n")
                          .map((goal) => goal.trim())
                          .filter(Boolean)
                      }))
                    }
                  />
                </label>
                <label className="span-2">
                  Memories
                  <textarea
                    value={memoryLines(selectedAgent)}
                    onChange={(event) =>
                      updateSelectedAgent((agent) => ({
                        ...agent,
                        memories: createMemoriesFromText(agent.id, event.target.value, world.clock.tick)
                      }))
                    }
                  />
                </label>
              </div>

              <div className="relationship-editor">
                <h3>Relationships</h3>
                {world.agents
                  .filter((agent) => agent.id !== selectedAgent.id)
                  .map((target) => {
                    const relationship = getRelationship(selectedAgent, target.id);
                    return (
                      <div className="relationship-row" key={target.id}>
                        <strong>{target.name}</strong>
                        <input
                          value={relationship.label}
                          onChange={(event) => updateRelationship(target.id, { label: event.target.value })}
                        />
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={relationship.affinity}
                          onChange={(event) => updateRelationship(target.id, { affinity: Number(event.target.value) })}
                        />
                        <small>{relationship.affinity}</small>
                        <textarea
                          value={relationship.notes}
                          onChange={(event) => updateRelationship(target.id, { notes: event.target.value })}
                        />
                      </div>
                    );
                  })}
              </div>

              <button className="danger-button" onClick={removeSelectedAgent} disabled={world.agents.length <= 1}>
                <Trash2 size={16} />
                Remove agent
              </button>
            </div>
          )}

          {tab === "world" && selectedLocation && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>Scenario</h2>
                <button className="icon-button" onClick={addLocation} title="Add location">
                  <Plus size={16} />
                </button>
              </div>

              <div className="form-grid">
                <label className="span-2">
                  World name
                  <input
                    value={world.name}
                    onChange={(event) =>
                      updateWorld((current) => ({
                        ...current,
                        name: event.target.value
                      }))
                    }
                  />
                </label>
                <label className="span-2">
                  Background
                  <textarea
                    value={world.description}
                    onChange={(event) =>
                      updateWorld((current) => ({
                        ...current,
                        description: event.target.value
                      }))
                    }
                  />
                </label>
                <label className="span-2">
                  Location
                  <select value={selectedLocation.id} onChange={(event) => setSelectedLocationId(event.target.value)}>
                    {world.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Name
                  <input
                    value={selectedLocation.name}
                    onChange={(event) => updateSelectedLocation((location) => ({ ...location, name: event.target.value }))}
                  />
                </label>
                <label>
                  Type
                  <input
                    value={selectedLocation.type}
                    onChange={(event) => updateSelectedLocation((location) => ({ ...location, type: event.target.value }))}
                  />
                </label>
                <label>
                  X
                  <input
                    type="number"
                    min="0"
                    max={world.map.width - 1}
                    value={selectedLocation.position.x}
                    onChange={(event) =>
                      updateSelectedLocation((location) => ({
                        ...location,
                        position: { ...location.position, x: Number(event.target.value) }
                      }))
                    }
                  />
                </label>
                <label>
                  Y
                  <input
                    type="number"
                    min="0"
                    max={world.map.height - 1}
                    value={selectedLocation.position.y}
                    onChange={(event) =>
                      updateSelectedLocation((location) => ({
                        ...location,
                        position: { ...location.position, y: Number(event.target.value) }
                      }))
                    }
                  />
                </label>
                <label className="span-2">
                  Description
                  <textarea
                    value={selectedLocation.description}
                    onChange={(event) =>
                      updateSelectedLocation((location) => ({ ...location, description: event.target.value }))
                    }
                  />
                </label>
                <label className="span-2">
                  Opening event
                  <textarea value={openingEvent} onChange={(event) => setOpeningEvent(event.target.value)} />
                </label>
              </div>

              <div className="split-actions">
                <button className="icon-button primary" onClick={addOpeningEvent}>
                  <Save size={16} />
                  Add event
                </button>
                <button className="danger-button" onClick={removeSelectedLocation} disabled={world.locations.length <= 1}>
                  <Trash2 size={16} />
                  Remove place
                </button>
              </div>
            </div>
          )}

          {tab === "model" && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>Model</h2>
                <Brain size={18} />
              </div>
              <div className="form-grid">
                <label className="span-2">
                  Provider label
                  <input
                    value={scenario.llmConfig.providerLabel}
                    onChange={(event) =>
                      setScenario((current) => ({
                        ...current,
                        llmConfig: { ...current.llmConfig, providerLabel: event.target.value }
                      }))
                    }
                  />
                </label>
                <label className="span-2">
                  Base URL
                  <input
                    value={scenario.llmConfig.baseUrl}
                    onChange={(event) =>
                      setScenario((current) => ({
                        ...current,
                        llmConfig: { ...current.llmConfig, baseUrl: event.target.value }
                      }))
                    }
                  />
                </label>
                <label>
                  Model
                  <input
                    value={scenario.llmConfig.model}
                    onChange={(event) =>
                      setScenario((current) => ({
                        ...current,
                        llmConfig: { ...current.llmConfig, model: event.target.value }
                      }))
                    }
                  />
                </label>
                <label>
                  API key
                  <input
                    type="password"
                    value={scenario.llmConfig.apiKey}
                    onChange={(event) =>
                      setScenario((current) => ({
                        ...current,
                        llmConfig: { ...current.llmConfig, apiKey: event.target.value }
                      }))
                    }
                  />
                </label>
              </div>
              <button className="icon-button primary wide" disabled={modelBusy || !selectedAgent} onClick={askModelForAction}>
                <Brain size={16} />
                {modelBusy ? "Running" : "Suggest action"}
              </button>
              <div className="status-line">{modelStatus}</div>
            </div>
          )}
        </aside>

        <section className="log-panel" aria-label="event log">
          <div className="panel-heading compact">
            <h2>Event Log</h2>
            <span>{world.events.length} events</span>
          </div>
          <div className="event-list">
            {recentEvents.map((event) => (
              <article key={event.id} className={`event-row event-${event.type}`}>
                <span className="event-time">T{event.timestamp}</span>
                <p>{formatEvent(event, world)}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
