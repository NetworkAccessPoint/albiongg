"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Anchor,
  Check,
  Clock,
  Copy,
  GitBranch,
  History,
  List,
  Navigation,
  Network,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Share2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import avalonMapsData from "@/lib/albion/avalon-maps.json";
import worldZonesData from "@/lib/albion/world-zones.json";
import type { AvalonZone } from "./avalon-map-explorer";

interface WorldZone {
  id: string;
  name: string;
  kind: "royal" | "black" | "brecilien";
  region: string;
}

const ALL_ZONES: AvalonZone[] = avalonMapsData as AvalonZone[];
const WORLD_ZONES: WorldZone[] = worldZonesData as WorldZone[];

export type NodeKind = "avalon" | "royal" | "black" | "brecilien";

export interface PortalNode {
  id: string;
  label: string;
  kind: NodeKind;
  tier?: number;
  isHo?: boolean;
  x: number;
  y: number;
}

export interface PortalEdge {
  id: string;
  from: string;
  to: string;
  size: "2인" | "7인" | "20인";
  expiresAtMs: number;
  closed?: boolean;
  note?: string;
  createdBy: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  user: string;
  action: string;
  detail: string;
}

interface WorkspaceState {
  name: string;
  anchorZone: string | null;
  nodes: PortalNode[];
  edges: PortalEdge[];
  trash: PortalEdge[];
  audit: AuditEntry[];
}

const LOCAL_WS_KEY = "albiongg_avalon_workspace_v1";
const draftPrefix = (id: string) => "albiongg:avalon:draft:" + id + ":";
const WEBHOOK_KEY = "albiongg_avalon_webhook_v1";
const NICK_KEY = "albiongg_avalon_scout_nick_v1";

const EXIT_PRESETS: Array<{ label: string; kind: NodeKind }> = [
  { label: "브리지워치 (왕실)", kind: "royal" },
  { label: "림허스트 (왕실)", kind: "royal" },
  { label: "마트록 (왕실)", kind: "royal" },
  { label: "테트포드 (왕실)", kind: "royal" },
  { label: "포트 스털링 (왕실)", kind: "royal" },
  { label: "칼레온 (왕실)", kind: "royal" },
  { label: "브레실리엔", kind: "brecilien" },
  { label: "블랙존 출구 (Outlands)", kind: "black" },
];

function fmtLiveTimer(expiresAtMs: number, nowMs: number): string {
  const diff = Math.floor((expiresAtMs - nowMs) / 1000);
  if (diff <= 0) return "만료됨";
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function edgeStrokeColor(edge: PortalEdge, nowMs: number): string {
  if (edge.closed) return "#64748b";
  const mins = (edge.expiresAtMs - nowMs) / 60_000;
  if (mins <= 0) return "#ef4444";
  if (mins <= 30) return "#f43f5e";
  if (mins <= 120) return "#f59e0b";
  return "#34d399";
}

function nodeFill(kind: NodeKind): { fill: string; stroke: string; badge: string } {
  if (kind === "royal")
    return { fill: "#0c2d3e", stroke: "#38bdf8", badge: "왕실" };
  if (kind === "brecilien")
    return { fill: "#2a183b", stroke: "#c084fc", badge: "브레실리엔" };
  if (kind === "black")
    return { fill: "#2b161b", stroke: "#f43f5e", badge: "블랙존" };
  return { fill: "#161b26", stroke: "#f59e0b", badge: "아발론" };
}

/** BFS shortest path from startNodeId to any non-avalon exit node */
function findWayOut(
  startId: string,
  nodes: PortalNode[],
  edges: PortalEdge[],
  nowMs: number,
): { nodeIds: string[]; edgeIds: string[]; exitLabel: string } | null {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const start = nodeMap.get(startId);
  if (!start || start.kind !== "avalon") return null;

  const adj = new Map<string, Array<{ to: string; edgeId: string }>>();
  for (const e of edges) {
    if (e.closed || e.expiresAtMs <= nowMs) continue;
    const listF = adj.get(e.from) ?? [];
    listF.push({ to: e.to, edgeId: e.id });
    adj.set(e.from, listF);

    const listT = adj.get(e.to) ?? [];
    listT.push({ to: e.from, edgeId: e.id });
    adj.set(e.to, listT);
  }

  const visited = new Set<string>([startId]);
  const queue: Array<{
    id: string;
    nodePath: string[];
    edgePath: string[];
  }> = [{ id: startId, nodePath: [startId], edgePath: [] }];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const n = nodeMap.get(cur.id);
    if (n && n.kind !== "avalon") {
      return {
        nodeIds: cur.nodePath,
        edgeIds: cur.edgePath,
        exitLabel: n.label,
      };
    }
    for (const next of adj.get(cur.id) ?? []) {
      if (visited.has(next.to)) continue;
      visited.add(next.to);
      queue.push({
        id: next.to,
        nodePath: [...cur.nodePath, next.to],
        edgePath: [...cur.edgePath, next.edgeId],
      });
    }
  }
  return null;
}

const DEFAULT_STATE: WorkspaceState = {
  name: "내 아발론 포탈 맵",
  anchorZone: null,
  nodes: [],
  edges: [],
  trash: [],
  audit: [],
};

export function AvalonPortalWorkspace({
  initialMapId,
  externalAddZone,
  onClearExternalAdd,
  onShared,
}: {
  initialMapId?: string | null;
  externalAddZone: AvalonZone | null;
  onClearExternalAdd: () => void;
  onShared: (id: string) => void;
}) {
  const [subTab, setSubTab] = useState<"graph" | "list" | "trash" | "settings">(
    "graph",
  );
  const [mapId, setMapId] = useState<string | null>(initialMapId ?? null);
  const [mapReady, setMapReady] = useState(!initialMapId);
  const [loadError, setLoadError] = useState(false);
  const [manualCopy, setManualCopy] = useState("");
  const [state, setState] = useState<WorkspaceState>(() => {
    if (initialMapId || typeof window === "undefined") return DEFAULT_STATE;
    try {
      const raw = window.localStorage.getItem(LOCAL_WS_KEY);
      if (!raw) return DEFAULT_STATE;
      return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<WorkspaceState>) };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const [scoutNick, setScoutNick] = useState(() =>
    typeof window !== "undefined"
      ? window.localStorage.getItem(NICK_KEY) || "스카우트"
      : "스카우트",
  );
  const [webhookUrl, setWebhookUrl] = useState(() =>
    typeof window !== "undefined"
      ? window.localStorage.getItem(WEBHOOK_KEY) || ""
      : "",
  );

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Add/Branch portal form
  const [branchFromId, setBranchFromId] = useState<string>("");
  const [targetQuery, setTargetQuery] = useState("");
  const [portalSize, setPortalSize] = useState<"2인" | "7인" | "20인">("7인");
  const [portalHours, setPortalHours] = useState(4);
  const [portalNote, setPortalNote] = useState("");

  // Sync / UI status
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);
  const [sendingWebhook, setSendingWebhook] = useState(false);

  // 1-second live countdown tick
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Persist local settings
  useEffect(() => {
    try {
      window.localStorage.setItem(NICK_KEY, scoutNick);
      window.localStorage.setItem(WEBHOOK_KEY, webhookUrl);
    } catch {}
  }, [scoutNick, webhookUrl]);

  const latest = useRef(state);
  const revision = useRef("");
  const saving = useRef(false);
  const pending = useRef<WorkspaceState | null>(null);
  const dragging = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const resumeAfterFork = useRef(false);
  const draftKey = useRef("");
  const draftValue = useRef("");
  function clearDraft() {
    try {
      if (draftKey.current && localStorage.getItem(draftKey.current) === draftValue.current)
        localStorage.removeItem(draftKey.current);
    } catch {}
    draftKey.current = "";
  }

  useEffect(() => {
    if (!mapId || pending.current) return;
    try {
      const key = Object.keys(localStorage).filter(k => k.startsWith(draftPrefix(mapId))).sort().pop();
      if (!key) return;
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!Array.isArray(draft.nodes) || !Array.isArray(draft.edges)) return;
      draftKey.current = key;
      draftValue.current = raw;
      latest.current = pending.current = draft;
      setState(draft);
      setMapReady(true);
      setSaveError("임시 저장된 수정본을 복구했습니다.");
      setSaveStatus("임시 저장됨");
    } catch {
      setSyncNotice("이 브라우저에서 임시 저장한 내용을 확인할 수 없습니다.");
    }
  }, [mapId]);

  const pushToServer = useCallback(async (id: string, next: WorkspaceState) => {
    pending.current = next;
    try {
      draftKey.current ||= draftPrefix(id) + Date.now() + ":" + crypto.randomUUID();
      draftValue.current = JSON.stringify(next);
      localStorage.setItem(draftKey.current, draftValue.current);
      setSaveStatus("임시 저장됨");
    } catch {
      setSaveStatus("임시 저장 불가 · 화면을 닫지 마세요");
    }
    if (saving.current || saveError) return;
    saving.current = true;
    setSaveStatus("저장 중…");
    try {
      while (pending.current) {
        const snapshot: WorkspaceState = pending.current;
        const response = await fetch(`/api/avalon-maps/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...snapshot, updatedAt: revision.current }),
          signal: AbortSignal.timeout(15000),
        });
        if (response.status === 409) {
          setSaveStatus("동기화 충돌");
          setSaveError("다른 사용자가 먼저 수정했거나 지도가 만료됐습니다.");
          return;
        }
        if (!response.ok) throw new Error();
        revision.current = (await response.json()).data.updatedAt;
        if (snapshot === pending.current) pending.current = null;
      }
      clearDraft();
      setSaveStatus("저장 완료");
      setLoadError(false);
    } catch {
      setSaveStatus("저장 실패");
      setSaveError("공유 지도에 저장하지 못했습니다.");
    } finally {
      saving.current = false;
    }
  }, [saveError]);

  const commitState = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      const next = updater(latest.current);
      latest.current = next;
      setState(next);
      if (mapId) void pushToServer(mapId, next);
      else {
        try {
          window.localStorage.setItem(LOCAL_WS_KEY, JSON.stringify(next));
        } catch {
          setSyncNotice("브라우저에 저장하지 못했습니다. 창을 닫기 전에 공유 지도로 저장하세요.");
        }
      }
    },
    [mapId, pushToServer],
  );

  useEffect(() => {
    if (resumeAfterFork.current && mapId && pending.current && !saveError) {
      resumeAfterFork.current = false;
      void pushToServer(mapId, pending.current);
    }
    function warn(event: BeforeUnloadEvent) {
      if (pending.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [mapId, saveError, pushToServer]);

  // Load & poll shared guild map every 10s when mapId is present
  useEffect(() => {
    if (!mapId) return;
    let active = true;
    const load = async () => {
      if (pending.current || dragging.current) return;
      const before = latest.current;
      try {
        const res = await fetch(`/api/avalon-maps/${mapId}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          ok: boolean;
          data?: WorkspaceState & { updatedAt: string };
        };
        if (!active || pending.current || dragging.current || before !== latest.current) return;
        if (!json.ok || !json.data) throw new Error();
        revision.current = json.data.updatedAt;
        latest.current = { ...DEFAULT_STATE, ...json.data };
        setState(latest.current);
        setLoadError(false);
        setMapReady(true);
      } catch {
        if (active) setLoadError(true);
      }
    };
    void load();
    const timer = setInterval(load, 10_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mapId]);

  const appendAudit = (
    prev: WorkspaceState,
    action: string,
    detail: string,
  ): AuditEntry[] => [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      user: scoutNick || "스카우트",
      action,
      detail,
    },
    ...prev.audit.slice(0, 99),
  ];

  // Handle adding a zone clicked from the 400-zone directory
  useEffect(() => {
    if (!externalAddZone || !mapReady) return;
    const z = externalAddZone;
    commitState((prev) => {
      if (prev.nodes.some((n) => n.label === z.name)) return prev;
      const idx = prev.nodes.length;
      const angle = idx * 1.1;
      const r = idx === 0 ? 0 : 120 + (idx % 3) * 55;
      const newNode: PortalNode = {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: z.name,
        kind: "avalon",
        tier: z.tier,
        isHo: z.isHo,
        x: Math.round(380 + Math.cos(angle) * r),
        y: Math.round(220 + Math.sin(angle) * r),
      };
      return {
        ...prev,
        nodes: [...prev.nodes, newNode],
        audit: appendAudit(prev, "구역 추가", `T${z.tier} ${z.name}`),
      };
    });
    onClearExternalAdd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAddZone, mapReady]);

  // Search suggestions for adding/connecting nodes (400 Avalon + 413 Royal/Outlands/Brecilien)
  const targetMatches = useMemo(() => {
    const q = targetQuery.trim().toLowerCase();
    const tokens = q.split(/[\s-]+/).filter(Boolean);

    const roads = ALL_ZONES.filter((z) => {
      if (tokens.length === 0) return false;
      const low = z.name.toLowerCase();
      return tokens.every((t) => low.includes(t));
    })
      .slice(0, 7)
      .map((z) => ({
        label: z.name,
        kind: "avalon" as NodeKind,
        tier: z.tier,
        isHo: z.isHo,
        subLabel: `아발론 T${z.tier}${z.isHo ? " · HO" : ""}`,
      }));

    const worldMatches = WORLD_ZONES.filter((w) => {
      if (tokens.length === 0) return false;
      const hay = `${w.name} ${w.region}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    })
      .slice(0, 8)
      .map((w) => ({
        label: w.name,
        kind: w.kind as NodeKind,
        tier: undefined as number | undefined,
        isHo: false,
        subLabel: w.region,
      }));

    const exits =
      tokens.length === 0
        ? EXIT_PRESETS.map((e) => ({
            label: e.label,
            kind: e.kind,
            tier: undefined as number | undefined,
            isHo: false,
            subLabel: "빠른 출구",
          }))
        : EXIT_PRESETS.filter((e) => e.label.toLowerCase().includes(q)).map(
            (e) => ({
              label: e.label,
              kind: e.kind,
              tier: undefined as number | undefined,
              isHo: false,
              subLabel: "빠른 출구",
            }),
          );

    return [...roads, ...worldMatches, ...exits].slice(0, 14);
  }, [targetQuery]);

  function addOrConnectTarget(target: {
    label: string;
    kind: NodeKind;
    tier?: number;
    isHo?: boolean;
  }) {
    commitState((prev) => {
      let nodes = [...prev.nodes];
      let targetNode = nodes.find((n) => n.label === target.label);

      const fromNode =
        nodes.find((n) => n.id === (branchFromId || selectedNodeId)) ??
        nodes[nodes.length - 1] ??
        null;

      if (!targetNode) {
        const baseX = fromNode ? fromNode.x : 380;
        const baseY = fromNode ? fromNode.y : 220;
        const angle = (nodes.length * 1.25) % (Math.PI * 2);
        const dist = fromNode ? 155 : 0;
        targetNode = {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: target.label,
          kind: target.kind,
          tier: target.tier,
          isHo: target.isHo,
          x: Math.max(70, Math.min(710, Math.round(baseX + Math.cos(angle) * dist))),
          y: Math.max(50, Math.min(390, Math.round(baseY + Math.sin(angle) * dist))),
        };
        nodes = [...nodes, targetNode];
      }

      const edges = [...prev.edges];
      let auditDetail = target.label;

      if (fromNode && fromNode.id !== targetNode.id) {
        const newEdge: PortalEdge = {
          id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          from: fromNode.id,
          to: targetNode.id,
          size: portalSize,
          expiresAtMs: Date.now() + portalHours * 3_600_000,
          note: portalNote.trim() || undefined,
          createdBy: scoutNick || "스카우트",
        };
        edges.push(newEdge);
        auditDetail = `${fromNode.label} ↔ ${targetNode.label} (${portalSize}, +${portalHours}h)`;
      }

      return {
        ...prev,
        nodes,
        edges,
        audit: appendAudit(
          prev,
          fromNode ? "포탈 연결" : "구역 추가",
          auditDetail,
        ),
      };
    });

    setTargetQuery("");
    setPortalNote("");
  }

  function extendEdge(edgeId: string, addMinutes: number) {
    commitState((prev) => ({
      ...prev,
      edges: prev.edges.map((e) =>
        e.id === edgeId
          ? {
              ...e,
              expiresAtMs: Math.max(Date.now(), e.expiresAtMs) + addMinutes * 60_000,
              closed: false,
            }
          : e,
      ),
      audit: appendAudit(prev, "타이머 연장", `+${addMinutes}분`),
    }));
  }

  function toggleEdgeClosed(edgeId: string) {
    commitState((prev) => ({
      ...prev,
      edges: prev.edges.map((e) =>
        e.id === edgeId ? { ...e, closed: !e.closed } : e,
      ),
      audit: appendAudit(prev, "포탈 상태 변경", edgeId),
    }));
  }

  function deleteEdgeToTrash(edgeId: string) {
    commitState((prev) => {
      const target = prev.edges.find((e) => e.id === edgeId);
      if (!target) return prev;
      return {
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
        trash: [target, ...prev.trash.slice(0, 49)],
        audit: appendAudit(prev, "포탈 삭제", "휴지통으로 이동"),
      };
    });
  }

  function restoreFromTrash(edgeId: string) {
    commitState((prev) => {
      const target = prev.trash.find((e) => e.id === edgeId);
      if (!target) return prev;
      return {
        ...prev,
        edges: [...prev.edges, target],
        trash: prev.trash.filter((e) => e.id !== edgeId),
        audit: appendAudit(prev, "포탈 복구", "휴지통에서 복원"),
      };
    });
  }

  function deleteNode(nodeId: string) {
    commitState((prev) => {
      const n = prev.nodes.find((x) => x.id === nodeId);
      const removedEdges = prev.edges.filter(
        (e) => e.from === nodeId || e.to === nodeId,
      );
      return {
        ...prev,
        nodes: prev.nodes.filter((x) => x.id !== nodeId),
        edges: prev.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
        trash: [...removedEdges, ...prev.trash].slice(0, 50),
        audit: appendAudit(prev, "구역 삭제", n?.label ?? nodeId),
      };
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  }

  async function copyMapText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setManualCopy("");
      return true;
    } catch {
      setManualCopy(text);
      return false;
    }
  }

  const creating = useRef(false);
  async function handleCreateSharedMap() {
    if (creating.current) return;
    creating.current = true;
    setSyncNotice(null);
    try {
      const res = await fetch("/api/avalon-maps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });
      const json = (await res.json()) as { ok: boolean; data?: { id: string; updatedAt: string } };
      if (!json.ok || !json.data) {
        setSyncNotice("공유 맵 생성에 실패했습니다.");
        return;
      }
      const newId = json.data.id;
      clearDraft();
      setSaveStatus("저장 완료");
      revision.current = json.data.updatedAt;
      pending.current = null;
      setSaveError("");
      setMapId(newId);
      if (latest.current !== state) {
        resumeAfterFork.current = true;
        pending.current = latest.current;
      }
      onShared(newId);
      const shareUrl = `${window.location.origin}/avalon?map=${newId}`;
      window.history.replaceState(null, "", `/avalon?map=${newId}`);
      if (!(await copyMapText(shareUrl))) {
        setSyncNotice("길드 공유 맵을 생성했습니다.");
        return;
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
      setSyncNotice("길드 공유 맵이 생성되고 링크가 복사되었습니다! (10초마다 자동 동기화)");
    } catch {
      setSyncNotice("네트워크 오류로 공유 맵을 생성하지 못했습니다.");
    } finally {
      creating.current = false;
    }
  }

  async function handleCopyShareLink() {
    if (!mapId) {
      await handleCreateSharedMap();
      return;
    }
    const shareUrl = `${window.location.origin}/avalon?map=${mapId}`;
    if (!(await copyMapText(shareUrl))) return;
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  const nodeMap = useMemo(
    () => new Map(state.nodes.map((n) => [n.id, n])),
    [state.nodes],
  );

  const discordSummaryText = useMemo(() => {
    const activeEdges = state.edges.filter(
      (e) => !e.closed && e.expiresAtMs > nowMs,
    );
    if (activeEdges.length === 0) return "";
    return activeEdges
      .map((e) => {
        const a = nodeMap.get(e.from)?.label ?? "?";
        const b = nodeMap.get(e.to)?.label ?? "?";
        const ts = Math.floor(e.expiresAtMs / 1000);
        const note = e.note ? ` · _${e.note}_` : "";
        return `• **${a}** ↔ **${b}** (${e.size} · <t:${ts}:R>${note})`;
      })
      .join("\n");
  }, [state.edges, nodeMap, nowMs]);

  async function handleCopyDiscord() {
    if (!discordSummaryText) return;
    if (!(await copyMapText(discordSummaryText))) return;
    setCopiedDiscord(true);
    setTimeout(() => setCopiedDiscord(false), 2500);
  }

  async function handleSendWebhook() {
    if (!webhookUrl.trim() || !discordSummaryText) return;
    setSendingWebhook(true);
    setSyncNotice(null);
    try {
      const res = await fetch("/api/avalon-maps/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: webhookUrl.trim(),
          title: `🧭 ${state.name} (${state.edges.length}개 포탈)`,
          content: discordSummaryText,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message: string };
      };
      setSyncNotice(
        json.ok
          ? "길드 디스코드 채널로 현재 아발론 포탈 경로를 전송했습니다!"
          : (json.error?.message ?? "디스코드 전송에 실패했습니다."),
      );
    } catch {
      setSyncNotice("네트워크 오류로 디스코드 전송에 실패했습니다.");
    } finally {
      setSendingWebhook(false);
    }
  }

  // Way Out BFS for selected node
  const wayOut = useMemo(() => {
    if (!selectedNodeId) return null;
    return findWayOut(selectedNodeId, state.nodes, state.edges, nowMs);
  }, [selectedNodeId, state.nodes, state.edges, nowMs]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const connectedEdges = useMemo(
    () =>
      selectedNodeId
        ? state.edges.filter(
            (e) => e.from === selectedNodeId || e.to === selectedNodeId,
          )
        : [],
    [selectedNodeId, state.edges],
  );

  // SVG Pointer Dragging
  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingId || !svgRef.current) return;
    const matrix = svgRef.current.querySelector("g")?.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const x = Math.max(68, Math.min(712, point.x));
    const y = Math.max(40, Math.min(400, point.y));
    const prev = latest.current;
    latest.current = {
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === draggingId ? { ...n, x: Math.round(x), y: Math.round(y) } : n,
      ),
    };
    setState(latest.current);
  }

  function handleSvgPointerUp() {
    if (!dragging.current) return;
    dragging.current = false;
    setDraggingId(null);
    commitState(prev => prev);
  }

  if (!mapReady) {
    return (
      <p role="status" className="panel-surface p-4 text-sm">
        {loadError ? "공유 지도를 불러오지 못했습니다. 주소를 확인하세요. 10초마다 다시 시도합니다." : "공유 지도를 불러오는 중…"}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Workspace Header + Guild Sync Controls */}
      <div className="panel-surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/game-assets/avalon/avalon_chest.webp"
            alt="아발론 맵"
            className="size-7 rounded-md border border-obsidian-700 bg-obsidian-950 object-contain"
          />
          <span className="text-sm font-extrabold text-slate-100">
            {state.name}
          </span>
          {mapId ? (
            <span className="badge-jade">길드 공유 중 (#{mapId.slice(0, 6)})</span>
          ) : (
            <span className="badge-slate">개인 로컬 맵</span>
          )}
          {mapId && <span role="status" className="text-xs text-slate-300">{saveStatus}</span>}
          {state.anchorZone && (
            <span className="inline-flex items-center gap-1 rounded bg-amberforge-500/15 px-2 py-0.5 text-[11px] font-bold text-amberforge-300">
              <Anchor size={11} />홈: {state.anchorZone}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            {copiedLink ? <Check size={14} /> : <Share2 size={14} />}
            {copiedLink
              ? "공유 링크 복사됨!"
              : mapId
                ? "길드 공유 링크 복사"
                : "길드 공유 맵 생성"}
          </button>

          <button
            type="button"
            onClick={handleCopyDiscord}
            disabled={!discordSummaryText}
            className="inline-flex items-center gap-1 rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amberforge-400 disabled:opacity-40"
          >
            {copiedDiscord ? <Check size={13} /> : <Copy size={13} />}
            {copiedDiscord ? "복사됨!" : "디스코드 복사"}
          </button>

          {webhookUrl.trim() && (
            <button
              type="button"
              onClick={handleSendWebhook}
              disabled={sendingWebhook || !discordSummaryText}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-40"
            >
              <Send size={13} />
              {sendingWebhook ? "전송 중..." : "디스코드 푸시"}
            </button>
          )}
        </div>
      </div>

      {loadError && <p role="alert" className="text-sm text-amberforge-300">공유 지도 동기화가 지연되고 있습니다.</p>}
      {manualCopy && (
        <label className="block text-sm text-amberforge-300">
          자동 복사가 차단됐습니다. 아래 내용을 직접 복사하세요.
          <textarea
            aria-label="직접 복사할 내용"
            className="mt-2 block w-full rounded-lg bg-obsidian-950 p-3 text-slate-200"
            value={manualCopy}
            onFocus={(e) => e.target.select()}
            readOnly
          />
        </label>
      )}
      {saveError && (
        <div role="alert" className="space-y-2 p-3 text-sm text-amber-300">
          <p>{saveError} 공유 원본에는 반영되지 않았습니다. 새 지도로 저장하면 별도 링크가 생성됩니다.</p>
          <button type="button" className="btn-forge" onClick={handleCreateSharedMap}>새 공유 지도로 저장</button>
          <button type="button" className="ml-3 underline" onClick={() => {
            if (window.confirm("저장하지 않은 변경 사항을 버리고 다시 불러올까요?")) { clearDraft(); pending.current = null; window.location.reload(); }
          }}>변경 취소 후 다시 불러오기</button>
        </div>
      )}
      {syncNotice && (
        <p className="rounded-lg border border-amberforge-500/35 bg-amberforge-500/10 px-3.5 py-2 text-xs text-amberforge-300">
          {syncNotice}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            { id: "graph", label: "그래프 보기", icon: Network },
            {
              id: "list",
              label: `포탈 목록 (${state.edges.length})`,
              icon: List,
            },
            {
              id: "trash",
              label: `휴지통 (${state.trash.length})`,
              icon: Trash2,
            },
            { id: "settings", label: "설정 · 활동 기록", icon: Settings },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-xs font-bold transition ${
                subTab === t.id
                  ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                  : "border-obsidian-700 bg-obsidian-950 text-slate-300 hover:border-obsidian-500"
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Quick Portal Add / Branch Bar */}
      {(subTab === "graph" || subTab === "list") && (
        <section className="panel-surface space-y-3 p-4">
          <div className="grid gap-2.5 lg:grid-cols-12">
            <select
              aria-label="출발 구역"
              value={branchFromId || selectedNodeId || ""}
              onChange={(e) => setBranchFromId(e.target.value)}
              className="rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 lg:col-span-3"
            >
              <option value="">
                {state.nodes.length === 0
                  ? "첫 구역 추가 (시작점)"
                  : "마지막 구역에서 연결"}
              </option>
              {state.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  출발: {n.label}
                </option>
              ))}
            </select>

            <div className="relative lg:col-span-4">
              <input
                type="search"
                value={targetQuery}
                onChange={(e) => setTargetQuery(e.target.value)}
                aria-label="연결할 구역 검색"
                placeholder="연결할 구역 검색 (예: ce av)"
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amberforge-400 focus:outline-none"
              />
              {targetQuery.trim() && !targetMatches.length && (
                <p role="status" className="mt-1 text-xs text-amberforge-300">일치하는 구역이 없습니다.</p>
              )}
              {targetQuery.trim() && targetMatches.length > 0 && (
                <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-obsidian-700 bg-obsidian-950 shadow-xl">
                  {targetMatches.map((m) => (
                    <button
                      key={`${m.kind}-${m.label}`}
                      type="button"
                      onClick={() => addOrConnectTarget(m)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-200 hover:bg-obsidian-800"
                    >
                      <span className="truncate font-semibold">
                        {m.tier ? `T${m.tier} ` : ""}
                        {m.label}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {m.subLabel} ·{" "}
                        <b className="text-amberforge-400">+ 연결</b>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 lg:col-span-2">
              {(["2인", "7인", "20인"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPortalSize(sz)}
                  className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
                    portalSize === sz
                      ? "border-amberforge-400 bg-amberforge-500/20 text-amberforge-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 lg:col-span-3">
              {[1, 2, 4, 6].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setPortalHours(h)}
                  className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
                    portalHours === h
                      ? "border-sky-400 bg-sky-500/20 text-sky-300"
                      : "border-obsidian-700 bg-obsidian-950 text-slate-400"
                  }`}
                >
                  +{h}h
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span>빠른 출구 연결:</span>
            {EXIT_PRESETS.slice(0, 6).map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => addOrConnectTarget(ex)}
                className="rounded border border-obsidian-800 bg-obsidian-950 px-2 py-0.5 text-slate-300 hover:border-sky-400 hover:text-sky-300"
              >
                + {ex.label.replace(" (왕실)", "")}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* GRAPH VIEW */}
      {subTab === "graph" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="panel-surface relative overflow-hidden p-3 lg:col-span-8">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                노드를 드래그해 배치하고, 클릭하면 <strong>최단 탈출 경로(Way Out)</strong>와 타이머 편집이 열립니다.
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="축소"
                  onClick={() => setZoom((z) => Math.max(0.7, z - 0.15))}
                  className="rounded border border-obsidian-700 p-2.5 hover:text-slate-100"
                >
                  <ZoomOut size={13} />
                </button>
                <button type="button" aria-label="배율 초기화" className="min-h-10 w-12 text-amberforge-300" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
                <button
                  type="button"
                  aria-label="확대"
                  onClick={() => setZoom((z) => Math.min(1.5, z + 0.15))}
                  className="rounded border border-obsidian-700 p-2.5 hover:text-slate-100"
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>

            {state.nodes.length === 0 ? (
              <div className="grid h-[380px] place-items-center rounded-xl border border-dashed border-obsidian-700 bg-obsidian-950/60 p-6 text-center">
                <div className="space-y-2">
                  <Network className="mx-auto h-8 w-8 text-amberforge-400/60" />
                  <p className="text-sm font-bold text-slate-200">
                    아직 매핑된 아발론 구역이 없습니다
                  </p>
                  <p className="text-xs text-slate-400">
                    위 검색창에서 구역을 찾거나 구역 도감에서 ‘그래프 추가’를 누르세요.
                  </p>
                </div>
              </div>
            ) : (
              <svg
                ref={svgRef}
                viewBox="0 0 780 440"
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerCancel={handleSvgPointerUp}
                onPointerLeave={handleSvgPointerUp}
                className="aspect-[780/440] w-full select-none rounded-xl border border-obsidian-800 bg-obsidian-950"
              >
                <g
                  transform={`translate(${390 * (1 - zoom)}, ${220 * (1 - zoom)}) scale(${zoom})`}
                >
                  {/* Official Avalon Parchment Backdrop */}
                  <image
                    href="/game-assets/avalon/parchment_avalon.webp"
                    x="0"
                    y="0"
                    width="780"
                    height="440"
                    preserveAspectRatio="xMidYMid slice"
                    opacity="0.14"
                  />

                  {/* Edges */}
                  {state.edges.map((e) => {
                    const a = nodeMap.get(e.from);
                    const b = nodeMap.get(e.to);
                    if (!a || !b) return null;
                    const isWayOut = wayOut?.edgeIds.includes(e.id);
                    const stroke = isWayOut
                      ? "#34d399"
                      : edgeStrokeColor(e, nowMs);
                    const mx = (a.x + b.x) / 2;
                    const my = (a.y + b.y) / 2;
                    return (
                      <g key={e.id}>
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={stroke}
                          strokeWidth={isWayOut ? 4 : 2.2}
                          strokeDasharray={e.closed ? "5 5" : undefined}
                        />
                        <rect
                          x={mx - 44}
                          y={my - 11}
                          width={88}
                          height={20}
                          rx={6}
                          fill="#0b0f19"
                          stroke={stroke}
                          strokeWidth="1"
                        />
                        <text
                          x={mx}
                          y={my + 3}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill="#f8fafc"
                        >
                          {e.closed
                            ? "닫힘"
                            : `${fmtLiveTimer(e.expiresAtMs, nowMs)} · ${e.size}`}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {state.nodes.map((n) => {
                    const style = nodeFill(n.kind);
                    const isSelected = selectedNodeId === n.id;
                    const isWayOut = wayOut?.nodeIds.includes(n.id);
                    const isAnchor = state.anchorZone === n.label;
                    return (
                      <g
                        key={n.id}
                        transform={`translate(${n.x}, ${n.y})`}
                        onPointerDown={(ev) => {
                          ev.stopPropagation();
                          setSelectedNodeId(n.id);
                          setBranchFromId(n.id);
                          dragging.current = true;
                          setDraggingId(n.id);
                        }}
                        className="touch-none cursor-grab active:cursor-grabbing"
                      >
                        <rect
                          x={-68}
                          y={-22}
                          width={136}
                          height={44}
                          rx={10}
                          fill={style.fill}
                          stroke={
                            isSelected
                              ? "#fbbf24"
                              : isWayOut
                                ? "#34d399"
                                : style.stroke
                          }
                          strokeWidth={isSelected || isWayOut ? 2.8 : 1.5}
                        />
                        <text
                          x={0}
                          y={-5}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill={style.stroke}
                        >
                          {isAnchor ? "⚓ 홈 · " : ""}
                          {n.tier ? `T${n.tier} ` : ""}
                          {n.isHo ? "HO " : ""}
                          {style.badge}
                        </text>
                        <text
                          x={0}
                          y={11}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="700"
                          fill="#f8fafc"
                        >
                          {n.label.length > 18
                            ? n.label.slice(0, 17) + "…"
                            : n.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </svg>
            )}
          </div>

          {/* Side Node Inspector Drawer */}
          <aside className="panel-surface space-y-4 p-4 lg:col-span-4">
            {!selectedNode ? (
              <div className="py-12 text-center text-xs text-slate-400">
                그래프에서 구역 노드를 클릭하면 탈출 최단 경로(Way Out), 포탈
                타이머 빠른 연장, 홈 구역 지정 등을 할 수 있습니다.
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-obsidian-800 pb-3">
                  <div>
                    <p className="text-[11px] font-bold text-amberforge-400">
                      {selectedNode.tier ? `T${selectedNode.tier} ` : ""}
                      {nodeFill(selectedNode.kind).badge}
                    </p>
                    <h3 className="text-base font-extrabold text-slate-50">
                      {selectedNode.label}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="선택 해제"
                    onClick={() => setSelectedNodeId(null)}
                    className="rounded p-1 text-slate-500 hover:text-slate-200"
                  >
                    <X size={14} />
                  </button>
                </div>

                {/* Way Out Shortest Path */}
                {selectedNode.kind === "avalon" && (
                  <div className="rounded-xl border border-jade-500/30 bg-jade-500/10 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-bold text-jade-300">
                      <Navigation size={13} />
                      최단 탈출 경로 (Way Out)
                    </p>
                    {wayOut ? (
                      <p className="mt-1.5 leading-relaxed text-slate-200">
                        <strong>{wayOut.nodeIds.length - 1}홉</strong> →{" "}
                        {wayOut.nodeIds
                          .map((id) => nodeMap.get(id)?.label ?? "?")
                          .join(" → ")}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-400">
                        연결된 왕실/블랙존/브레실리엔 출구가 아직 없습니다.
                      </p>
                    )}
                  </div>
                )}

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      commitState((prev) => ({
                        ...prev,
                        anchorZone:
                          prev.anchorZone === selectedNode.label
                            ? null
                            : selectedNode.label,
                        audit: appendAudit(
                          prev,
                          "홈(Anchor) 지정",
                          selectedNode.label,
                        ),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amberforge-500/40 bg-amberforge-500/10 px-2.5 py-1.5 font-semibold text-amberforge-300"
                  >
                    <Anchor size={12} />
                    {state.anchorZone === selectedNode.label
                      ? "홈 해제"
                      : "홈(Anchor) 지정"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNode(selectedNode.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-2.5 py-1.5 font-semibold text-crimson-300"
                  >
                    <Trash2 size={12} />
                    구역 삭제
                  </button>
                </div>

                {/* Connected Edges */}
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <GitBranch size={13} className="text-amberforge-400" />
                    연결된 포탈 ({connectedEdges.length})
                  </p>
                  {connectedEdges.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      연결된 포탈이 없습니다. 상단 검색창에서 분기 연결하세요.
                    </p>
                  ) : (
                    connectedEdges.map((e) => {
                      const otherId =
                        e.from === selectedNode.id ? e.to : e.from;
                      const other = nodeMap.get(otherId);
                      return (
                        <div
                          key={e.id}
                          className="space-y-2 rounded-lg border border-obsidian-800 bg-obsidian-950 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-bold text-slate-100">
                              ↔ {other?.label ?? "?"}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-amberforge-300">
                              {e.closed
                                ? "닫힘"
                                : fmtLiveTimer(e.expiresAtMs, nowMs)}{" "}
                              ({e.size})
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {[30, 60, 120].map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => extendEdge(e.id, m)}
                                className="rounded border border-obsidian-700 bg-obsidian-900 px-2 py-0.5 text-[10px] text-slate-300 hover:border-amberforge-400"
                              >
                                +{m >= 60 ? `${m / 60}h` : `${m}m`}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => toggleEdgeClosed(e.id)}
                              className="rounded border border-obsidian-700 bg-obsidian-900 px-2 py-0.5 text-[10px] text-slate-300"
                            >
                              {e.closed ? "열기" : "닫힘 표시"}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteEdgeToTrash(e.id)}
                              className="ml-auto text-slate-500 hover:text-crimson-400"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* LIST VIEW */}
      {subTab === "list" && (
        <section className="panel-surface overflow-x-auto p-4">
          {state.edges.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              활성화된 포탈 연결이 없습니다.
            </p>
          ) : (
            <table className="market-table w-full text-left text-xs">
              <thead>
                <tr className="border-b border-obsidian-700 text-slate-400">
                  <th className="py-2 pr-3">연결 구간</th>
                  <th className="py-2 pr-3">크기</th>
                  <th className="py-2 pr-3">남은 시간</th>
                  <th className="py-2 pr-3">등록자</th>
                  <th className="py-2 text-right">작업</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-800 tabular-nums">
                {[...state.edges]
                  .sort((a, b) => a.expiresAtMs - b.expiresAtMs)
                  .map((e) => (
                    <tr key={e.id} className="hover:bg-obsidian-900/50">
                      <td data-label="연결 구간" className="py-2.5 pr-3 font-bold text-slate-100">
                        {nodeMap.get(e.from)?.label ?? "?"} ↔{" "}
                        {nodeMap.get(e.to)?.label ?? "?"}
                      </td>
                      <td data-label="크기" className="py-2.5 pr-3 text-sky-300">{e.size}</td>
                      <td data-label="남은 시간" className="py-2.5 pr-3">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-amberforge-300">
                          <Clock size={11} />
                          {e.closed
                            ? "닫힘"
                            : fmtLiveTimer(e.expiresAtMs, nowMs)}
                        </span>
                      </td>
                      <td data-label="등록자" className="py-2.5 pr-3 text-slate-400">
                        {e.createdBy}
                      </td>
                      <td data-label="작업" className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => extendEdge(e.id, 60)}
                            className="min-h-9 rounded border border-obsidian-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-amberforge-400"
                          >
                            +1h
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEdgeToTrash(e.id)}
                            className="min-h-9 rounded border border-obsidian-700 px-2 py-0.5 text-[11px] text-crimson-300 hover:border-crimson-400"
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* TRASH VIEW */}
      {subTab === "trash" && (
        <section className="panel-surface space-y-3 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-300">
              삭제된 포탈 기록 (1클릭 복구 가능)
            </p>
            {state.trash.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  commitState((prev) => ({ ...prev, trash: [] }))
                }
                className="text-xs text-crimson-300 hover:underline"
              >
                휴지통 비우기
              </button>
            )}
          </div>
          {state.trash.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              휴지통이 비어 있습니다.
            </p>
          ) : (
            <div className="divide-y divide-obsidian-800 text-xs">
              {state.trash.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <span className="text-slate-300">
                    {nodeMap.get(e.from)?.label ?? e.from} ↔{" "}
                    {nodeMap.get(e.to)?.label ?? e.to} ({e.size})
                  </span>
                  <button
                    type="button"
                    onClick={() => restoreFromTrash(e.id)}
                    className="inline-flex items-center gap-1 rounded border border-jade-500/40 bg-jade-500/10 px-2.5 py-1 font-semibold text-jade-300"
                  >
                    <RotateCcw size={12} />
                    복구
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SETTINGS & AUDIT LOG */}
      {subTab === "settings" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="panel-surface space-y-4 p-5 lg:col-span-5">
            <h3 className="text-sm font-extrabold text-slate-100">
              맵 · 길드 디스코드 웹훅 설정
            </h3>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">맵 이름</span>
              <input
                type="text"
                value={state.name}
                onChange={(e) =>
                  commitState((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">내 스카우트 닉네임 (활동 기록용)</span>
              <input
                type="text"
                value={scoutNick}
                onChange={(e) => setScoutNick(e.target.value)}
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">
                Discord Webhook URL (브라우저에만 저장)
              </span>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://discord.com/api/webhooks/..."
                className="w-full rounded-lg border border-obsidian-700 bg-obsidian-950 px-3 py-2 text-slate-100"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSendWebhook}
                disabled={!webhookUrl.trim() || !discordSummaryText || sendingWebhook}
                className="btn-forge inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-40"
              >
                <Send size={13} />
                현재 경로 디스코드 전송 테스트
              </button>
              <button
                type="button"
                onClick={() => {
                  commitState(() => ({
                    ...DEFAULT_STATE,
                    name: state.name,
                  }));
                  setSelectedNodeId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-crimson-500/40 bg-crimson-500/10 px-3 py-2 text-xs font-semibold text-crimson-300"
              >
                <Plus className="rotate-45" size={13} />
                맵 전체 초기화
              </button>
            </div>
          </section>

          <section className="panel-surface space-y-3 p-5 lg:col-span-7">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-100">
              <History size={15} className="text-amberforge-400" />
              활동 기록 (Audit Log · 최근 {state.audit.length}건)
            </h3>
            {state.audit.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                아직 기록된 활동이 없습니다.
              </p>
            ) : (
              <div className="max-h-72 divide-y divide-obsidian-800 overflow-y-auto text-xs">
                {state.audit.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div>
                      <span className="font-bold text-amberforge-300">
                        [{a.action}]
                      </span>{" "}
                      <span className="text-slate-200">{a.detail}</span>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {a.user} ·{" "}
                      {new Date(a.at).toLocaleTimeString("ko-KR", {
                        timeZone: "Asia/Seoul",
                        hour12: false,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
