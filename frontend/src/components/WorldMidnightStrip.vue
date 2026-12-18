<script setup lang="ts">
import type { WorldZoneSnapshot } from '../types/countdown';

defineProps<{
  zones: WorldZoneSnapshot[];
  activeTimezone: string;
}>();

const emit = defineEmits<{
  selectTimezone: [timezone: string];
}>();

function formatRemainingCompact(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
</script>

<template>
  <section class="world-section" aria-label="Global New Year Wave">
    <div class="section-head">
      <div>
        <p class="eyebrow">Global Midnight Wave</p>
        <h2>Across Timezones</h2>
      </div>
      <p class="section-hint">Select any city to synchronize your countdown to its local midnight.</p>
    </div>

    <div class="zones-grid">
      <button
        v-for="zone in zones"
        :key="zone.id"
        type="button"
        class="zone-card"
        :class="{
          'zone-card--active': zone.timezone === activeTimezone,
          'zone-card--done': zone.hasReachedMidnight,
        }"
        @click="emit('selectTimezone', zone.timezone)"
      >
        <div class="zone-card__top">
          <span class="zone-card__city">{{ zone.city }}</span>
          <span class="zone-card__status" :class="{ 'is-done': zone.hasReachedMidnight }">
            {{ zone.hasReachedMidnight ? `In ${zone.targetYear}` : formatRemainingCompact(zone.remainingMs) }}
          </span>
        </div>
        <div class="zone-card__bottom">
          <span class="zone-card__country">{{ zone.country }}</span>
          <span class="zone-card__time">{{ zone.localTimeFormatted }}</span>
        </div>
      </button>
    </div>
  </section>
</template>

<style scoped>
.world-section {
  margin-top: 3.25rem;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  margin-bottom: 1.25rem;
}

.eyebrow {
  margin: 0 0 0.25rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold-primary);
}

h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.75rem, 3vw, 2.25rem);
  font-weight: 400;
  color: var(--ivory);
}

.section-hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--muted);
}

.zones-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 0.85rem;
}

.zone-card {
  text-align: left;
  cursor: pointer;
  padding: 0.95rem 1.05rem;
  border-radius: 1rem;
  background: var(--surface-glass);
  border: 1px solid rgba(154, 167, 199, 0.16);
  color: var(--ivory);
  backdrop-filter: blur(12px);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.zone-card:hover {
  transform: translateY(-2px);
  border-color: rgba(244, 208, 111, 0.4);
}

.zone-card--active {
  border-color: var(--gold-primary);
  background: rgba(244, 208, 111, 0.12);
}

.zone-card--done {
  border-color: rgba(74, 222, 128, 0.35);
}

.zone-card__top,
.zone-card__bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.zone-card__top {
  margin-bottom: 0.45rem;
}

.zone-card__city {
  font-weight: 600;
  font-size: 0.95rem;
}

.zone-card__status {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  padding: 0.18rem 0.5rem;
  border-radius: 999px;
  background: rgba(244, 208, 111, 0.14);
  color: var(--gold-primary);
}

.zone-card__status.is-done {
  background: rgba(74, 222, 128, 0.16);
  color: var(--emerald);
}

.zone-card__country {
  font-size: 0.78rem;
  color: var(--muted);
}

.zone-card__time {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: rgba(248, 244, 236, 0.75);
}
</style>
