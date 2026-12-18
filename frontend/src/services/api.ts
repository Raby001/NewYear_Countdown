import type {
  CountdownBreakdown,
  CountdownSnapshot,
  Wish,
  WishCategory,
  WishesResponse,
  WorldZoneSnapshot,
} from '../types/countdown';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export function breakDownMilliseconds(totalMs: number): CountdownBreakdown {
  const clamped = Math.max(0, Math.floor(totalMs));
  const totalSeconds = Math.floor(clamped / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    totalMilliseconds: clamped,
  };
}

export async function fetchCountdown(timezone: string): Promise<CountdownSnapshot> {
  const res = await fetch(`${API_BASE}/api/countdown?tz=${encodeURIComponent(timezone)}`);
  if (!res.ok) {
    throw new Error(`Countdown API returned ${res.status}`);
  }
  return res.json();
}

export async function fetchWorldZones(
  timezone: string,
): Promise<{ serverTimeMs: number; zones: WorldZoneSnapshot[] }> {
  const res = await fetch(`${API_BASE}/api/countdown/world?tz=${encodeURIComponent(timezone)}`);
  if (!res.ok) {
    throw new Error(`World zones API returned ${res.status}`);
  }
  return res.json();
}

export async function fetchWishes(): Promise<WishesResponse> {
  const res = await fetch(`${API_BASE}/api/wishes`);
  if (!res.ok) {
    throw new Error(`Wishes API returned ${res.status}`);
  }
  return res.json();
}

export async function createWish(payload: {
  author: string;
  message: string;
  category: WishCategory;
}): Promise<Wish> {
  const res = await fetch(`${API_BASE}/api/wishes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: 'Unable to save wish' }));
    throw new Error(err.message ?? 'Unable to save wish');
  }
  return res.json();
}

export async function cheerWish(id: string): Promise<Wish> {
  const res = await fetch(`${API_BASE}/api/wishes/${encodeURIComponent(id)}/cheer`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Unable to cheer wish');
  }
  return res.json();
}

export function subscribeCountdownStream(
  timezone: string,
  onSync: (snapshot: CountdownSnapshot) => void,
  onError?: () => void,
): EventSource {
  const source = new EventSource(
    `${API_BASE}/api/countdown/stream?tz=${encodeURIComponent(timezone)}`,
  );
  source.addEventListener('sync', (event) => {
    try {
      const data = JSON.parse((event as MessageEvent).data) as CountdownSnapshot;
      onSync(data);
    } catch {
      // Ignore malformed SSE frame
    }
  });
  if (onError) {
    source.onerror = onError;
  }
  return source;
}

export function subscribeWishesStream(
  onCreated: (wish: Wish) => void,
  onCheered: (wish: Wish) => void,
): EventSource {
  const source = new EventSource(`${API_BASE}/api/wishes/stream`);
  source.addEventListener('created', (event) => {
    try {
      onCreated(JSON.parse((event as MessageEvent).data) as Wish);
    } catch {
      // Ignore malformed SSE frame
    }
  });
  source.addEventListener('cheered', (event) => {
    try {
      onCheered(JSON.parse((event as MessageEvent).data) as Wish);
    } catch {
      // Ignore malformed SSE frame
    }
  });
  return source;
}
