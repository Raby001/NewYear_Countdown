<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps<{
  celebrating: boolean;
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
}

interface Rocket {
  x: number;
  y: number;
  targetY: number;
  vy: number;
  color: string;
}

const PALETTE = ['#f4d06f', '#ffe8a3', '#fb7185', '#38bdf8', '#4ade80', '#c084fc'];

let rafId = 0;
let stars: Star[] = [];
let particles: Particle[] = [];
let rockets: Rocket[] = [];
let width = 0;
let height = 0;
let lastAutoLaunch = 0;

function seedStars() {
  const count = Math.min(160, Math.floor((width * height) / 9000));
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.5 + 0.4,
    alpha: Math.random() * 0.6 + 0.25,
    twinkleSpeed: Math.random() * 0.02 + 0.005,
    phase: Math.random() * Math.PI * 2,
  }));
}

function explode(x: number, y: number, baseColor?: string) {
  const color = baseColor ?? PALETTE[Math.floor(Math.random() * PALETTE.length)];
  const count = 56;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
    const speed = Math.random() * 4.4 + 1.4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      alpha: 1,
      decay: Math.random() * 0.015 + 0.012,
      color: i % 5 === 0 ? '#ffffff' : color,
      size: Math.random() * 2.2 + 1.2,
    });
  }
}

function launchRocket(x?: number) {
  if (!width || !height) return;
  rockets.push({
    x: x ?? Math.random() * width * 0.76 + width * 0.12,
    y: height + 10,
    targetY: Math.random() * height * 0.42 + height * 0.12,
    vy: -(Math.random() * 3.5 + 7.5),
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
  });
}

function triggerVolley() {
  launchRocket(width * 0.24);
  launchRocket(width * 0.5);
  launchRocket(width * 0.76);
}

defineExpose({
  triggerBurst: (clientX?: number, clientY?: number) => {
    if (typeof clientX === 'number' && typeof clientY === 'number') {
      explode(clientX, clientY);
    } else {
      triggerVolley();
    }
  },
});

function resize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  seedStars();
}

function frame(now: number) {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  ctx.clearRect(0, 0, width, height);

  // Subtle starfield
  for (const s of stars) {
    s.phase += s.twinkleSpeed;
    const opacity = s.alpha * (0.65 + 0.35 * Math.sin(s.phase));
    ctx.fillStyle = `rgba(248, 244, 236, ${opacity.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (props.celebrating && now - lastAutoLaunch > 780) {
    lastAutoLaunch = now;
    launchRocket();
  }

  // Update rockets
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.y += r.vy;
    r.vy *= 0.985;

    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (r.y <= r.targetY || r.vy > -1.5) {
      explode(r.x, r.y, r.color);
      rockets.splice(i, 1);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.048; // gentle gravity
    p.vx *= 0.985;
    p.alpha -= p.decay;

    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  rafId = requestAnimationFrame(frame);
}

watch(
  () => props.celebrating,
  (isCelebrating) => {
    if (isCelebrating) {
      triggerVolley();
    }
  },
);

onMounted(() => {
  resize();
  window.addEventListener('resize', resize);
  rafId = requestAnimationFrame(frame);
});

onUnmounted(() => {
  cancelAnimationFrame(rafId);
  window.removeEventListener('resize', resize);
});
</script>

<template>
  <canvas ref="canvasRef" class="sky-canvas" aria-hidden="true" />
</template>

<style scoped>
.sky-canvas {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
</style>
