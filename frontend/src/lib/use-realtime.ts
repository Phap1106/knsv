'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_BASE } from './http';

interface UseDealRoomRealtimeOptions {
  roomCode?: string | null;
  slug?: string | null;
  viewerRole: 'OWNER' | 'CLIENT';
  viewerName: string;
  onDealEvent: () => void;
}

export function useDealRoomRealtime({
  roomCode,
  slug,
  viewerRole,
  viewerName,
  onDealEvent,
}: UseDealRoomRealtimeOptions) {
  const socketRef = useRef<Socket | null>(null);
  const onEventRef = useRef(onDealEvent);
  onEventRef.current = onDealEvent;

  const [typingNotice, setTypingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    const counterpartRole = viewerRole === 'OWNER' ? 'CLIENT' : 'OWNER';
    const defaultLabel = viewerRole === 'OWNER' ? 'Khách hàng' : 'Chủ phòng';

    socket.on('connect', () => {
      socket.emit('JOIN_DEAL_ROOM', { roomCode, slug: slug || undefined });
    });

    socket.on('DEAL_EVENT', () => {
      onEventRef.current();
    });

    socket.on('ROOM_TYPING', (payload: any) => {
      if (payload?.senderRole !== counterpartRole) return;
      if (payload?.isTyping) {
        setTypingNotice(`${payload.senderName || defaultLabel} đang soạn tin...`);
      } else {
        setTypingNotice(null);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomCode, slug, viewerRole]);

  const emitTyping = useCallback(
    (isTyping: boolean) => {
      if (!socketRef.current || !roomCode) return;
      socketRef.current.emit('ROOM_TYPING', {
        roomCode,
        senderRole: viewerRole,
        senderName: viewerName,
        isTyping,
      });
    },
    [roomCode, viewerRole, viewerName],
  );

  return { typingNotice, emitTyping };
}

export function useUserAccountRealtime(
  userId: string | undefined | null,
  onSubscriptionUpgraded: (evt: any) => void,
) {
  const handlerRef = useRef(onSubscriptionUpgraded);
  handlerRef.current = onSubscriptionUpgraded;

  useEffect(() => {
    if (!userId) return;
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      socket.emit('JOIN_DEAL_ROOM', { userId });
    });

    socket.on('USER_EVENT', (evt: any) => {
      if (evt?.eventType === 'SUBSCRIPTION_UPGRADED') {
        handlerRef.current(evt);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [userId]);
}
