import {
  Brain,
  Clock3,
  Download,
  Languages,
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
type Locale = "en" | "zh-CN";

const COPY = {
  en: {
    localRuntimeReady: "Local runtime ready",
    demoReset: "Demo reset",
    imported: "Imported",
    importFailed: "Import failed",
    requestingAction: "Requesting action",
    modelActionAdded: "Model action added",
    modelRequestFailed: "Model request failed",
    missingApiKey: "Missing API key",
    languageChanged: "Language updated",
    play: "Play",
    pause: "Pause",
    step: "Step",
    speed: "Speed",
    resetDemo: "Reset demo",
    importJson: "Import JSON",
    exportJson: "Export JSON",
    agents: "Agents",
    world: "World",
    model: "Model",
    roster: "Roster",
    addAgent: "Add agent",
    name: "Name",
    location: "Location",
    personality: "Personality",
    goals: "Goals",
    memories: "Memories",
    relationships: "Relationships",
    removeAgent: "Remove agent",
    scenario: "Scenario",
    addLocation: "Add location",
    worldName: "World name",
    background: "Background",
    type: "Type",
    description: "Description",
    openingEvent: "Opening event",
    addEvent: "Add event",
    removePlace: "Remove place",
    providerLabel: "Provider label",
    baseUrl: "Base URL",
    apiKey: "API key",
    suggestAction: "Suggest action",
    modelSuggestedAction: "Model suggested action",
    running: "Running",
    eventLog: "Event Log",
    events: "events",
    tick: "Tick",
    newResident: "New Resident",
    newResidentPersonality: "Observant, adaptive, and still forming a role in town.",
    newResidentGoalMeet: "Meet nearby residents",
    newResidentGoalRoutine: "Find a useful daily routine",
    newResidentMemory: "Arrived in town and started looking for a role.",
    joined: "joined",
    newPlace: "New Place",
    custom: "custom",
    newPlaceDescription: "A new location waiting for a role in the town."
  },
  "zh-CN": {
    localRuntimeReady: "本地模拟已就绪",
    demoReset: "示例已重置",
    imported: "已导入",
    importFailed: "导入失败",
    requestingAction: "正在请求行动建议",
    modelActionAdded: "模型行动已加入日志",
    modelRequestFailed: "模型请求失败",
    missingApiKey: "缺少 API Key",
    languageChanged: "语言已切换",
    play: "运行",
    pause: "暂停",
    step: "单步",
    speed: "速度",
    resetDemo: "重置示例",
    importJson: "导入 JSON",
    exportJson: "导出 JSON",
    agents: "角色",
    world: "世界",
    model: "模型",
    roster: "角色列表",
    addAgent: "添加角色",
    name: "名称",
    location: "位置",
    personality: "性格",
    goals: "目标",
    memories: "记忆",
    relationships: "关系",
    removeAgent: "删除角色",
    scenario: "剧本",
    addLocation: "添加地点",
    worldName: "世界名称",
    background: "背景设定",
    type: "类型",
    description: "描述",
    openingEvent: "开场事件",
    addEvent: "添加事件",
    removePlace: "删除地点",
    providerLabel: "供应商标签",
    baseUrl: "接口地址",
    apiKey: "API Key",
    suggestAction: "建议行动",
    modelSuggestedAction: "模型建议行动",
    running: "运行中",
    eventLog: "事件日志",
    events: "条事件",
    tick: "Tick",
    newResident: "新居民",
    newResidentPersonality: "观察力强、适应性好，正在寻找自己在小镇里的角色。",
    newResidentGoalMeet: "认识附近居民",
    newResidentGoalRoutine: "找到有用的日常安排",
    newResidentMemory: "刚来到小镇，开始寻找自己的角色。",
    joined: "加入了",
    newPlace: "新地点",
    custom: "自定义",
    newPlaceDescription: "一个等待被赋予用途的新地点。"
  }
} as const;

const avatarColors = ["#1f9d8a", "#dd6b20", "#4f46e5", "#d94670", "#2563eb", "#059669", "#ca8a04"];

function detectLocale(): Locale {
  if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("zh")) {
    return "zh-CN";
  }
  return "en";
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatClock(world: World, locale: Locale): string {
  const time = `${world.clock.hour.toString().padStart(2, "0")}:${world.clock.minute
    .toString()
    .padStart(2, "0")}`;
  return locale === "zh-CN" ? `第 ${world.clock.day} 天 ${time}` : `Day ${world.clock.day}, ${time}`;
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
  const initialLocale = useMemo(() => detectLocale(), []);
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [scenario, setScenario] = useState<ScenarioSave>(() =>
    createScenarioSave(createDemoWorld(), DEFAULT_LLM_CONFIG)
  );
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selectedAgentId, setSelectedAgentId] = useState(scenario.world.agents[0]?.id ?? "");
  const [selectedLocationId, setSelectedLocationId] = useState(scenario.world.locations[0]?.id ?? "");
  const [tab, setTab] = useState<PanelTab>("agents");
  const [openingEvent, setOpeningEvent] = useState("");
  const [modelStatus, setModelStatus] = useState<string>(COPY[initialLocale].localRuntimeReady);
  const [modelBusy, setModelBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = COPY[locale];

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
    setModelStatus(t.demoReset);
  }

  function addAgent() {
    const location = selectedLocation ?? world.locations[0];
    const id = createId("agent");
    const agent: Agent = {
      id,
      name: t.newResident,
      avatarColor: avatarColors[world.agents.length % avatarColors.length],
      personality: t.newResidentPersonality,
      goals: [t.newResidentGoalMeet, t.newResidentGoalRoutine],
      memories: [
        {
          id: `mem-${id}-0`,
          agentId: id,
          content: t.newResidentMemory,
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
          text: `${agent.name} ${t.joined} ${current.name}.`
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
      name: t.newPlace,
      type: t.custom,
      position: { x: 1, y: 1 },
      description: t.newPlaceDescription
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
      setModelStatus(`${t.imported} ${nextScenario.world.name}`);
    } catch (error) {
      setModelStatus(error instanceof Error ? error.message : t.importFailed);
    } finally {
      event.target.value = "";
    }
  }

  async function askModelForAction() {
    if (!selectedAgent) {
      return;
    }
    setModelBusy(true);
    setModelStatus(t.requestingAction);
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
          agent.id === selectedAgent.id ? remember(agent, `${t.modelSuggestedAction}: ${action}`, 6, current.clock.tick) : agent
        ),
        events: [...current.events, modelEvent].slice(-300)
      }));
      setModelStatus(t.modelActionAdded);
    } catch (error) {
      const message = error instanceof Error ? error.message : t.modelRequestFailed;
      setModelStatus(message === "Missing API key" ? t.missingApiKey : message);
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
          <span>{formatClock(world, locale)}</span>
          <span>{t.tick} {world.clock.tick}</span>
        </div>

        <div className="toolbar" aria-label="simulation controls">
          <label className="language-control" title="Language">
            <Languages size={17} />
            <select
              value={locale}
              onChange={(event) => {
                const nextLocale = event.target.value as Locale;
                setLocale(nextLocale);
                setModelStatus(COPY[nextLocale].languageChanged);
              }}
            >
              <option value="en">EN</option>
              <option value="zh-CN">简体中文</option>
            </select>
          </label>
          <button className="icon-button primary" onClick={() => setRunning((value) => !value)} title={running ? t.pause : t.play}>
            {running ? <Pause size={18} /> : <Play size={18} />}
            <span>{running ? t.pause : t.play}</span>
          </button>
          <button className="icon-button" onClick={runSingleTick} title={t.step}>
            <StepForward size={18} />
            <span>{t.step}</span>
          </button>
          <label className="speed-control">
            <span>{t.speed}</span>
            <input
              type="range"
              min="1"
              max="5"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
            <strong>{speed}x</strong>
          </label>
          <button className="icon-button" onClick={resetDemo} title={t.resetDemo}>
            <RefreshCcw size={18} />
          </button>
          <button className="icon-button" onClick={() => fileInputRef.current?.click()} title={t.importJson}>
            <Upload size={18} />
          </button>
          <button className="icon-button" onClick={exportScenario} title={t.exportJson}>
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
              {t.agents}
            </button>
            <button className={tab === "world" ? "active" : ""} onClick={() => setTab("world")}>
              <MapPin size={16} />
              {t.world}
            </button>
            <button className={tab === "model" ? "active" : ""} onClick={() => setTab("model")}>
              <Settings size={16} />
              {t.model}
            </button>
          </div>

          {tab === "agents" && selectedAgent && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>{t.roster}</h2>
                <button className="icon-button" onClick={addAgent} title={t.addAgent}>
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
                  {t.name}
                  <input
                    value={selectedAgent.name}
                    onChange={(event) => updateSelectedAgent((agent) => ({ ...agent, name: event.target.value }))}
                  />
                </label>
                <label>
                  {t.location}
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
                  {t.personality}
                  <textarea
                    value={selectedAgent.personality}
                    onChange={(event) =>
                      updateSelectedAgent((agent) => ({ ...agent, personality: event.target.value }))
                    }
                  />
                </label>
                <label className="span-2">
                  {t.goals}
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
                  {t.memories}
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
                <h3>{t.relationships}</h3>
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
                {t.removeAgent}
              </button>
            </div>
          )}

          {tab === "world" && selectedLocation && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>{t.scenario}</h2>
                <button className="icon-button" onClick={addLocation} title={t.addLocation}>
                  <Plus size={16} />
                </button>
              </div>

              <div className="form-grid">
                <label className="span-2">
                  {t.worldName}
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
                  {t.background}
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
                  {t.location}
                  <select value={selectedLocation.id} onChange={(event) => setSelectedLocationId(event.target.value)}>
                    {world.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t.name}
                  <input
                    value={selectedLocation.name}
                    onChange={(event) => updateSelectedLocation((location) => ({ ...location, name: event.target.value }))}
                  />
                </label>
                <label>
                  {t.type}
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
                  {t.description}
                  <textarea
                    value={selectedLocation.description}
                    onChange={(event) =>
                      updateSelectedLocation((location) => ({ ...location, description: event.target.value }))
                    }
                  />
                </label>
                <label className="span-2">
                  {t.openingEvent}
                  <textarea value={openingEvent} onChange={(event) => setOpeningEvent(event.target.value)} />
                </label>
              </div>

              <div className="split-actions">
                <button className="icon-button primary" onClick={addOpeningEvent}>
                  <Save size={16} />
                  {t.addEvent}
                </button>
                <button className="danger-button" onClick={removeSelectedLocation} disabled={world.locations.length <= 1}>
                  <Trash2 size={16} />
                  {t.removePlace}
                </button>
              </div>
            </div>
          )}

          {tab === "model" && (
            <div className="panel-content">
              <div className="panel-heading">
                <h2>{t.model}</h2>
                <Brain size={18} />
              </div>
              <div className="form-grid">
                <label className="span-2">
                  {t.providerLabel}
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
                  {t.baseUrl}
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
                  {t.model}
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
                  {t.apiKey}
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
                {modelBusy ? t.running : t.suggestAction}
              </button>
              <div className="status-line">{modelStatus}</div>
            </div>
          )}
        </aside>

        <section className="log-panel" aria-label="event log">
          <div className="panel-heading compact">
            <h2>{t.eventLog}</h2>
            <span>{world.events.length} {t.events}</span>
          </div>
          <div className="event-list">
            {recentEvents.map((event) => (
              <article key={event.id} className={`event-row event-${event.type}`}>
                <span className="event-time">T{event.timestamp}</span>
                <p>{formatEvent(event, world, locale)}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
