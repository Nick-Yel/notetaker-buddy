import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

// Singleton socket — re-created when the token changes
let _socket = null
let _currentToken = null

function getSocket() {
  const token = localStorage.getItem('token')

  // If token changed (login/logout), tear down and reconnect
  if (_socket && token !== _currentToken) {
    _socket.disconnect()
    _socket = null
  }

  if (!_socket && token) {
    _currentToken = token
    _socket = io('http://localhost:3002', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      autoConnect: true
    })

    _socket.on('connect', () => console.log('[socket] connected', _socket.id))
    _socket.on('disconnect', (reason) => console.log('[socket] disconnected', reason))
    _socket.on('connect_error', (err) => console.warn('[socket] connect_error', err.message))
  }

  return _socket
}

/** Main hook — returns socket instance + connection status */
export function useSocket() {
  const [connected, setConnected] = useState(false)
  const socket = getSocket()

  useEffect(() => {
    if (!socket) return
    setConnected(socket.connected)
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
    }
  }, [socket])

  return { socket, connected }
}

/** Subscribe to a socket event — auto-unsubscribes on unmount */
export function useSocketEvent(event, handler) {
  const socket = getSocket()
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    if (!socket) return
    const cb = (...args) => handlerRef.current(...args)
    socket.on(event, cb)
    return () => socket.off(event, cb)
  }, [event, socket])
}

/** Join a user-scoped date room for targeted diary/AI events */
export function useDateRoom(date) {
  const socket = getSocket()

  useEffect(() => {
    if (!date || !socket) return
    socket.emit('join:date', date)
    return () => socket.emit('leave:date', date)
  }, [date, socket])
}

export default getSocket
