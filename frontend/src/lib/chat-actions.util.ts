import { apiFetch } from './http';

export async function convertRoomMessageToTaskApi(params: {
  viewerRole: 'OWNER' | 'CLIENT';
  dealId?: string;
  roomCode: string;
  messageId: string;
  roomGuestToken?: string;
}) {
  const url =
    params.viewerRole === 'OWNER' && params.dealId
      ? `/api/deals/${params.dealId}/messages/${params.messageId}/convert-to-task`
      : `/api/public/rooms/${params.roomCode}/messages/${params.messageId}/convert-to-task`;
  return apiFetch(url, {
    method: 'POST',
    headers: params.roomGuestToken
      ? { 'x-room-token': params.roomGuestToken }
      : {},
  });
}

export async function uploadRoomChatImageApi(params: {
  viewerRole: 'OWNER' | 'CLIENT';
  dealId?: string;
  roomCode: string;
  file: File;
  caption?: string;
  roomGuestToken?: string;
}) {
  const fd = new FormData();
  fd.append('file', params.file);
  if (params.caption?.trim()) fd.append('content', params.caption.trim());
  const url =
    params.viewerRole === 'OWNER' && params.dealId
      ? `/api/deals/${params.dealId}/messages/image`
      : `/api/public/rooms/${params.roomCode}/messages/image`;
  return apiFetch(url, {
    method: 'POST',
    headers: params.roomGuestToken
      ? { 'x-room-token': params.roomGuestToken }
      : {},
    body: fd,
  });
}
