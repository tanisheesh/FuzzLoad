import { useCallback, useEffect, useState } from "react";
import {
  createInitialFallbackState,
  evolveClientGP,
  stepClientSimulation,
  type ChaosState,
  type FuzzLoadClusterState,
} from "@/lib/fuzzload-engine";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/$/, "");
const POLL_INTERVAL_MS = 750;
const POLL_TIMEOUT_MS = 650;
const NO_FAULTS: ChaosState = { cpu_spike: false, mem_leak: false, io_lag: false, offline: false };

export type FaultType = keyof ChaosState | "clear_all";

/** Cluster state from the live control plane, or from the in-browser Digital Twin when it is unreachable. */
export function useClusterState() {
  const [state, setState] = useState<FuzzLoadClusterState>(createInitialFallbackState);
  const [backendLive, setBackendLive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const poll = useCallback(async () => {
    if (API_BASE) {
      try {
        const res = await fetch(`${API_BASE}/api/state`, { signal: AbortSignal.timeout(POLL_TIMEOUT_MS) });
        if (res.ok) {
          setState(await res.json());
          setBackendLive(true);
          return;
        }
      } catch {
        // Unreachable or sleeping backend: fall through to the Digital Twin below.
      }
      setBackendLive(false);
    }
    setState((prev) => stepClientSimulation(prev));
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPaused, poll]);

  const sendControl = async (path: string, body: object) => {
    if (!backendLive) return;
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) setState(await res.json());
    } catch {
      setBackendLive(false);
    }
  };

  const setAlgorithm = (algorithm: string) => {
    setState((prev) => stepClientSimulation({ ...prev, algorithm }));
    void sendControl("/api/config/algorithm", { algorithm });
  };

  const setTraffic = (profile: string, baseRps = state.base_rps) => {
    setState((prev) => stepClientSimulation({ ...prev, traffic_profile: profile, base_rps: baseRps }));
    void sendControl("/api/config/traffic", { profile, base_rps: baseRps });
  };

  const toggleChaos = (nodeId: string, faultType: FaultType, enabled: boolean) => {
    setState((prev) =>
      stepClientSimulation({
        ...prev,
        nodes: prev.nodes.map((node) => {
          if (node.node_id !== nodeId) return node;
          const chaos = faultType === "clear_all" ? { ...NO_FAULTS } : { ...node.chaos, [faultType]: enabled };
          return { ...node, chaos };
        }),
      }),
    );
    void sendControl("/api/chaos/inject", { node_id: nodeId, fault_type: faultType, enabled });
  };

  const evolveGP = () => {
    setState((prev) => evolveClientGP(prev, 5));
    void sendControl("/api/gp/evolve", { generations: 5 });
  };

  return {
    state,
    backendLive,
    isPaused,
    togglePause: () => setIsPaused((paused) => !paused),
    setAlgorithm,
    setTraffic,
    toggleChaos,
    evolveGP,
  };
}
