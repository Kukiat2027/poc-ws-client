import { useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import './App.css'

// const SERVER_URL = 'https://poc-ws-server.onrender.com'
const SERVER_URL = 'http://localhost:3003'

type ChatMessage = {
  id: string
  author: string
  text: string
  self: boolean
  timestamp: number
}

function formatTime(ts: number) {
  const d = new Date(ts)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function App() {
  const [connected, setConnected] = useState(false)
  const [socketId, setSocketId] = useState<string | null>(null)
  const [username, setUsername] = useState<string>(
    () => `user-${Math.floor(Math.random() * 1000)}`,
  )
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const socketRef = useRef<Socket | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    })
    socketRef.current = socket

    const onConnect = () => {
      console.log('Connected to server')
      setConnected(true)
      setSocketId(socket.id ?? null)
    }
    const onDisconnect = () => {
      setConnected(false)
      setSocketId(null)
    }
    const onChatMessage = (payload: {
      id?: string
      author?: string
      text?: string
      timestamp?: number
      from?: string
    }) => {
      const msg: ChatMessage = {
        id:
          payload.id ??
          `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        author: payload.author ?? payload.from ?? 'anonymous',
        text: payload.text ?? '',
        self: payload.from === socket.id,
        timestamp: payload.timestamp ?? Date.now(),
      }
      setMessages((prev) => [...prev, msg])
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('chat message', onChatMessage)
    socket.on('message', onChatMessage)
    socket.on('error', (error) => {
      console.error('Socket error:', error)
    })
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('chat message', onChatMessage)
      socket.off('message', onChatMessage)
      socket.disconnect()
    }
  }, [])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  const statusLabel = useMemo(
    () => (connected ? 'Connected' : 'Disconnected'),
    [connected],
  )

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !socketRef.current) return

    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      author: username || 'anonymous',
      text,
      timestamp: Date.now(),
    }

    socketRef.current.emit('message', payload)

    setMessages((prev) => [
      ...prev,
      { ...payload, self: true },
    ])
    setDraft('')
  }

  return (
    <div className="chat-app">
      <header className="chat-header">
        <div className="chat-title">
          <h1>Socket.IO Chat</h1>
          <span className="chat-server">{SERVER_URL}</span>
        </div>
        <div className={`status ${connected ? 'on' : 'off'}`}>
          <span className="dot" />
          {statusLabel}
          {socketId && <span className="sid">#{socketId}</span>}
        </div>
      </header>

      <div className="username-row">
        <label htmlFor="username">Display name</label>
        <input
          id="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Your name"
        />
      </div>

      <div className="messages" ref={listRef}>
        {messages.length === 0 ? (
          <div className="empty">No messages yet. Say hi!</div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`bubble ${m.self ? 'self' : 'other'}`}
            >
              {!m.self && <div className="author">{m.author}</div>}
              <div className="text">{m.text}</div>
              <div className="time">{formatTime(m.timestamp)}</div>
            </div>
          ))
        )}
      </div>

      <form className="composer" onSubmit={handleSend}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            connected ? 'Type a message…' : 'Waiting for connection…'
          }
          disabled={!connected}
          autoFocus
        />
        <button type="submit" disabled={!connected || !draft.trim()}>
          Send
        </button>
      </form>
    </div>
  )
}

export default App
