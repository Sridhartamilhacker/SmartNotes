export interface HealthResponse {
  status: string;
  db?: string;
  timestamp?: string;
}

export interface HealthCheckResult {
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  data: HealthResponse | null;
  error: string | null;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/** Calls GET /api/health and measures client round-trip latency. */
export async function checkBackendHealth(): Promise<HealthCheckResult> {
  const startedAt = performance.now();
  try {
    const response = await fetch(`${API_BASE}/api/health`, {
      headers: { Accept: 'application/json' },
    });
    const latencyMs = Math.round(performance.now() - startedAt);

    if (!response.ok) {
      return {
        ok: false,
        httpStatus: response.status,
        latencyMs,
        data: null,
        error: `Backend responded with HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as HealthResponse;
    return {
      ok: data.status?.toUpperCase() === 'UP',
      httpStatus: response.status,
      latencyMs,
      data,
      error: null,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      ok: false,
      httpStatus: null,
      latencyMs,
      data: null,
      error: err instanceof Error ? err.message : 'Unable to reach /api/health',
    };
  }
}
