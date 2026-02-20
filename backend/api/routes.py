from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status, HTTPException
from .session_manager import manager
from .models import TranscriptionSession, STATUS
from .schemas import TranscriptionSessionResponse
from services.wishper_service import transcribe_audio
import time, datetime, asyncio, json
from uuid import uuid4
from typing import List



router = APIRouter()



# Rest endpoints 
@router.get('/sessions', response_model=List[TranscriptionSessionResponse])
async def get_sessions():
	sessions = await TranscriptionSession.filter(status=STATUS.COMPLETED).all()
	return sessions



@router.get('/sessions/{sessions_id}', response_model=TranscriptionSessionResponse)
async def get_session(sessions_id: str):
	session = await TranscriptionSession.filter(id=sessions_id).first()
	if not session:
		raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='session not found.')

	return session




# Helper for process audio chunk
async def process_audio_chunk(session_id: str, audio_bytes: bytes):
    text, latency = await transcribe_audio(audio_bytes)
    
    await manager.update_partial_transcription(session_id, text, latency)
    
    full_text = await manager.get_final_text(session_id)
    session = await manager.get_session(session_id)
    
    if session:
        try:
            await session['websocket'].send_json({
                "type": "partial",
                "text": full_text,
                "session_id": session_id
            })

        except (WebSocketDisconnect, Exception):
            pass


# Websocket endpoint
@router.websocket('/transcript')
async def session_websocket_endpoint(websocket: WebSocket):
	await websocket.accept()
	session_id = str(uuid4())

	await manager.add_session(session_id, websocket)
	try:
		await websocket.send_json({
			'type': 'session_id',
			'session_id': session_id
		})

	except (WebSocketDisconnect, RuntimeError, ConnectionError, Exception) as e:
		await manager.remove_session(session_id)
		return

	await TranscriptionSession.create(
    	id=session_id,
    	status=STATUS.ACTIVE
	)

	rolling_buffer = b""
	CHUNK_SIZE = 96000

	try:
		while True:
			try:
				message = await asyncio.wait_for(websocket.receive(), timeout=5.0)
			except asyncio.TimeoutError:
				break
			except (WebSocketDisconnect, RuntimeError, ConnectionError):
				break

			if "bytes" not in message:
				continue

			audio_chunk = message['bytes']
			rolling_buffer += audio_chunk

			while len(rolling_buffer) >= CHUNK_SIZE:
				chunk = rolling_buffer[:CHUNK_SIZE]
				rolling_buffer = rolling_buffer[CHUNK_SIZE:]
				
				await process_audio_chunk(session_id, chunk)

	except WebSocketDisconnect:
		pass

	except Exception as e:
		if "receive" not in str(e).lower() and "disconnect" not in str(e).lower():
			print(f'error: {e}')

	finally:
		if len(rolling_buffer) > 0:
			await process_audio_chunk(session_id, rolling_buffer)

		await asyncio.sleep(0.5)

		final_text = await manager.get_final_text(session_id)
		session = await manager.get_session(session_id)

		if session:
			duration = session.get('total_processing_time', 0.0)
			word_count = len(final_text.split()) if final_text else 0

			try:
				await websocket.send_json({
					'type': 'final',
					'session_id': session_id,
					'transcript': final_text,
					'word_count': word_count,
					'duration_seconds': duration,
					'status': STATUS.COMPLETED.value
				})

			except (WebSocketDisconnect, Exception) as e:
				print(f'Could not send final message: {e}')

			await TranscriptionSession.filter(id=session_id).update(
				transcript=final_text,
				duration_seconds=duration,
				word_count=word_count,
				status=STATUS.COMPLETED,
				ended_at=datetime.datetime.now()
			)

		await manager.remove_session(session_id)



