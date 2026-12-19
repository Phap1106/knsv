import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import {
  AUTH_COOKIE_NAME,
  extractCookieValue,
  verifyJwtAndActiveDbUser,
} from '../auth/auth-cookie.util';

interface SocketPresenceRecord {
  socketId: string;
  roomCode?: string;
  role?: 'OWNER' | 'CLIENT';
  userId?: string;
  isFocused: boolean;
  activeView?: 'CHAT' | 'ROOM';
  lastActiveAt: number;
}

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private readonly presenceBySocket = new Map<string, SocketPresenceRecord>();
  private readonly lastReadAtByRoomRole = new Map<string, string>();

  handleDisconnect(client: Socket) {
    const rec = this.presenceBySocket.get(client.id);
    this.presenceBySocket.delete(client.id);
    if (rec?.roomCode) {
      this.broadcastRoomPresence(rec.roomCode);
    }
  }

  @SubscribeMessage('JOIN_DEAL_ROOM')
  async handleJoinDealRoom(
    @MessageBody()
    payload: {
      roomCode?: string;
      slug?: string;
      userId?: string;
      authToken?: string;
      viewerRole?: 'OWNER' | 'CLIENT';
      isFocused?: boolean;
      activeView?: 'CHAT' | 'ROOM';
    },
    @ConnectedSocket() client: Socket,
  ) {
    const joinedRooms: string[] = [];
    let verifiedUserId: string | undefined;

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
      const cookieTok = extractCookieValue(
        client?.handshake?.headers?.cookie,
        AUTH_COOKIE_NAME,
      );
      const fallbackTok =
        payload.authToken ||
        (typeof client?.handshake?.auth?.token === 'string'
          ? client.handshake.auth.token
          : null);
      try {
        const { dbUser } = await verifyJwtAndActiveDbUser(
          this.jwtService,
          this.userRepo,
          cookieTok || fallbackTok,
        );
        if (dbUser.id === payload.userId) {
          verifiedUserId = dbUser.id;
          const u = `user:${dbUser.id}`;
          client.join(u);
          joinedRooms.push(u);
        }
      } catch {
        // Từ chối âm thầm nếu giả mạo userId qua JS Console mà không có phiên HttpOnly hợp lệ
      }
    }

    this.presenceBySocket.set(client.id, {
      socketId: client.id,
      roomCode: payload?.roomCode,
      role: payload?.viewerRole || (verifiedUserId ? 'OWNER' : 'CLIENT'),
      userId: verifiedUserId,
      isFocused: payload?.isFocused !== false,
      activeView: payload?.activeView || 'ROOM',
      lastActiveAt: Date.now(),
    });

    if (payload?.roomCode) {
      this.broadcastRoomPresence(payload.roomCode);
    }

    return {
      joined: joinedRooms,
      presence: payload?.roomCode ? this.getRoomPresence(payload.roomCode) : null,
    };
  }

  @SubscribeMessage('ROOM_PRESENCE_FOCUS')
  handlePresenceFocus(
    @MessageBody()
    payload: {
      roomCode: string;
      viewerRole: 'OWNER' | 'CLIENT';
      isFocused: boolean;
      activeView?: 'CHAT' | 'ROOM';
      markRead?: boolean;
    },
    @ConnectedSocket() client: Socket,
  ) {
    const existing = this.presenceBySocket.get(client.id);
    this.presenceBySocket.set(client.id, {
      socketId: client.id,
      roomCode: payload?.roomCode || existing?.roomCode,
      role: payload?.viewerRole || existing?.role,
      userId: existing?.userId,
      isFocused: Boolean(payload?.isFocused),
      activeView: payload?.activeView || existing?.activeView || 'ROOM',
      lastActiveAt: Date.now(),
    });
    if (payload?.roomCode && payload?.markRead && payload?.viewerRole) {
      const nowIso = new Date().toISOString();
      this.lastReadAtByRoomRole.set(
        `${payload.roomCode}:${payload.viewerRole}`,
        nowIso,
      );
      if (this.server) {
        this.server.to(`room:${payload.roomCode}`).emit('ROOM_READ_ACK', {
          roomCode: payload.roomCode,
          readerRole: payload.viewerRole,
          readAt: nowIso,
        });
      }
    }
    if (payload?.roomCode) {
      this.broadcastRoomPresence(payload.roomCode);
    }
  }

  getRoomPresence(roomCode: string) {
    let ownerOnline = false;
    let ownerFocused = false;
    let clientOnline = false;
    let clientFocused = false;

    for (const rec of this.presenceBySocket.values()) {
      if (rec.roomCode !== roomCode) continue;
      if (rec.role === 'OWNER') {
        ownerOnline = true;
        if (rec.isFocused) ownerFocused = true;
      } else if (rec.role === 'CLIENT') {
        clientOnline = true;
        if (rec.isFocused) clientFocused = true;
      }
    }

    return {
      roomCode,
      ownerOnline,
      ownerFocused,
      clientOnline,
      clientFocused,
      ownerLastReadAt: this.lastReadAtByRoomRole.get(`${roomCode}:OWNER`) || null,
      clientLastReadAt: this.lastReadAtByRoomRole.get(`${roomCode}:CLIENT`) || null,
    };
  }

  isRecipientActivelyFocusedInRoom(
    roomCode: string,
    targetRole: 'OWNER' | 'CLIENT',
    requireChatView = false,
  ): boolean {
    for (const rec of this.presenceBySocket.values()) {
      if (rec.roomCode !== roomCode || rec.role !== targetRole || !rec.isFocused) {
        continue;
      }
      if (!requireChatView || rec.activeView === 'CHAT') {
        return true;
      }
    }
    return false;
  }

  private broadcastRoomPresence(roomCode: string) {
    if (!this.server || !roomCode) return;
    this.server
      .to(`room:${roomCode}`)
      .emit('ROOM_PRESENCE_UPDATED', this.getRoomPresence(roomCode));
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
