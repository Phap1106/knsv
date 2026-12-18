'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Socket } from 'socket.io-client';
import { triggerBotWebAndOsNotification } from './bot-web-alert.util';
import {
  acquireSharedSocket,
  releaseSharedSocket,
} from './realtime-socket.singleton';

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
    const socket = acquireSharedSocket();
    socketRef.current = socket;

    const counterpartRole = viewerRole === 'OWNER' ? 'CLIENT' : 'OWNER';
    const defaultLabel = viewerRole === 'OWNER' ? 'Khách hàng' : 'Chủ phòng';
    let coalesceTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRoomRefresh = () => {
      if (coalesceTimer) clearTimeout(coalesceTimer);
      coalesceTimer = setTimeout(() => {
        coalesceTimer = null;
        onEventRef.current();
      }, 150);
    };

    const resolveActiveView = (): 'CHAT' | 'ROOM' => {
      if (typeof window === 'undefined') return 'ROOM';
      const p = window.location.pathname || '';
      return p.endsWith('/chat') || p.startsWith('/dashboard/messages')
        ? 'CHAT'
        : 'ROOM';
    };

    const joinRoom = () => {
      const focused =
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        document.hasFocus();
      socket.emit('JOIN_DEAL_ROOM', {
        roomCode,
        slug: slug || undefined,
        viewerRole,
        isFocused: focused,
        activeView: resolveActiveView(),
      });
    };

    const syncVisibilityFocus = () => {
      if (!socket.connected) return;
      const focused =
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        document.hasFocus();
      socket.emit('ROOM_PRESENCE_FOCUS', {
        roomCode,
        viewerRole,
        isFocused: focused,
        activeView: resolveActiveView(),
        markRead: focused,
      });
    };

    const onDealSocketEvent = (evt: any) => {
      if (evt?.roomCode && evt.roomCode !== roomCode) return;
      if (evt?.eventType === 'SMART_BOT_NOTIFICATION') {
        return; // Đã được xử lý thống nhất tại GlobalSessionNotifier (tránh chạy trùng 2 lần!)
      }
      if (evt?.eventType === 'BOT_TYPING') {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('pv:discord-bot-typing', { detail: evt }),
          );
        }
        return;
      }
      scheduleRoomRefresh();
    };

    const onRoomTyping = (payload: any) => {
      if (payload?.roomCode && payload.roomCode !== roomCode) return;
      if (payload?.senderRole !== counterpartRole) return;
      if (payload?.isTyping) {
        setTypingNotice(`${payload.senderName || defaultLabel} đang soạn tin...`);
      } else {
        setTypingNotice(null);
      }
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on('connect', joinRoom);
    socket.on('DEAL_EVENT', onDealSocketEvent);
    socket.on('ROOM_TYPING', onRoomTyping);

    if (typeof window !== 'undefined') {
      document.addEventListener('visibilitychange', syncVisibilityFocus);
      window.addEventListener('focus', syncVisibilityFocus);
      window.addEventListener('blur', syncVisibilityFocus);
    }

    return () => {
      if (coalesceTimer) clearTimeout(coalesceTimer);
      if (typeof window !== 'undefined') {
        document.removeEventListener('visibilitychange', syncVisibilityFocus);
        window.removeEventListener('focus', syncVisibilityFocus);
        window.removeEventListener('blur', syncVisibilityFocus);
      }
      socket.off('connect', joinRoom);
      socket.off('DEAL_EVENT', onDealSocketEvent);
      socket.off('ROOM_TYPING', onRoomTyping);
      socketRef.current = null;
      releaseSharedSocket();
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
    const socket = acquireSharedSocket();

    const joinUser = () => {
      socket.emit('JOIN_DEAL_ROOM', { userId, viewerRole: 'OWNER' });
    };

    const onUserEvt = (evt: any) => {
      if (evt?.eventType === 'SUBSCRIPTION_UPGRADED') {
        handlerRef.current(evt);
      } else if (
        evt?.eventType === 'SMART_BOT_NOTIFICATION' &&
        evt?.notification
      ) {
        // Dedupe ID tự động trong triggerBotWebAndOsNotification đảm bảo không bao giờ phát trùng
        void triggerBotWebAndOsNotification(evt.notification);
      }
    };

    if (socket.connected) {
      joinUser();
    }
    socket.on('connect', joinUser);
    socket.on('USER_EVENT', onUserEvt);

    return () => {
      socket.off('connect', joinUser);
      socket.off('USER_EVENT', onUserEvt);
      releaseSharedSocket();
    };
  }, [userId]);
}
