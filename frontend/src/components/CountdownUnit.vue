<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  value: number;
  label: string;
  accent?: boolean;
  minDigits?: number;
}>();

const formatted = computed(() => String(props.value).padStart(props.minDigits ?? 2, '0'));
</script>

<template>
  <div class="unit-card" :class="{ 'unit-card--accent': accent }">
    <div class="unit-card__shine" aria-hidden="true" />
    <span class="unit-card__value">{{ formatted }}</span>
    <span class="unit-card__label">{{ label }}</span>
  </div>
</template>

<style scoped>
.unit-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.65rem 1.1rem 1.35rem;
  border-radius: 1.25rem;
  background: var(--surface-glass);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(18px);
  box-shadow:
    0 20px 45px -20px rgba(0, 0, 0, 0.7),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  transition:
    transform 0.25s ease,
    border-color 0.25s ease,
    box-shadow 0.25s ease;
}

.unit-card:hover {
  transform: translateY(-3px);
  border-color: var(--border-glow);
}

.unit-card--accent {
  border-color: rgba(244, 208, 111, 0.36);
  background: linear-gradient(165deg, rgba(244, 208, 111, 0.12), rgba(16, 23, 48, 0.72));
}

.unit-card__shine {
  position: absolute;
  inset: 0 0 auto 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(244, 208, 111, 0.5), transparent);
}

.unit-card__value {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: clamp(2.6rem, 6vw, 4.75rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  background: linear-gradient(180deg, #fffdf7 20%, #f4d06f 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.unit-card__label {
  margin-top: 0.7rem;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--muted);
}
</style>
