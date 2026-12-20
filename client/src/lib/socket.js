import { io } from 'socket.io-client';

let socket;

export function getSocket() {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_API_URL, {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      transports: ['websocket', 'polling'],
      withCredentials: true,
      timeout: 10000,
    });
  }
  return socket;
}

export function getPlayerToken() {
  if (typeof window === 'undefined') return '';
  let token = window.localStorage.getItem('quiz_player_token');
  if (!token) {
    token = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem('quiz_player_token', token);
  }
  return token;
}
