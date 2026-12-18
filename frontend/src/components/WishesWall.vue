<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Wish, WishCategory } from '../types/countdown';

const props = defineProps<{
  wishes: Wish[];
  categories: WishCategory[];
  targetYear: number;
  backendConnected: boolean;
  submitting: boolean;
  errorMessage: string | null;
}>();

const emit = defineEmits<{
  submitWish: [payload: { author: string; message: string; category: WishCategory }];
  cheerWish: [id: string];
}>();

const activeCategory = ref<'All' | WishCategory>('All');
const author = ref('');
const message = ref('');
const selectedCategory = ref<WishCategory>('Dream');

const filteredWishes = computed(() => {
  if (activeCategory.value === 'All') return props.wishes;
  return props.wishes.filter((w) => w.category === activeCategory.value);
});

const canSubmit = computed(
  () =>
    !props.submitting &&
    author.value.trim().length >= 1 &&
    message.value.trim().length >= 3,
);

function handleSubmit() {
  if (!canSubmit.value) return;
  emit('submitWish', {
    author: author.value.trim(),
    message: message.value.trim(),
    category: selectedCategory.value,
  });
  message.value = '';
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}
</script>

<template>
  <section class="wishes-section" aria-label="New Year Wishes Wall">
    <div class="wishes-header">
      <div>
        <p class="eyebrow">Community Capsule</p>
        <h2>{{ targetYear }} Wishes &amp; Resolutions</h2>
      </div>
      <span class="api-pill" :class="{ 'is-online': backendConnected }">
        <span class="dot" />
        {{ backendConnected ? 'NestJS API Live' : 'Offline Mode' }}
      </span>
    </div>

    <div class="wishes-layout">
      <form class="wish-form" @submit.prevent="handleSubmit">
        <h3>Leave a wish for {{ targetYear }}</h3>
        <label class="field">
          <span>Your name</span>
          <input
            v-model="author"
            type="text"
            maxlength="40"
            placeholder="e.g. Sokha"
            required
          />
        </label>

        <label class="field">
          <span>Theme</span>
          <select v-model="selectedCategory">
            <option v-for="cat in categories" :key="cat" :value="cat">
              {{ cat }}
            </option>
          </select>
        </label>

        <label class="field">
          <span>Your wish or resolution</span>
          <textarea
            v-model="message"
            rows="3"
            maxlength="240"
            placeholder="Share a hope, milestone, or toast for the coming year..."
            required
          />
          <small class="char-count">{{ message.length }}/240</small>
        </label>

        <p v-if="errorMessage" class="form-error">{{ errorMessage }}</p>

        <button type="submit" class="submit-btn" :disabled="!canSubmit || !backendConnected">
          {{ submitting ? 'Posting...' : `Seal Wish for ${targetYear}` }}
        </button>
      </form>

      <div class="wishes-feed">
        <div class="filter-row">
          <button
            type="button"
            class="filter-chip"
            :class="{ 'is-active': activeCategory === 'All' }"
            @click="activeCategory = 'All'"
          >
            All ({{ wishes.length }})
          </button>
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            class="filter-chip"
            :class="{ 'is-active': activeCategory === cat }"
            @click="activeCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div v-if="filteredWishes.length === 0" class="empty-state">
          No wishes in this category yet. Be the first to share one!
        </div>

        <div v-else class="wish-cards">
          <article v-for="wish in filteredWishes" :key="wish.id" class="wish-card">
            <div class="wish-card__meta">
              <span class="wish-tag">{{ wish.category }}</span>
              <span class="wish-date">{{ formatDate(wish.createdAt) }}</span>
            </div>
            <p class="wish-card__message">{{ wish.message }}</p>
            <div class="wish-card__footer">
              <span class="wish-author">— {{ wish.author }}</span>
              <button
                type="button"
                class="cheer-btn"
                :disabled="!backendConnected"
                @click="emit('cheerWish', wish.id)"
              >
                <span aria-hidden="true">✦</span>
                <span>{{ wish.cheers }}</span>
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.wishes-section {
  margin-top: 3.5rem;
  padding-bottom: 3rem;
}

.wishes-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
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
}

.api-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: rgba(251, 113, 133, 0.12);
  border: 1px solid rgba(251, 113, 133, 0.3);
  color: #fecdd3;
}

.api-pill.is-online {
  background: rgba(74, 222, 128, 0.1);
  border-color: rgba(74, 222, 128, 0.35);
  color: #bbf7d0;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.wishes-layout {
  display: grid;
  grid-template-columns: minmax(280px, 360px) 1fr;
  gap: 1.5rem;
  align-items: start;
}

@media (max-width: 860px) {
  .wishes-layout {
    grid-template-columns: 1fr;
  }
}

.wish-form {
  padding: 1.5rem;
  border-radius: 1.25rem;
  background: var(--surface-glass-strong);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(18px);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.wish-form h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ivory);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--muted);
}

.field input,
.field select,
.field textarea {
  width: 100%;
  padding: 0.65rem 0.85rem;
  border-radius: 0.75rem;
  border: 1px solid rgba(154, 167, 199, 0.24);
  background: rgba(5, 7, 17, 0.68);
  color: var(--ivory);
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.2s ease;
}

.field input:focus,
.field select:focus,
.field textarea:focus {
  border-color: var(--gold-primary);
}

.field textarea {
  resize: vertical;
  min-height: 82px;
}

.char-count {
  align-self: flex-end;
  font-size: 0.72rem;
  color: var(--muted);
}

.form-error {
  margin: 0;
  font-size: 0.8rem;
  color: var(--rose);
}

.submit-btn {
  cursor: pointer;
  border: none;
  padding: 0.8rem 1.1rem;
  border-radius: 0.85rem;
  font-weight: 700;
  font-size: 0.9rem;
  color: #111524;
  background: linear-gradient(135deg, #ffe8a3, var(--gold-primary));
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
}

.submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 1rem;
}

.filter-chip {
  cursor: pointer;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  border: 1px solid rgba(154, 167, 199, 0.2);
  background: rgba(16, 23, 48, 0.5);
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 600;
  transition: all 0.18s ease;
}

.filter-chip.is-active,
.filter-chip:hover {
  border-color: var(--gold-primary);
  color: var(--gold-primary);
  background: rgba(244, 208, 111, 0.1);
}

.wish-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.95rem;
}

.wish-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 1.15rem;
  border-radius: 1.1rem;
  background: var(--surface-glass);
  border: 1px solid rgba(154, 167, 199, 0.16);
  backdrop-filter: blur(12px);
}

.wish-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.7rem;
}

.wish-tag {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  background: rgba(244, 208, 111, 0.14);
  color: var(--gold-primary);
}

.wish-date {
  font-size: 0.74rem;
  color: var(--muted);
}

.wish-card__message {
  margin: 0 0 1rem;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--ivory);
  word-break: break-word;
}

.wish-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.wish-author {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
}

.cheer-btn {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border-radius: 999px;
  border: 1px solid rgba(244, 208, 111, 0.28);
  background: rgba(244, 208, 111, 0.08);
  color: var(--gold-primary);
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 700;
  transition:
    transform 0.15s ease,
    background 0.15s ease;
}

.cheer-btn:hover:not(:disabled) {
  transform: scale(1.06);
  background: rgba(244, 208, 111, 0.2);
}

.cheer-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  border-radius: 1rem;
  border: 1px dashed rgba(154, 167, 199, 0.25);
  color: var(--muted);
}
</style>
