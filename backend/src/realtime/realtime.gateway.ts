import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class RealtimeGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('JOIN_DEAL_ROOM')
  handleJoinDealRoom(
    @MessageBody() payload: { roomCode?: string; slug?: string; userId?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const joinedRooms: string[] = [];
    if (payload?.roomCode) {
      const r = `room:${payload.roomCode}`;
      client.join(r);
      joinedRooms.push(r);
    }
    if (payload?.slug) {
      const s = `deal:${payload.slug}`;
      client.join(s);
      joinedRooms.push(s);
    }
    if (payload?.userId) {
      const u = `user:${payload.userId}`;
      client.join(u);
      joinedRooms.push(u);
    }
    return { joined: joinedRooms };
  }

  @SubscribeMessage('ROOM_TYPING')
  handleTyping(
    @MessageBody()
    payload: {
      roomCode: string;
      senderRole: 'OWNER' | 'CLIENT';
      senderName: string;
      isTyping: boolean;
    },
    @ConnectedSocket() client: Socket,
  ) {
    if (!payload?.roomCode || !this.server) return;
    client.to(`room:${payload.roomCode}`).emit('ROOM_TYPING', payload);
  }

  emitRoomEvent(
    roomCode: string,
    slug: string,
    eventType: string,
    data: Record<string, any>,
  ) {
    if (!this.server) return;
    const payload = {
      eventType,
      roomCode,
      slug,
      timestamp: new Date().toISOString(),
      ...data,
    };
    if (roomCode) this.server.to(`room:${roomCode}`).emit('DEAL_EVENT', payload);
    if (slug) this.server.to(`deal:${slug}`).emit('DEAL_EVENT', payload);
  }

  emitUserEvent(userId: string, eventType: string, data: Record<string, any>) {
    if (!this.server || !userId) return;
    this.server.to(`user:${userId}`).emit('USER_EVENT', {
      eventType,
      userId,
      timestamp: new Date().toISOString(),
      ...data,
    });
  }
}
