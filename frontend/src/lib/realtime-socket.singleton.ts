'use client';

import { io, Socket } from 'socket.io-client';
import { API_BASE } from './http';

let sharedSocket: Socket | null = null;
let subscriberCount = 0;
let disconnectTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Singleton Socket.io duy nhất cho toàn bộ ứng dụng (tránh mở 3 kết nối WebSocket trùng lặp gây tốn CPU/RAM & lag UI).
 */
export function acquireSharedSocket(): Socket {
  if (disconnectTimer) {
    clearTimeout(disconnectTimer);
    disconnectTimer = null;
  }
  subscriberCount += 1;

  if (!sharedSocket) {
    sharedSocket = io(API_BASE, {
      transports: ['websocket'],
      upgrade: false,
      withCredentials: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 6000,
    });
  } else if (!sharedSocket.connected && !sharedSocket.active) {
    sharedSocket.connect();
  }

  return sharedSocket;
}

export function releaseSharedSocket() {
  subscriberCount = Math.max(0, subscriberCount - 1);
  if (subscriberCount === 0 && sharedSocket) {
    disconnectTimer = setTimeout(() => {
      if (subscriberCount === 0 && sharedSocket) {
        sharedSocket.disconnect();
        sharedSocket = null;
      }
    }, 2500);
  }
}
