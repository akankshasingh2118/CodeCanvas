
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import "./App.css";

type NodeItem = {
  id: number;
  title: string;
  subtitle: string;
  type: "frontend" | "service" | "database";
  x: number;
  y: number;
};

const initialNodes: NodeItem[] = [
  { id: 1, title: "Frontend", subtitle: "React Application", type: "frontend", x: 70, y: 55 },
  { id: 2, title: "API Gateway", subtitle: "Request Router", type: "service", x: 300, y: 55 },
  { id: 3, title: "Auth Service", subtitle: "Identity & Access", type: "service", x: 185, y: 185 },
  { id: 4, title: "User Service", subtitle: "User Management", type: "service", x: 400, y: 185 },
  { id: 5, title: "New Service", subtitle: "Click to configure", type: "service", x: 240, y: 250 },
  { id: 6, title: "PostgreSQL", subtitle: "Primary Database", type: "database", x: 400, y: 315 },
  { id: 7, title: "Payment Service", subtitle: "Payments & Billing", type: "service", x: 70, y: 315 },
  { id: 8, title: "Notification Service", subtitle: "Email & Alerts", type: "service", x: 300, y: 365 },
];

function loadSharedNodes() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("architecture");

    if (shared) {
      const decoded = JSON.parse(atob(decodeURIComponent(shared)));

      if (Array.isArray(decoded)) {
        return decoded as NodeItem[];
      }

      if (decoded && Array.isArray(decoded.nodes)) {
        return decoded.nodes as NodeItem[];
      }
    }
  } catch {
    // If the shared data is invalid, use the default architecture.
  }

  return initialNodes;
}

const STORAGE_KEY = "codecanvas-architecture";

const connectionPairs: [number, number][] = [
  [1, 2],
  [2, 3],
  [2, 4],
  [4, 5],
];

function loadSavedNodes() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as NodeItem[];
    }
  } catch {
    // Use the default architecture if saved data is unavailable.
  }

  return initialNodes.map((node) => ({ ...node }));
}

function App() {
  const [nodes, setNodes] = useState<NodeItem[]>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has("architecture") ? loadSharedNodes() : loadSavedNodes();
  });
  const [selected, setSelected] = useState<number | null>(5);
  const [zoom, setZoom] = useState(100);
  const [saved, setSaved] = useState(true);
  const [message, setMessage] = useState("");
  const [logoClicks, setLogoClicks] = useState(0);
  const [past, setPast] = useState<NodeItem[][]>([]);
  const [future, setFuture] = useState<NodeItem[][]>([]);
  const architectureRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: number;
    offsetX: number;
    offsetY: number;
    startNodes: NodeItem[];
    moved: boolean;
  } | null>(null);
  const editStartRef = useRef<NodeItem[] | null>(null);

  const selectedNode = nodes.find((node) => node.id === selected);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes));
    } catch {
      // Keep the editor usable if storage is unavailable.
    }

    setSaved(false);
    const timer = window.setTimeout(() => setSaved(true), 600);

    return () => window.clearTimeout(timer);
  }, [nodes]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const canvas = architectureRef.current;

      if (!drag || !canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scale = zoom / 100;
      const localX = (event.clientX - rect.left) / scale;
      const localY = (event.clientY - rect.top) / scale;

      const nextX = Math.max(0, Math.min(435, localX - drag.offsetX));
      const nextY = Math.max(0, Math.min(350, localY - drag.offsetY));

      drag.moved = true;

      setNodes((current) =>
        current.map((node) =>
          node.id === drag.id
            ? { ...node, x: nextX, y: nextY }
            : node
        )
      );
      setSaved(false);
    };

    const handlePointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;

      if (drag.moved) {
        setPast((history) => [...history, drag.startNodes]);
        setFuture([]);
      }

      dragRef.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [zoom]);

  const saveSnapshot = (nextNodes: NodeItem[]) => {
    setPast((history) => [
      ...history,
      nodes.map((node) => ({ ...node })),
    ]);
    setFuture([]);
    setNodes(nextNodes);
    setSaved(false);
  };

  const selectNode = (id: number) => {
    setSelected(id);
  };

  const addNode = () => {
    const newNode: NodeItem = {
      id: Date.now(),
      title: "New Service",
      subtitle: "Click to configure",
      type: "service",
      x: 240,
      y: 250,
    };

    saveSnapshot([...nodes, newNode]);
    setSelected(newNode.id);
  };

  const removeNode = () => {
    if (selected === null) return;

    const nextNodes = nodes.filter((node) => node.id !== selected);
    saveSnapshot(nextNodes);
    setSelected(null);
    setMessage("Node removed");

    setTimeout(() => setMessage(""), 1200);
  };

  const resetCanvas = () => {
    saveSnapshot(initialNodes.map((node) => ({ ...node })));
    setSelected(null);
    setZoom(100);
    window.history.replaceState({}, "", `${window.location.pathname}#workspace`);
    setMessage("Canvas reset");

    setTimeout(() => setMessage(""), 1500);
  };

  const undo = () => {
    if (past.length === 0) {
      setMessage("Nothing to undo");
      setTimeout(() => setMessage(""), 1200);
      return;
    }

    const previous = past[past.length - 1];

    setFuture((history) => [nodes, ...history]);
    setPast((history) => history.slice(0, -1));
    setNodes(previous);
    setSelected(null);
    setSaved(false);

    setTimeout(() => setSaved(true), 600);
  };

  const redo = () => {
    if (future.length === 0) {
      setMessage("Nothing to redo");
      setTimeout(() => setMessage(""), 1200);
      return;
    }

    const next = future[0];

    setPast((history) => [...history, nodes]);
    setFuture((history) => history.slice(1));
    setNodes(next);
    setSelected(null);
    setSaved(false);

    setTimeout(() => setSaved(true), 600);
  };

  const shareCanvas = async () => {
    const payload = {
      name: "My Architecture",
      nodes,
    };

    const encoded = encodeURIComponent(btoa(JSON.stringify(payload)));
    const shareUrl =
      `${window.location.origin}${window.location.pathname}` +
      `?architecture=${encoded}#workspace`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "CodeCanvas Architecture",
          text: "View this architecture in CodeCanvas",
          url: shareUrl,
        });
        setMessage("Architecture shared");
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setMessage("Architecture link copied");
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setMessage("Architecture link copied");
      } catch {
        window.prompt("Copy your architecture link:", shareUrl);
      }
    }

    setTimeout(() => setMessage(""), 1800);
  };

  const exportCanvas = () => {
    const currentNodes = nodes.map((node) => ({
      id: node.id,
      name: node.title,
      type: node.type,
      description: node.subtitle,
      position: {
        x: Math.round(node.x),
        y: Math.round(node.y),
      },
    }));

    const currentConnections = connectionPairs
      .filter(([from, to]) =>
        nodes.some((node) => node.id === from) &&
        nodes.some((node) => node.id === to)
      )
      .map(([from, to]) => ({ from, to }));

    const exportData = {
      format: "CodeCanvas Architecture",
      version: 1,
      exportedAt: new Date().toISOString(),
      componentCount: currentNodes.length,
      components: currentNodes,
      connections: currentConnections,
    };

    const data = JSON.stringify(exportData, null, 2);
    const blob = new Blob([data], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    const link = document.createElement("a");
    link.href = url;
    link.download = `codecanvas-architecture-${timestamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    setMessage(`Exported ${currentNodes.length} components`);
    window.setTimeout(() => setMessage(""), 2200);
  };

  const startDragging = (
    event: ReactPointerEvent<HTMLButtonElement>,
    node: NodeItem
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const canvas = architectureRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scale = zoom / 100;
    const localX = (event.clientX - rect.left) / scale;
    const localY = (event.clientY - rect.top) / scale;

    dragRef.current = {
      id: node.id,
      offsetX: localX - node.x,
      offsetY: localY - node.y,
      startNodes: nodes.map((item) => ({ ...item })),
      moved: false,
    };

    setSelected(node.id);
  };

  const updateNodeLive = (
    field: "title" | "subtitle",
    value: string
  ) => {
    if (selected === null) return;

    if (!editStartRef.current) {
      editStartRef.current = nodes.map((node) => ({ ...node }));
    }

    setNodes((current) =>
      current.map((node) =>
        node.id === selected
          ? { ...node, [field]: value }
          : node
      )
    );

    setSaved(false);
  };

  const finishNodeEdit = () => {
    if (!editStartRef.current) return;

    setPast((history) => [
      ...history,
      editStartRef.current as NodeItem[],
    ]);
    setFuture([]);
    editStartRef.current = null;
  };

  const getNodePoint = (
    node: NodeItem,
    target: NodeItem
  ) => {
    const width = 165;
    const height = 72;

    const startX = node.x + width / 2;
    const startY = node.y + height / 2;
    const endX = target.x + width / 2;
    const endY = target.y + height / 2;

    const dx = endX - startX;
    const dy = endY - startY;

    const scaleX =
      Math.abs(dx) > 0 ? (width / 2) / Math.abs(dx) : Infinity;
    const scaleY =
      Math.abs(dy) > 0 ? (height / 2) / Math.abs(dy) : Infinity;

    const ratio = Math.min(scaleX, scaleY);

    return {
      x: startX + dx * ratio,
      y: startY + dy * ratio,
    };
  };

  const zoomIn = () => setZoom((value) => Math.min(value + 10, 150));
  const zoomOut = () => setZoom((value) => Math.max(value - 10, 60));

  const handleLogoClick = () => {
    const nextClicks = logoClicks + 1;
    setLogoClicks(nextClicks);

    if (nextClicks === 5) {
      setMessage("Developer tools unlocked ✦");
      setLogoClicks(0);
      setTimeout(() => setMessage(""), 2500);
    }
  };

  return (
    <div className="app">

      {/* NAVIGATION */}
      <header className="navbar">
        <a href="#top" className="brand">
          <button
              className="brand-icon logo-button"
              onClick={handleLogoClick}
              aria-label="CodeCanvas logo"
            >
              C
            </button>
          <span>CodeCanvas</span>
        </a>

        <nav>
          <a href="#product">Product</a>
          <a href="#features">Features</a>
          <a href="#workflow">How it works</a>
          <a href="#pricing">Pricing</a>
          <a href="#resources" className="resources-link">Resources <span>⌄</span></a>
        </nav>

        <div className="nav-right">
          <a href="#login" className="login">
            Log in
          </a>

          <a href="#workspace" className="nav-cta">
            <span className="nav-cta-icon">↗</span>
            Launch App
            <span>↗</span>
          </a>
        </div>
      </header>

      {/* HERO */}
      <main id="top">
        <section className="hero">

          <div className="hero-workspace-column">
                      {/* INTERACTIVE CANVAS */}
          <section className="workspace" id="workspace">

            <div className="workspace-header">

              <div className="workspace-title">
                <button
                    className="small-logo logo-button"
                    onClick={handleLogoClick}
                    aria-label="CodeCanvas logo"
                  >
                    C
                  </button>

                <strong>My Architecture</strong>

                <span className="draft">Draft</span>
              </div>

              <div className="workspace-actions">

                <button
                  title="Undo"
                  onClick={undo}
                  disabled={past.length === 0}
                  className={past.length === 0 ? "disabled-action" : ""}
                >
                  ↶
                </button>

                <button
                  title="Redo"
                  onClick={redo}
                  disabled={future.length === 0}
                  className={future.length === 0 ? "disabled-action" : ""}
                >
                  ↷
                </button>

                <button
                  title="Add service"
                  onClick={addNode}
                >
                  ＋
                </button>

                <button
                  title="Share"
                  onClick={shareCanvas}
                  className="action-text"
                >
                  Share
                </button>

                <button
                  title="Export the current architecture as JSON"
                  onClick={exportCanvas}
                  className="export-btn"
                >
                  Export
                </button>

              </div>

            </div>

            <div className="canvas">

              <div className="canvas-grid"></div>

              <div className="toolbar">

                <button
                  className="toolbar-active"
                  title="Select component"
                  onClick={() => setSelected(null)}
                >
                  ↖
                </button>

                <button
                  title="Add service"
                  onClick={addNode}
                >
                  ◇
                </button>

                <button
                  title="Add frontend"
                  onClick={() => {
                    const newNode: NodeItem = {
                      id: Date.now(),
                      title: "New Frontend",
                      subtitle: "React Application",
                      type: "frontend",
                      x: 240,
                      y: 250,
                    };
                    saveSnapshot([...nodes, newNode]);
                    setSelected(newNode.id);
                  }}
                >
                  ▣
                </button>

                <button
                  title="Add database"
                  onClick={() => {
                    const newNode: NodeItem = {
                      id: Date.now(),
                      title: "New Database",
                      subtitle: "Primary Database",
                      type: "database",
                      x: 240,
                      y: 250,
                    };
                    saveSnapshot([...nodes, newNode]);
                    setSelected(newNode.id);
                  }}
                >
                  ◯
                </button>

                <button
                  title="Add service dependency"
                  onClick={addNode}
                >
                  ⛓
                </button>

                <button
                  title="Add service note"
                  onClick={addNode}
                >
                  T
                </button>

                <div className="toolbar-line"></div>

                <button
                  title="Reset canvas"
                  onClick={resetCanvas}
                >
                  ⌁
                </button>

              </div>

              <div
                className="architecture"
                ref={architectureRef}
                style={{
                  transform: `scale(${zoom / 100})`,
                }}
              >

                {/* CONNECTIONS */}
                <svg className="connections" viewBox="0 0 600 430">
                  {connectionPairs.map(([fromId, toId]) => {
                    const from = nodes.find((node) => node.id === fromId);
                    const to = nodes.find((node) => node.id === toId);

                    if (!from || !to) return null;

                    const start = getNodePoint(from, to);
                    const end = getNodePoint(to, from);

                    return (
                      <path
                        key={`${fromId}-${toId}`}
                        d={`M ${start.x} ${start.y} C ${
                          (start.x + end.x) / 2
                        } ${start.y}, ${
                          (start.x + end.x) / 2
                        } ${end.y}, ${end.x} ${end.y}`}
                      />
                    );
                  })}
                </svg>

                {nodes.map((node) => (

                  <button
                    key={node.id}
                    className={`node node-${node.type} ${
                      selected === node.id ? "selected" : ""
                    }`}
                    style={{
                      left: node.x,
                      top: node.y,
                    }}
                    onPointerDown={(event) => startDragging(event, node)}
                    onClick={() => selectNode(node.id)}
                    aria-label={`Select ${node.title}`}
                  >

                    <span className="node-symbol">

                      {node.type === "frontend"
                        ? "▣"
                        : node.type === "database"
                        ? "◉"
                        : "⌘"}

                    </span>

                    <span className="node-content">
                      <strong>{node.title}</strong>
                      <small>{node.subtitle}</small>
                    </span>

                  </button>

                ))}

              </div>

              <div className="mini-map">
                {nodes.map((node) => (
                  <button
                    key={node.id}
                    className={`mini-node mini-${node.type} ${
                      selected === node.id ? "mini-selected" : ""
                    }`}
                    style={{
                      left: `${Math.min(120, (node.x / 600) * 150)}px`,
                      top: `${Math.min(78, (node.y / 430) * 95)}px`,
                    }}
                    onClick={() => selectNode(node.id)}
                    title={node.title}
                    aria-label={`Select ${node.title}`}
                  />
                ))}
              </div>

              <div className="zoom-controls">

                <button onClick={zoomIn}>+</button>

                <span>{zoom}%</span>

                <button onClick={zoomOut}>−</button>

                <button onClick={resetCanvas}>⌗</button>

              </div>

              <div className="canvas-footer">
                <span>
                  {nodes.length} components
                </span>

                <span>
                  {saved ? "Saved just now" : "Saving..."}
                </span>
              </div>

            </div>

            {/* PROPERTY PANEL */}
            <aside className="property-panel">

              <div className="panel-label">
                <span></span>
                <button
                  onClick={() => setSelected(null)}
                  title="Close node details"
                  aria-label="Close node details"
                >
                  ×
                </button>
              </div>

              {selectedNode ? (

                <>
                  <div className="selected-heading">

                    <div className="selected-icon">
                      {selectedNode.type === "database"
                        ? "◉"
                        : "⌘"}
                    </div>

                    <div>
                      <strong>
                        {selectedNode.title}
                      </strong>

                      <small>
                        {selectedNode.type}
                      </small>
                    </div>

                  </div>

                  <label>NAME</label>

                  <input
                    className="property-input"
                    value={selectedNode.title}
                    onChange={(event) =>
                      updateNodeLive("title", event.target.value)
                    }
                    onBlur={finishNodeEdit}
                  />

                  <label>DESCRIPTION</label>

                  <input
                    className="property-input"
                    value={selectedNode.subtitle}
                    onChange={(event) =>
                      updateNodeLive("subtitle", event.target.value)
                    }
                    onBlur={finishNodeEdit}
                  />

                  <label>TYPE</label>

                  <div className="property-value">
                    {selectedNode.type}
                  </div>

                  <button
                    className="remove-node"
                    onClick={removeNode}
                  >
                    Remove node
                  </button>
                </>

              ) : (

                <div className="empty-panel">
                  <div>◇</div>
                  <strong>Select a component</strong>
                  <p>
                    Click any node on the canvas to inspect
                    its architecture details.
                  </p>
                  <button
                    className="select-hint-button"
                    onClick={() => setMessage("Click a node to inspect it")}
                  >
                    Select a node
                  </button>
                </div>

              )}

            </aside>

            {message && (
              <div className="toast">
                {message}
              </div>
            )}

          </section>

            <section className="your-architectures" aria-label="Your Architectures">
              <div className="your-architectures-header">
                <div>
                  <h2>Your Architectures</h2>
                  <span>Saved and live architecture snapshots</span>
                </div>
                <button
                  type="button"
                  className="view-all-btn"
                  onClick={() => document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" })}
                >
                  View all <span>→</span>
                </button>
              </div>

              <div className="architecture-cards">
                <ArchitecturePreview title="My Architecture" status={`${nodes.length} components`} nodes={nodes} live />
                <ArchitecturePreview
                  title="Task Management System"
                  status="Updated 2 hours ago"
                  nodes={[
                    { id: 101, title: "Web App", subtitle: "Frontend", type: "frontend", x: 35, y: 25 },
                    { id: 102, title: "API", subtitle: "Gateway", type: "service", x: 105, y: 25 },
                    { id: 103, title: "Auth", subtitle: "Service", type: "service", x: 70, y: 70 },
                    { id: 104, title: "Tasks DB", subtitle: "Database", type: "database", x: 125, y: 105 },
                  ]}
                />
                <ArchitecturePreview
                  title="Microservices System"
                  status="Updated yesterday"
                  nodes={[
                    { id: 201, title: "Client", subtitle: "Frontend", type: "frontend", x: 25, y: 30 },
                    { id: 202, title: "Gateway", subtitle: "API", type: "service", x: 100, y: 30 },
                    { id: 203, title: "Users", subtitle: "Service", type: "service", x: 55, y: 78 },
                    { id: 204, title: "Orders", subtitle: "Service", type: "service", x: 125, y: 78 },
                    { id: 205, title: "DB", subtitle: "Primary", type: "database", x: 90, y: 112 },
                  ]}
                />
                <ArchitecturePreview
                  title="Payment Gateway"
                  status="Updated 2 days ago"
                  nodes={[
                    { id: 301, title: "Checkout", subtitle: "Frontend", type: "frontend", x: 35, y: 28 },
                    { id: 302, title: "Payment", subtitle: "Service", type: "service", x: 105, y: 28 },
                    { id: 303, title: "Auth", subtitle: "Service", type: "service", x: 65, y: 75 },
                    { id: 304, title: "Ledger", subtitle: "Database", type: "database", x: 120, y: 105 },
                  ]}
                />
              </div>
            </section>
          </div>

          <div className="hero-content-column" id="product">

          <div className="hero-copy">

            <div className="eyebrow">
              <span></span>
              ARCHITECTURE PLANNING FOR DEVELOPERS
            </div>

            <h1>
              Design your architecture
              <strong>before</strong> you write the code.
            </h1>

            <p>
              CodeCanvas helps engineering teams visualize systems,
              connect dependencies, and align on design before a single
              line of code is written.
            </p>

            <div className="hero-buttons">
              <a href="#workspace" className="primary-btn hero-primary-btn">
                Start Designing
                <span>→</span>
              </a>

              <a href="#features" className="explore-btn">
                Explore the product
                <span>↓</span>
              </a>
            </div>

            <div className="hero-points">
              <div>
                <span>✓</span>
                No credit card
              </div>

              <div>
                <span>✓</span>
                Works offline
              </div>

              <div>
                <span>✓</span>
                Built for developers
              </div>
            </div>

          </div>

{/* FEATURES */}
        <section className="features reference-features" id="features">
          <div className="feature-grid reference-feature-grid">
            <Feature
              number="01"
              icon="▰"
              title="Visual Architecture"
              text="Drag, drop, and connect components with an intuitive canvas."
            />
            <Feature
              number="02"
              icon="↗"
              title="Smart Connections"
              text="Auto-layout and intelligent routing keep diagrams clear and clean."
            />
            <Feature
              number="03"
              icon="●●"
              title="Team Collaboration"
              text="Share, comment, and collaborate in real-time with your team."
            />
            <Feature
              number="04"
              icon="⇧"
              title="Export & Share"
              text="Export diagrams or share live links with your stakeholders."
            />
            <Feature
              number="05"
              icon="◐"
              title="Dark Mode"
              text="Built for long hours with a beautiful dark-first experience."
            />
          </div>
        </section>

          </div>

        </section>

        {/* WORKFLOW */}
        <section className="workflow" id="workflow">

          <div className="section-label">
            HOW IT WORKS
          </div>

          <div className="workflow-grid">

            <Step
              number="01"
              title="Map"
              text="Start with the services and components that make up your system."
            />

            <Step
              number="02"
              title="Connect"
              text="Show dependencies and make the flow of your system visible."
            />

            <Step
              number="03"
              title="Share"
              text="Give your team a shared visual reference before implementation."
            />

          </div>

        </section>

        {/* ARCHITECTURE IN ACTION */}
        <section className="architecture-story">
          <div className="section-label">
            ARCHITECTURE IN ACTION
          </div>

          <div className="story-heading">
            <h2>
              From idea
              <br />
              to <span>system.</span>
            </h2>

            <p>
              Start with the pieces you know. Connect them as the system
              takes shape. CodeCanvas keeps the structure visible while
              your ideas become implementation.
            </p>
          </div>

          <div className="story-steps">
            <article className="story-card">
              <span>01</span>
              <div className="story-icon">◇</div>
              <h3>Map the pieces</h3>
              <p>
                Place services, interfaces and databases on one shared canvas.
              </p>
            </article>

            <article className="story-card featured-story">
              <span>02</span>
              <div className="story-icon">⛓</div>
              <h3>Connect the flow</h3>
              <p>
                Make dependencies visible before they become a problem in code.
              </p>
            </article>

            <article className="story-card">
              <span>03</span>
              <div className="story-icon">◎</div>
              <h3>Make the decision</h3>
              <p>
                Use the visual system as a reference when implementation begins.
              </p>
            </article>
          </div>
        </section>

        {/* PRODUCT PHILOSOPHY */}
        <section className="philosophy">
          <div className="philosophy-inner">
            <div className="section-label">
              BUILT FOR ENGINEERING TEAMS
            </div>

            <h2>
              Good architecture
              <br />
              should be <span>easy to see.</span>
            </h2>

            <p>
              CodeCanvas gives technical teams a visual starting point for
              understanding systems, discussing dependencies and making
              architecture decisions before implementation gets expensive.
            </p>

            <div className="philosophy-actions">
              <a href="#workspace" className="primary-btn">
                Open the canvas
                <span>→</span>
              </a>

              <a href="#workflow" className="secondary-btn">
                See how it works
                <span>↓</span>
              </a>
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="pricing" id="pricing">

          <div className="section-label">
            SIMPLE BY DESIGN
          </div>

          <h2>
            Start with the canvas.
          </h2>

          <p>
            Explore the workspace first. Your architecture should
            be useful before it becomes another subscription.
          </p>

          <a href="#workspace" className="primary-btn">
            Start Designing
            <span>→</span>
          </a>

        </section>

      </main>

      <div id="resources" className="resources-anchor" aria-hidden="true"></div>

      {/* FOOTER */}
      <footer>

        <div className="footer-brand">
          <span className="brand-icon">C</span>
          CodeCanvas
        </div>

        <p>
          Visual architecture planning for developers.
        </p>

        <div className="footer-links">
          <a href="#product">Product</a>
          <a href="#features">Features</a>
          <a href="#workflow">How it works</a>
        </div>

        <small>
          © 2026 CodeCanvas
        </small>

      </footer>

    </div>
  );
}

function Feature({
  number,
  icon,
  title,
  text,
}: {
  number: string;
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <article className="feature-card">

      <div className="feature-top">
        <span>{number}</span>

        <div className="feature-icon">
          {icon}
        </div>
      </div>

      <h3>{title}</h3>

      <p>{text}</p>

    </article>
  );
}

function ArchitecturePreview({
  title,
  status,
  nodes,
  live = false,
}: {
  title: string;
  status: string;
  nodes: NodeItem[];
  live?: boolean;
}) {
  return (
    <article className={`architecture-preview-card ${live ? "live-preview" : ""}`}>
      <div className="preview-canvas">
        <div className="preview-grid"></div>
        {nodes.slice(0, 7).map((node, index) => (
          <span
            key={`${node.id}-${index}`}
            className={`preview-node preview-${node.type}`}
            style={{
              left: `${Math.min(80, Math.max(5, (node.x / 600) * 88))}%`,
              top: `${Math.min(78, Math.max(8, (node.y / 430) * 80))}%`,
            }}
          />
        ))}
      </div>
      <div className="preview-info">
        <div>
          <strong>{title}</strong>
          <small>{status}</small>
        </div>
        <button
          type="button"
          className="preview-menu"
          aria-label={`Open ${title}`}
          onClick={() => live && document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" })}
        >
          ⋮
        </button>
      </div>
    </article>
  );
}

function Step({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <article className="step">

      <span>{number}</span>

      <h3>{title}</h3>

      <p>{text}</p>

    </article>
  );
}

export default App;