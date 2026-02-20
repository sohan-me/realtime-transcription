'use client'

import { useState, useRef, useEffect } from 'react'

interface Message {
  type: 'session_id' | 'partial' | 'final'
  session_id?: string
  text?: string
  transcript?: string
  word_count?: number
  duration_seconds?: number
  status?: string
}

export default function Home() {
  const [isRecording, setIsRecording] = useState(false)
  const [partialText, setPartialText] = useState('')
  const [finalText, setFinalText] = useState('')
  const [wordCount, setWordCount] = useState(0)
  const [duration, setDuration] = useState(0)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const isRecordingRef = useRef<boolean>(false)
  const sessionIdRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  const startRecording = async () => {
    try {
      setError(null)
      setPartialText('')
      setFinalText('')
      setWordCount(0)
      setDuration(0)
      sessionIdRef.current = null // Reset session ID ref
      
      // Close any existing WebSocket connection
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        } 
      })
      streamRef.current = stream

      // Create audio context for processing
      const audioContext = new AudioContext({ sampleRate: 16000 })
      audioContextRef.current = audioContext

      // Create audio source and processor
      const source = audioContext.createMediaStreamSource(stream)
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      // Connect to WebSocket
      const ws = new WebSocket('ws://localhost:8000/transcript')
      wsRef.current = ws

      ws.onopen = () => {
        setIsConnected(true)
        setIsRecording(true)
        isRecordingRef.current = true
        
        // Start processing audio
        processor.onaudioprocess = (e) => {
          if (ws.readyState === WebSocket.OPEN) {
            const inputData = e.inputBuffer.getChannelData(0)
            
            // Convert Float32Array to Int16Array (PCM 16-bit)
            const int16Array = new Int16Array(inputData.length)
            for (let i = 0; i < inputData.length; i++) {
              // Clamp and convert to 16-bit integer
              const s = Math.max(-1, Math.min(1, inputData[i]))
              int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
            }
            // Send as binary data
            ws.send(int16Array.buffer)
          }
        }
        
        // Create a gain node with 0 gain to avoid feedback
        const gainNode = audioContext.createGain()
        gainNode.gain.value = 0
        source.connect(processor)
        processor.connect(gainNode)
        gainNode.connect(audioContext.destination)
      }

      ws.onmessage = (event) => {
        try {
          const message: Message = JSON.parse(event.data)
          
          if (message.type === 'session_id') {
            const newSessionId = message.session_id || null
            setSessionId(newSessionId)
            sessionIdRef.current = newSessionId
          } else if (message.type === 'partial') {
            // Validate session_id matches current session (use ref for immediate access)
            const currentSessionId = sessionIdRef.current
            if (!message.session_id || message.session_id === currentSessionId || !currentSessionId) {
              setPartialText(message.text || '')
            }
          } else if (message.type === 'final') {
            // Validate session_id matches current session (use ref for immediate access)
            const currentSessionId = sessionIdRef.current
            if (!message.session_id || message.session_id === currentSessionId || !currentSessionId) {
              // WebSocket sent final transcription - use it directly
              console.log('Received final message:', message.transcript)
              setFinalText(message.transcript || '')
              setWordCount(message.word_count || 0)
              setDuration(message.duration_seconds || 0)
              setPartialText('') // Clear partial text when final is received
              setIsRecording(false)
              isRecordingRef.current = false
              setIsConnected(false)
              
              // Clean up audio resources immediately
              if (audioContextRef.current) {
                audioContextRef.current.close()
              }
              if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop())
              }
              
              // Close WebSocket after receiving final message
              setTimeout(() => {
                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.close()
                }
              }, 100)
            } else {
              console.warn('Received final message for different session, ignoring')
            }
          }
        } catch (err) {
          console.error('Error parsing message:', err)
        }
      }

      ws.onerror = (err) => {
        console.error('WebSocket error:', err)
        setError('WebSocket connection error')
        setIsConnected(false)
        setIsRecording(false)
        stopRecording()
      }

      ws.onclose = () => {
        setIsConnected(false)
        setIsRecording(false)
        isRecordingRef.current = false
        
        // If we didn't receive final message, wait a bit then fetch from API
        // The backend processes and saves to DB when connection closes
        const currentSessionId = sessionIdRef.current
        if (currentSessionId && !finalText) {
          // Wait for backend to finish processing (timeout 5s + processing ~1s)
          setTimeout(async () => {
            // Double-check we still don't have final text
            if (!finalText && sessionIdRef.current === currentSessionId) {
              try {
                const response = await fetch(`http://localhost:8000/sessions/${currentSessionId}`)
                if (response.ok) {
                  const data = await response.json()
                  if (data.transcript && data.id === currentSessionId && !finalText) {
                    setFinalText(data.transcript)
                    setWordCount(data.word_count || 0)
                    setDuration(data.duration_seconds || 0)
                    setPartialText('')
                  }
                }
              } catch (err) {
                console.error('Error fetching final transcript:', err)
                // Fallback to partial text if available
                if (partialText && !finalText && sessionIdRef.current === currentSessionId) {
                  setFinalText(partialText)
                  const words = partialText.split(/\s+/).filter(w => w.length > 0)
                  setWordCount(words.length)
                  setPartialText('')
                }
              }
            }
          }, 7000) // Wait 7 seconds: backend timeout (5s) + processing (1s) + buffer (1s)
        }
      }

    } catch (err) {
      console.error('Error starting recording:', err)
      setError('Failed to access microphone. Please check permissions.')
      setIsRecording(false)
    }
  }

  const stopRecording = () => {
    // Stop audio processing but DON'T close WebSocket yet
    // We need to keep it open to receive the final message
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    
    // Clean up audio resources
    if (audioContextRef.current) {
      audioContextRef.current.close()
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
    }
    
    // DON'T close WebSocket - keep it open to receive final message
    // The backend will timeout after 5 seconds of no audio, process, and send final
    // The WebSocket will be closed when:
    // 1. Final message is received (closes in final message handler)
    // 2. Backend closes connection (triggers onclose handler)
  }

  const handleStop = () => {
    isRecordingRef.current = false
    setIsRecording(false)
    stopRecording()
  }

  return (
    <main className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-4xl">
        <h1 className="text-4xl font-bold text-white mb-2 text-center">
          Realtime Voice Transcriber
        </h1>
        <p className="text-gray-400 text-center mb-8">
          Speak into your microphone to see real-time transcription
        </p>

        {/* Connection Status */}
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-gray-500'}`}></div>
          <span className="text-sm text-gray-400">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
          {sessionId && (
            <span className="text-xs text-gray-500 ml-4">
              Session: {sessionId.substring(0, 8)}...
            </span>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-900/50 border border-red-700 rounded-lg text-red-200">
            {error}
          </div>
        )}

        {/* Control Buttons */}
        <div className="flex justify-center gap-4 mb-8">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-lg transition-colors duration-200 flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" />
              </svg>
              Start Recording
            </button>
          ) : (
            <button
              onClick={handleStop}
              className="px-8 py-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg shadow-lg transition-colors duration-200 flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" />
              </svg>
              Stop Recording
            </button>
          )}
        </div>

        {/* Live Transcription Display - Similar to image */}
        {isRecording && (
          <div className="mb-6">
            {/* Main transcription area - white background like image */}
            <div className="bg-white rounded-lg p-6 shadow-lg min-h-[200px]">
              {partialText ? (
                <p className="text-lg text-gray-800 leading-relaxed whitespace-pre-wrap">
                  {partialText}
                </p>
              ) : (
                <div className="flex items-center justify-center py-12">
                  <p className="text-gray-400 italic text-lg">Listening...</p>
                </div>
              )}
            </div>
            
            {/* Status indicator below - "Listening..." */}
            <div className="mt-4 flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-gray-400 italic">Listening...</span>
            </div>
          </div>
        )}

        {/* Final Transcription */}
        {finalText && (
          <div className="p-6 bg-gray-800 rounded-lg border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">
                Final Transcription
              </h2>
              <div className="flex gap-4 text-sm text-gray-400">
                <span>Words: <span className="text-white font-semibold">{wordCount}</span></span>
                <span>Duration: <span className="text-white font-semibold">{duration.toFixed(2)}s</span></span>
              </div>
            </div>
            <p className="text-lg text-white leading-relaxed whitespace-pre-wrap">
              {finalText}
            </p>
          </div>
        )}

        {/* Empty State */}
        {!partialText && !finalText && !isRecording && (
          <div className="text-center py-12 text-gray-500">
            <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <p>Click "Start Recording" to begin transcription</p>
          </div>
        )}
      </div>
    </main>
  )
}

