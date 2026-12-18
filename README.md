# New Year Countdown Web App

A full-stack New Year countdown web application built with **Vue 3 (Vite + TypeScript)** on the frontend and **NestJS** on the backend.

## Features

- **Server-Synchronized Countdown**: Computes exact local midnight (`Jan 1 00:00:00`) for any IANA timezone via NestJS (`/api/countdown` & SSE `/api/countdown/stream`) with automatic client-side fallback.
- **Global Midnight Wave**: Track major world cities (`/api/countdown/world`) and click any city to switch your countdown to its local midnight.
- **Interactive Fireworks & Midnight Celebration**: Automatic New Year celebration at `00:00:00` and on January 1, plus a **Preview Midnight** button and click-to-launch fireworks on the night sky.
- **New Year Wishes & Resolutions Wall**: Share wishes and cheer others' resolutions (`/api/wishes` & `/api/wishes/stream`), persisted in `backend/data/wishes.json`.

## Running Locally

### 1. Backend (NestJS)

```powershell
cd backend
npm install
npm run start:dev
```

The API listens on `http://localhost:3000`.

### 2. Frontend (Vue 3 + Vite)

```powershell
cd frontend
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:3000`.

## Running Tests

```powershell
cd backend
npm test
```
