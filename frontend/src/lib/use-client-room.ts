'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './http';
import {
  clearRoomGuestToken,
  getOrCreateParticipantKey,
  getRoomGuestToken,
  getSavedGuestName,
  setRoomGuestToken,
  setSavedGuestName,
} from './session';
import { markRoomPinLoginJustSucceeded } from '@/components/auth/ClientFaceIdToast';
import { useDealRoomRealtime } from './use-realtime';

export function useClientRoomSession(
  rawCode: string,
  inviteParam?: string | null,
) {
  const roomCode = String(rawCode || '').replace(/[^0-9]/g, '');

  const [roomToken, setRoomTokenState] = useState<string | null>(null);
  const [guestName, setGuestName] = useState<string>('');
  const [lobbyMeta, setLobbyMeta] = useState<any>(null);
  const [room, setRoom] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [gateError, setGateError] = useState('');
  const [confirmingDeal, setConfirmingDeal] = useState(false);

  const fetchAuthenticatedRoom = useCallback(
    async (token: string, isReturnCheckin = false) => {
      try {
        const query = isReturnCheckin ? '?checkin=1' : '';
        const data = await apiFetch(`/api/public/rooms/${roomCode}${query}`, {
          headers: { 'x-room-token': token },
        });
        setRoom(data);
        setGateError('');
      } catch (err: any) {
        clearRoomGuestToken(roomCode);
        setRoomTokenState(null);
        setRoom(null);
        setGateError(
          err.message || 'Phiên truy cập đã hết hạn hoặc bị Chủ phòng thu hồi.',
        );
      }
    },
    [roomCode],
  );

  useEffect(() => {
    if (!roomCode) return;
    let mounted = true;

    const bootstrap = async () => {
      setLoading(true);
      try {
        const meta = await apiFetch(`/api/public/rooms/${roomCode}/meta`).catch(
          () => null,
        );
        if (mounted && meta) setLobbyMeta(meta);

        const existingToken = getRoomGuestToken(roomCode);
        const existingName = getSavedGuestName(roomCode);
        if (existingToken) {
          if (mounted) {
            setRoomTokenState(existingToken);
            setGuestName(existingName || meta?.clientNameHint || 'Khách hàng');
          }
          await fetchAuthenticatedRoom(existingToken, true);
          return;
        }

        if (inviteParam) {
          const joined = await apiFetch('/api/public/rooms/join', {
            method: 'POST',
            body: JSON.stringify({
              roomCode,
              inviteToken: inviteParam,
              participantKey: getOrCreateParticipantKey(),
              displayName: meta?.clientNameHint || 'Khách hàng',
            }),
          });
          if (mounted) {
            setRoomGuestToken(roomCode, joined.roomAccessToken);
            setSavedGuestName(roomCode, joined.displayName);
            markRoomPinLoginJustSucceeded(roomCode);
            setRoomTokenState(joined.roomAccessToken);
            setGuestName(joined.displayName);
            setRoom(joined.room);
          }
        }
      } catch (err: any) {
        if (mounted) setGateError(err.message || 'Không thể tự động vào phòng.');
      } finally {
        if (mounted) setLoading(false);
      }
    };

    bootstrap();
    return () => {
      mounted = false;
    };
  }, [roomCode, inviteParam, fetchAuthenticatedRoom]);

  const refreshCurrentRoom = useCallback(async () => {
    if (roomToken) await fetchAuthenticatedRoom(roomToken);
  }, [roomToken, fetchAuthenticatedRoom]);

  const { typingNotice, emitTyping } = useDealRoomRealtime({
    roomCode: room?.roomCode,
    slug: room?.slug,
    viewerRole: 'CLIENT',
    viewerName: guestName || room?.clientName || 'Khách hàng',
    onDealEvent: refreshCurrentRoom,
  });

  const handleManualPinJoin = async (pin: string, displayName: string) => {
    setGateError('');
    setJoining(true);
    try {
      const res = await apiFetch('/api/public/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode,
          pin: pin.trim(),
          participantKey: getOrCreateParticipantKey(),
          displayName: displayName.trim() || undefined,
        }),
      });
      setRoomGuestToken(roomCode, res.roomAccessToken);
      setSavedGuestName(roomCode, res.displayName);
      markRoomPinLoginJustSucceeded(roomCode);
      setRoomTokenState(res.roomAccessToken);
      setGuestName(res.displayName);
      setRoom(res.room);
    } catch (err: any) {
      setGateError(err.message || 'Mã PIN không đúng hoặc phòng đã đủ số người.');
    } finally {
      setJoining(false);
    }
  };

  const handleConfirmAgreement = async () => {
    if (!roomToken) return;
    setConfirmingDeal(true);
    try {
      const updated = await apiFetch(`/api/public/rooms/${roomCode}/confirm`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
      });
      setRoom(updated);
    } finally {
      setConfirmingDeal(false);
    }
  };

  const leaveRoom = () => {
    clearRoomGuestToken(roomCode);
    setRoomTokenState(null);
    setRoom(null);
  };

  return {
    roomCode,
    roomToken,
    guestName,
    lobbyMeta,
    room,
    loading,
    joining,
    gateError,
    confirmingDeal,
    typingNotice,
    emitTyping,
    refreshCurrentRoom,
    handleManualPinJoin,
    handleConfirmAgreement,
    leaveRoom,
  };
}
