from faster_whisper import WhisperModel
import time
import numpy as np

model_name = 'tiny'
model = WhisperModel(model_name, device='cpu', compute_type='int8')

TARGET_SR = 16000

async def transcribe_audio(audio_bytes: bytes):
	# Convert bytes to float32 array normalized to [-1, 1]
	audio_array = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
	
	audio_array = audio_array - np.mean(audio_array)
	
	# Normalize audio level (RMS normalization)
	rms = np.sqrt(np.mean(audio_array**2))
	if rms > 0:
		audio_array = audio_array / rms * 0.1
	
	start = time.time()

	segments, _ = model.transcribe(
		audio_array, 
		beam_size=5,
		language='en',
		vad_filter=True,
		vad_parameters=dict(min_silence_duration_ms=500)
	)
	
	text = ' '.join([segment.text for segment in segments if segment.text])
	
	processing_time = time.time() - start
	return text.strip(), processing_time