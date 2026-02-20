import asyncio
from typing import Dict, Optional
from fastapi import WebSocket


class SessionManager:
	
	def __init__(self):
		self.active_sessions: Dict[str, Dict] = {}
		self.lock = asyncio.Lock()


	async def add_session(self, session_id: str, websocket: WebSocket):
		async with self.lock:
			self.active_sessions[session_id] = {
				'websocket': websocket,
				'text_block': [],
				'total_processing_time': 0.0
			}


	async def get_session(self, session_id: str) -> Optional[Dict]:
		async with self.lock:
			return self.active_sessions.get(session_id)


	async def remove_session(self, session_id: str):
		async with self.lock:
			if session_id in self.active_sessions:
				del self.active_sessions[session_id]


	async def update_partial_transcription(self, session_id: str, text: str, processing_time: float):
		async with self.lock:
			if session_id in self.active_sessions:
				session = self.active_sessions.get(session_id)
				if not session:
					return 

				if text.strip():
					session['text_block'].append(text)
				session['total_processing_time'] += processing_time


	async def get_final_text(self, session_id: str) -> str:
		async with self.lock:
			session = self.active_sessions.get(session_id)
			if session and session.get('text_block'):
				return ' '.join(session['text_block'])
			return ''




manager = SessionManager()