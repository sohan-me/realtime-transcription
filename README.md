# Realtime Voice Transcriber

A real-time voice-to-text transcription application. Speak into your microphone and see live transcription appear instantly.

## Features

- 🎤 Real-time microphone audio capture
- 🔄 WebSocket streaming for low latency
- 📝 Live transcription updates
- ✅ Final results with word count and duration

## Quick Start

### Using Docker (Recommended)

1. **Start all services**:
```bash
docker-compose up --build -d
```

2. **Access the application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Docs: http://localhost:8000/docs

3. **View logs**:
```bash
docker-compose logs -f
```

4. **Stop services**:
```bash
docker-compose down
```

### Local Development

#### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:3000

## Usage

1. Open the frontend in your browser
2. Click "Start Recording"
3. Grant microphone permissions
4. Speak into your microphone
5. Watch live transcription appear
6. Click "Stop Recording" to see final results

## API Endpoints

### WebSocket: Real-time Transcription

**Endpoint**: `ws://localhost:8000/transcript`

**How it works**:
1. Connect to WebSocket
2. Receive session ID
3. Send audio chunks (PCM 16-bit, 16kHz, mono)
4. Receive partial transcriptions
5. Receive final transcription on disconnect

**Message Types**:
- `session_id`: Initial message with session UUID
- `partial`: Live transcription updates
- `final`: Complete transcription with stats

### REST API

**Get all completed sessions**:
```bash
curl http://localhost:8000/sessions
```

**Get specific session**:
```bash
curl http://localhost:8000/sessions/{session_id}
```

## Architecture

```
Browser → WebSocket → Backend → Faster Whisper → Database
         (Audio)              (Transcription)   (Storage)
```

- **Frontend**: Next.js app that captures audio and streams via WebSocket
- **Backend**: FastAPI server handling WebSocket connections and transcription
- **Database**: PostgreSQL storing completed sessions
- **Model**: Faster Whisper (tiny model) for speech-to-text

## Database Schema

**TranscriptionSession** table:
- `id` (UUID): Unique session identifier
- `transcript` (TEXT): Final transcription text
- `duration_seconds` (FLOAT): Processing duration
- `word_count` (INTEGER): Number of words
- `status` (VARCHAR): active/completed/failed
- `started_at` (TIMESTAMP): Session start time
- `ended_at` (TIMESTAMP): Session end time

## Configuration

### Audio Format
- Format: PCM 16-bit
- Sample Rate: 16kHz
- Channels: Mono

### WebSocket URL
The frontend automatically detects the WebSocket URL based on your current host. For custom configuration, edit `frontend/app/page.tsx`.

## Limitations

- Sequential audio processing (can be parallelized for better performance)
- Single model instance (may bottleneck with many concurrent sessions)
- No authentication (anyone can access sessions via UUID)
- Memory-based active sessions (lost on server restart)

## Troubleshooting

**Microphone not working?**
- Check browser permissions
- Ensure microphone is not used by another app

**WebSocket connection failed?**
- Verify backend is running on port 8000
- Check firewall settings

**No transcription appearing?**
- Check browser console for errors
- Verify backend logs for processing errors
- Ensure audio format is correct (PCM 16-bit)

## Future Improvements

- Parallel audio processing
- User authentication
- Multiple language support
- Better error recovery
- Session persistence
- Audio quality enhancement
