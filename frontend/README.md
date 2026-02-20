# Realtime Voice Transcriber - Frontend

A Next.js frontend application for real-time voice transcription using WebSockets.

## Features

- 🎤 Microphone audio capture through the browser
- 🔄 Real-time audio streaming to backend via WebSockets
- 📝 Live partial transcription display
- ✅ Final transcription with word count and duration
- 🌙 Dark theme UI

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn
- Backend server running on `http://localhost:8000`

### Installation

```bash
cd frontend
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
npm start
```

## Usage

1. Click "Start Recording" to begin
2. Speak into your microphone
3. Watch the live transcription appear in real-time
4. Click "Stop Recording" to finish and see the final transcription with statistics

## Configuration

The WebSocket URL is hardcoded to `ws://localhost:8000/transcript`. To change it, modify the WebSocket connection in `app/page.tsx`.

