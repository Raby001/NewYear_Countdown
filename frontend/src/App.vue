<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import CountdownUnit from './components/CountdownUnit.vue';
import FireworksCanvas from './components/FireworksCanvas.vue';
import WishesWall from './components/WishesWall.vue';
import WorldMidnightStrip from './components/WorldMidnightStrip.vue';
import {
  breakDownMilliseconds,
  cheerWish,
  createWish,
  fetchCountdown,
  fetchWishes,
  fetchWorldZones,
  subscribeCountdownStream,
  subscribeWishesStream,
} from './services/api';
import type {
  CountdownSnapshot,
  Wish,
  WishCategory,
  WorldZoneSnapshot,
} from './types/countdown';

const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const TIMEZONE_OPTIONS = Array.from(
  new Set([
    detectedTimezone,
    'Asia/Phnom_Penh',
    'UTC',
    'Pacific/Auckland',
    'Australia/Sydney',
    'Asia/Tokyo',
    'Asia/Singapore',
    'Asia/Dubai',
    'Europe/Paris',
    'Europe/London',
    'America/New_York',
    'America/Los_Angeles',
  ]),
);

const selectedTimezone = ref(detectedTimezone);
const snapshot = ref<CountdownSnapshot | null>(null);
const worldZones = ref<WorldZoneSnapshot[]>([]);
const wishes = ref<Wish[]>([]);
const categories = ref<WishCategory[]>([
  'Dream',
  'Health',
  'Career',
  'Travel',
  'Learning',
  'Kindness',
]);

const clockOffsetMs = ref(0);
const currentNowMs = ref(Date.now());
const backendConnected = ref(false);
const previewCelebration = ref(false);
const wishSubmitting = ref(false);
const wishError = ref<string | null>(null);

const fireworksRef = ref<InstanceType<typeof FireworksCanvas> | null>(null);

let tickInterval: number | null = null;
let worldRefreshInterval: number | null = null;
let countdownSource: EventSource | null = null;
let wishesSource: EventSource | null = null;

function computeLocalFallback(tz: string, nowMs: number): CountdownSnapshot {
  const getParts = (ms: number) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(ms));
    const map = new Map<string, number>();
    for (const p of parts) {
      if (p.type !== 'literal') map.set(p.type, Number(p.value));
    }
    return {
      year: map.get('year') ?? new Date(ms).getUTCFullYear(),
      month: map.get('month') ?? 1,
      day: map.get('day') ?? 1,
      hour: map.get('hour') ?? 0,
      minute: map.get('minute') ?? 0,
      second: map.get('second') ?? 0,
    };
  };

  const toUtcNewYear = (year: number) => {
    const guess = Date.UTC(year, 0, 1, 0, 0, 0);
    let candidate = guess;
    for (let i = 0; i < 2; i++) {
      const z = getParts(candidate);
      const asUtc = Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second);
      candidate -= asUtc - guess;
    }
    return candidate;
  };

  const nowParts = getParts(nowMs);
  const currentStart = toUtcNewYear(nowParts.year);
  const targetYear = nowParts.year + 1;
  const targetMs = toUtcNewYear(targetYear);
  const remainingMs = Math.max(0, targetMs - nowMs);
  const yearProgressPercent = Math.min(
    100,
    Number((((nowMs - currentStart) / Math.max(1, targetMs - currentStart)) * 100).toFixed(4)),
  );
  const isNewYearDay = nowParts.month === 1 && nowParts.day === 1;

  return {
    timezone: tz,
    targetYear,
    serverTimeMs: nowMs,
    serverTimeIso: new Date(nowMs).toISOString(),
    targetTimeMs: targetMs,
    targetTimeIso: new Date(targetMs).toISOString(),
    remaining: breakDownMilliseconds(remainingMs),
    yearProgressPercent,
    isNewYearDay,
    celebratedYear: isNewYearDay ? nowParts.year : null,
  };
}

const activeSnapshot = computed<CountdownSnapshot>(() => {
  if (snapshot.value && snapshot.value.timezone === selectedTimezone.value) {
    const remainingMs = Math.max(0, snapshot.value.targetTimeMs - currentNowMs.value);
    return {
      ...snapshot.value,
      remaining: breakDownMilliseconds(remainingMs),
    };
  }
  return computeLocalFallback(selectedTimezone.value, currentNowMs.value);
});

const isMidnightReached = computed(() => activeSnapshot.value.remaining.totalMilliseconds === 0);
const isCelebrating = computed(
  () => previewCelebration.value || isMidnightReached.value || activeSnapshot.value.isNewYearDay,
);

const displayCelebratedYear = computed(
  () => activeSnapshot.value.celebratedYear ?? activeSnapshot.value.targetYear,
);

const formattedLocalTarget = computed(() => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: selectedTimezone.value,
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(activeSnapshot.value.targetTimeMs));
  } catch {
    return activeSnapshot.value.targetTimeIso;
  }
});

const formattedCurrentClock = computed(() => {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: selectedTimezone.value,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(currentNowMs.value));
  } catch {
    return '';
  }
});

function applyServerSnapshot(data: CountdownSnapshot) {
  clockOffsetMs.value = data.serverTimeMs - Date.now();
  currentNowMs.value = Date.now() + clockOffsetMs.value;
  snapshot.value = data;
  backendConnected.value = true;
}

async function loadCountdownAndWorld(tz: string) {
  try {
    const [cd, world] = await Promise.all([fetchCountdown(tz), fetchWorldZones(tz)]);
    applyServerSnapshot(cd);
    worldZones.value = world.zones;
  } catch {
    backendConnected.value = false;
    snapshot.value = computeLocalFallback(tz, Date.now());
  }
}

function reconnectCountdownStream(tz: string) {
  countdownSource?.close();
  try {
    countdownSource = subscribeCountdownStream(
      tz,
      (data) => applyServerSnapshot(data),
      () => {
        backendConnected.value = false;
      },
    );
  } catch {
    // Ignore if EventSource unavailable
  }
}

async function loadWishes() {
  try {
    const data = await fetchWishes();
    categories.value = data.categories;
    wishes.value = data.wishes;
    backendConnected.value = true;
  } catch {
    backendConnected.value = false;
  }
}

async function handleCreateWish(payload: {
  author: string;
  message: string;
  category: WishCategory;
}) {
  wishSubmitting.value = true;
  wishError.value = null;
  try {
    const created = await createWish(payload);
    if (!wishes.value.some((w) => w.id === created.id)) {
      wishes.value.unshift(created);
    }
    fireworksRef.value?.triggerBurst();
  } catch (err) {
    wishError.value = err instanceof Error ? err.message : 'Unable to submit wish';
  } finally {
    wishSubmitting.value = false;
  }
}

async function handleCheerWish(id: string) {
  try {
    const updated = await cheerWish(id);
    const idx = wishes.value.findIndex((w) => w.id === id);
    if (idx !== -1) {
      wishes.value[idx] = updated;
    }
  } catch {
    // Ignore transient errors
  }
}

function handleSkyClick(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  if (target?.closest('button, input, select, textarea, a, form')) return;
  fireworksRef.value?.triggerBurst(event.clientX, event.clientY);
}

watch(selectedTimezone, async (tz) => {
  await loadCountdownAndWorld(tz);
  reconnectCountdownStream(tz);
});

watch(isMidnightReached, (reached, prevReached) => {
  if (reached && !prevReached) {
    loadCountdownAndWorld(selectedTimezone.value);
  }
});

onMounted(async () => {
  await Promise.all([loadCountdownAndWorld(selectedTimezone.value), loadWishes()]);
  reconnectCountdownStream(selectedTimezone.value);

  try {
    wishesSource = subscribeWishesStream(
      (created) => {
        if (!wishes.value.some((w) => w.id === created.id)) {
          wishes.value.unshift(created);
        }
      },
      (cheered) => {
        const idx = wishes.value.findIndex((w) => w.id === cheered.id);
        if (idx !== -1) {
          wishes.value[idx] = cheered;
        }
      },
    );
  } catch {
    // Ignore if SSE unavailable
  }

  tickInterval = window.setInterval(() => {
    currentNowMs.value = Date.now() + clockOffsetMs.value;
  }, 250);

  worldRefreshInterval = window.setInterval(() => {
    fetchWorldZones(selectedTimezone.value)
      .then((res) => {
        worldZones.value = res.zones;
      })
      .catch(() => {});
  }, 15000);
});

onUnmounted(() => {
  if (tickInterval !== null) clearInterval(tickInterval);
  if (worldRefreshInterval !== null) clearInterval(worldRefreshInterval);
  countdownSource?.close();
  wishesSource?.close();
});
</script>

<template>
  <div class="app-shell" @click="handleSkyClick">
    <FireworksCanvas ref="fireworksRef" :celebrating="isCelebrating" />

    <div class="aurora-glow" aria-hidden="true" />

    <main class="container">
      <header class="topbar">
        <div class="brand">
          <span class="brand__mark" aria-hidden="true">✦</span>
          <div>
            <span class="brand__title">New Year Eve</span>
            <span class="brand__sub">Clock: {{ formattedCurrentClock }}</span>
          </div>
        </div>

        <div class="topbar__controls">
          <label class="tz-select-wrap">
            <span class="sr-only">Select timezone</span>
            <select v-model="selectedTimezone" class="tz-select">
              <option v-for="tz in TIMEZONE_OPTIONS" :key="tz" :value="tz">
                {{ tz.replace('_', ' ') }}
              </option>
            </select>
          </label>

          <button
            type="button"
            class="celebrate-btn"
            :class="{ 'is-active': previewCelebration }"
            @click="previewCelebration = !previewCelebration"
          >
            {{ previewCelebration ? 'End Preview' : 'Preview Midnight' }}
          </button>
        </div>
      </header>

      <section class="hero" aria-label="New Year Countdown">
        <div class="year-pill">
          <span class="year-pill__dot" />
          <span>
            {{
              isCelebrating
                ? `Happy New Year ${displayCelebratedYear}`
                : `Counting down to ${activeSnapshot.targetYear}`
            }}
          </span>
        </div>

        <h1 class="hero-title">
          <template v-if="isCelebrating">
            Welcome to <em>{{ displayCelebratedYear }}</em>
          </template>
          <template v-else>
            Midnight in <em>{{ selectedTimezone.split('/').pop()?.replace('_', ' ') }}</em>
          </template>
        </h1>

        <p class="hero-subtitle">
          <template v-if="isCelebrating">
            The clock has struck twelve. Click anywhere in the night sky to launch fireworks.
          </template>
          <template v-else>
            Target midnight: {{ formattedLocalTarget }}
          </template>
        </p>

        <div class="countdown-grid">
          <CountdownUnit :value="activeSnapshot.remaining.days" label="Days" />
          <CountdownUnit :value="activeSnapshot.remaining.hours" label="Hours" />
          <CountdownUnit :value="activeSnapshot.remaining.minutes" label="Minutes" />
          <CountdownUnit :value="activeSnapshot.remaining.seconds" label="Seconds" accent />
        </div>

        <div class="progress-panel">
          <div class="progress-panel__labels">
            <span>Year {{ activeSnapshot.targetYear - 1 }} Progress</span>
            <span class="mono">{{ activeSnapshot.yearProgressPercent.toFixed(4) }}%</span>
          </div>
          <div class="progress-track" role="progressbar" :aria-valuenow="activeSnapshot.yearProgressPercent" aria-valuemin="0" aria-valuemax="100">
            <div
              class="progress-fill"
              :style="{ width: `${Math.min(100, activeSnapshot.yearProgressPercent)}%` }"
            />
          </div>
        </div>
      </section>

      <WorldMidnightStrip
        v-if="worldZones.length > 0"
        :zones="worldZones"
        :active-timezone="selectedTimezone"
        @select-timezone="selectedTimezone = $event"
      />

      <WishesWall
        :wishes="wishes"
        :categories="categories"
        :target-year="activeSnapshot.targetYear"
        :backend-connected="backendConnected"
        :submitting="wishSubmitting"
        :error-message="wishError"
        @submit-wish="handleCreateWish"
        @cheer-wish="handleCheerWish"
      />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  min-height: 100vh;
}

.aurora-glow {
  position: fixed;
  inset: -25% auto auto 50%;
  width: min(920px, 120vw);
  height: 520px;
  transform: translateX(-50%);
  background: radial-gradient(
    ellipse at center,
    rgba(244, 208, 111, 0.14) 0%,
    rgba(56, 189, 248, 0.08) 45%,
    transparent 75%
  );
  filter: blur(40px);
  pointer-events: none;
  z-index: 0;
}

.container {
  position: relative;
  z-index: 1;
  max-width: 1080px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-radius: 1rem;
  background: rgba(12, 18, 40, 0.6);
  border: 1px solid rgba(154, 167, 199, 0.15);
  backdrop-filter: blur(16px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.brand__mark {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.75rem;
  background: rgba(244, 208, 111, 0.14);
  border: 1px solid rgba(244, 208, 111, 0.35);
  color: var(--gold-primary);
  font-size: 1.1rem;
}

.brand__title {
  display: block;
  font-weight: 700;
  font-size: 0.95rem;
  letter-spacing: 0.02em;
}

.brand__sub {
  display: block;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--muted);
}

.topbar__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.tz-select {
  padding: 0.5rem 0.85rem;
  border-radius: 0.7rem;
  border: 1px solid rgba(154, 167, 199, 0.25);
  background: rgba(5, 7, 17, 0.75);
  color: var(--ivory);
  font-size: 0.84rem;
  cursor: pointer;
}

.celebrate-btn {
  cursor: pointer;
  padding: 0.52rem 0.95rem;
  border-radius: 0.7rem;
  border: 1px solid rgba(244, 208, 111, 0.4);
  background: rgba(244, 208, 111, 0.12);
  color: var(--gold-primary);
  font-size: 0.84rem;
  font-weight: 600;
  transition: all 0.2s ease;
}

.celebrate-btn:hover,
.celebrate-btn.is-active {
  background: var(--gold-primary);
  color: #0b1024;
}

.hero {
  text-align: center;
  padding: 3.5rem 0 1.25rem;
}

.year-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.42rem 0.95rem;
  border-radius: 999px;
  background: rgba(244, 208, 111, 0.1);
  border: 1px solid rgba(244, 208, 111, 0.3);
  color: var(--gold-primary);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.year-pill__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--gold-primary);
  box-shadow: 0 0 10px var(--gold-primary);
}

.hero-title {
  margin: 1.15rem 0 0.65rem;
  font-family: var(--font-display);
  font-size: clamp(2.8rem, 7vw, 5.2rem);
  font-weight: 400;
  line-height: 1.03;
  letter-spacing: -0.01em;
}

.hero-title em {
  font-style: italic;
  color: var(--gold-primary);
}

.hero-subtitle {
  margin: 0 auto 2.35rem;
  max-width: 600px;
  font-size: 0.98rem;
  color: var(--muted);
}

.countdown-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.1rem;
  max-width: 820px;
  margin: 0 auto;
}

@media (max-width: 640px) {
  .countdown-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }
}

.progress-panel {
  max-width: 620px;
  margin: 2rem auto 0;
  padding: 1rem 1.2rem;
  border-radius: 1rem;
  background: rgba(16, 23, 48, 0.45);
  border: 1px solid rgba(154, 167, 199, 0.14);
}

.progress-panel__labels {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: var(--muted);
  margin-bottom: 0.55rem;
}

.progress-panel__labels .mono {
  font-family: var(--font-mono);
  color: var(--gold-primary);
}

.progress-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gold-deep), var(--gold-primary), #fff2c2);
  transition: width 0.5s ease;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
