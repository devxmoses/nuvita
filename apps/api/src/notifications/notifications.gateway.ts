import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import type { Server, Socket } from 'socket.io';

// One room per user. Broadcasting to a room instead of tracking socket ids means a
// user with three tabs open gets the event in all three, and a user with none costs
// nothing - the notification row is still written either way.
const userRoom = (userId: string) => `user:${userId}`;

// Which browser origins may open a socket. WEB_ORIGIN is a comma-separated list
// (https://nuvita.com,https://www.nuvita.com). Read per handshake rather than at
// import time: the decorator below is evaluated before ConfigModule loads .env.
//
// - no Origin header: not a browser (the mobile app, a server, a test) - allowed,
//   because CORS is a browser rule and the access token is still required
// - WEB_ORIGIN unset: every origin outside production, none in production, so a
//   forgotten variable fails closed where it matters
export function isSocketOriginAllowed(origin: string | undefined): boolean {
    if (!origin) return true;

    const allowed = (process.env.WEB_ORIGIN ?? '')
        .split(',')
        .map((value) => value.trim().replace(/\/$/, ''))
        .filter(Boolean);

    if (allowed.length === 0) return process.env.NODE_ENV !== 'production';
    return allowed.includes(origin);
}

@WebSocketGateway({
    namespace: '/notifications',
    // the REST API is versioned under /api/v1 but websockets are not: the handshake
    // path has to match what the client dials exactly
    cors: {
        origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) =>
            callback(null, isSocketOriginAllowed(origin)),
        credentials: true,
    },
})
export class NotificationsGateway implements OnGatewayConnection {
    private readonly logger = new Logger(NotificationsGateway.name);

    @WebSocketServer()
    server!: Server;

    constructor(
        private readonly jwt: JwtService,
        private readonly config: ConfigService,
    ) {}

    // Authentication happens at connection time, not per message. An unauthenticated
    // socket is disconnected rather than left open and ignored, so there is no state
    // to forget to check later.
    async handleConnection(client: Socket) {
        const token = this.extractToken(client);

        if (!token) {
            client.emit('unauthorized', { message: 'No access token supplied' });
            client.disconnect(true);
            return;
        }

        try {
            const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
                secret: this.config.get<string>('JWT_SECRET'),
            });

            client.data.userId = payload.sub;
            await client.join(userRoom(payload.sub));
            client.emit('ready', { userId: payload.sub });
        } catch {
            // the reason is deliberately not echoed back - "expired" versus
            // "malformed" is information an attacker can iterate against
            client.emit('unauthorized', { message: 'Invalid access token' });
            client.disconnect(true);
        }
    }

    // Tokens arrive in the handshake auth payload, which is where socket.io clients
    // put credentials. The Authorization header is accepted too, because some
    // proxies and non-browser clients cannot set the auth payload.
    private extractToken(client: Socket): string | undefined {
        const fromAuth = client.handshake.auth?.token;
        if (typeof fromAuth === 'string' && fromAuth) return fromAuth.replace(/^Bearer /, '');

        const header = client.handshake.headers.authorization;
        if (typeof header === 'string' && header.startsWith('Bearer ')) return header.slice(7);

        return undefined;
    }

    // Lets a client confirm the socket is live without waiting for a real event
    @SubscribeMessage('ping')
    ping(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
        return { pong: true, userId: client.data.userId, echo: body ?? null };
    }

    // Called by NotificationsService AFTER the row is committed. Guarded because a
    // websocket failure must never propagate into the request that triggered it.
    pushToUser(userId: string, event: string, payload: unknown) {
        try {
            this.server?.to(userRoom(userId)).emit(event, payload);
        } catch (error) {
            this.logger.warn(`socket push to ${userId} failed: ${(error as Error).message}`);
        }
    }
}

/*client side
const socket = io('http://localhost:3000/notifications', {
  auth: { token: accessToken },
});
socket.on('notification', (n) => { /* ... */ /*});
*/

