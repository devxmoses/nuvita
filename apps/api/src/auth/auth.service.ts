import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

// How long an exchanged refresh token is still honoured. Long enough to cover a
// page that fires several requests with the same expiring cookie, short enough
// that a stolen token is useless by the time it can be replayed by hand.
export const REFRESH_REUSE_GRACE_MS = 10_000;
// exchanged rows are kept a little past the grace window, then swept on login
const REVOKED_ROW_TTL_MS = 60_000;

const DUMMY_PASSWORD_HASH =
    '$2b$10$3l1OY/2qsyTuz65eSw5rAuUd3BA8Z2UsVXCBqNSN53eGXcsnRBeki';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService
    ){}

    async validateUser(email:string, password:string){
        const user = await this.usersService.findByEmailWithPassword(email);
    
        const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
        if(!user || !passwordMatches) return null;

        const {passwordHash: _omit, ...safeUser}=user;
        return safeUser;
    };

    private hashToken(token:string){
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    async login(user: {id: string, email: string, isAdmin:boolean, isVendor:boolean, isSupport?:boolean}){
        const accessToken = this.jwtService.sign(
            {sub: user.id, email: user.email, isAdmin:user.isAdmin, isVendor:user.isVendor, isSupport:user.isSupport === true },
            {
                secret: this.configService.get<string>('JWT_SECRET'),
                expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_SECRET_EXPIRATION_TIME') ?? '15m',
            },
        );

        // jti makes every refresh token unique. Without it, two tokens minted for
        // the same user in the same second are byte-identical (same sub, iat, exp),
        // so their hashes collide on the unique index - which happens whenever a
        // page refreshes twice at once inside the grace window.
        const refreshToken = this.jwtService.sign(
            { sub: user.id, jti: crypto.randomUUID() },
            {
                secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
                expiresIn: this.configService.get<JwtSignOptions['expiresIn']>('JWT_REFRESH_EXPIRATION_TIME') ?? '7d',
            }
        );

        // the row expires when the token does: read it back from the signed
        // token instead of repeating the lifetime here, so the two cannot drift
        const { exp } = this.jwtService.decode<{ exp: number }>(refreshToken);

        // housekeeping: exchanged rows only matter for the grace window, and
        // expired rows not at all, so each login sweeps the user's own leftovers
        await this.prisma.refreshToken.deleteMany({
            where: {
                userId: user.id,
                OR: [
                    { revokedAt: { lt: new Date(Date.now() - REVOKED_ROW_TTL_MS) } },
                    { expiresAt: { lt: new Date() } },
                ],
            },
        });

        await this.prisma.refreshToken.create({
            data: {
                tokenHash: this.hashToken(refreshToken),
                userId: user.id,
                expiresAt: new Date(exp * 1000),
            },
        });

        return {access_token: accessToken, refresh_token: refreshToken};
    }

    async refresh(refreshToken:string){
        if(!refreshToken) throw new UnauthorizedException('Refresh token required');

        let payload: {sub: string};
        try{
            payload = this.jwtService.verify(refreshToken, {
                secret: this.configService.get<string>('JWT_REFRESH_SECRET')
            });
        } catch {
            throw new UnauthorizedException('Invalid refresh token');
        }

        const tokenHash = this.hashToken(refreshToken);
        const stored = await this.prisma.refreshToken.findUnique({ where: {tokenHash}});

        // a token that verifies but has no row was redeemed long ago (its row has
        // been cleaned up) - someone is replaying it
        if(!stored){
            await this.revokeAllSessions(payload.sub);
            throw new UnauthorizedException('Refresh token reuse detected, please log in again');
        }

        if(stored.expiresAt < new Date()){
            await this.prisma.refreshToken.deleteMany({where: {id: stored.id}});
            throw new UnauthorizedException('Refresh token expired, please log in again');
        }

        if(stored.revokedAt){
            // Already exchanged. Within the grace window this is a browser firing
            // several requests at once with the same cookie, not theft: answer
            // with a fresh pair instead of signing the user out everywhere.
            if(Date.now() - stored.revokedAt.getTime() <= REFRESH_REUSE_GRACE_MS){
                return this.issueFor(payload.sub);
            }
            await this.revokeAllSessions(payload.sub);
            throw new UnauthorizedException('Refresh token reuse detected, please log in again');
        }

        // Conditional update: only one caller can flip revokedAt from null. The
        // loser of that race exchanged the same token milliseconds later, which is
        // exactly what the grace window allows, so it is served too.
        await this.prisma.refreshToken.updateMany({
            where: {id: stored.id, revokedAt: null},
            data: {revokedAt: new Date()},
        });

        return this.issueFor(payload.sub);
    }

    private async issueFor(userId: string){
        // read the user again rather than trusting the token: role flags may have
        // changed since it was issued, and a deleted user must not get a new pair
        const user = await this.usersService.findOne(userId);
        return this.login(user);
    }

    private async revokeAllSessions(userId: string){
        await this.prisma.refreshToken.deleteMany({where: {userId}});
    }

    async logout(refreshToken: string){
        if(!refreshToken) throw new UnauthorizedException('Refresh token required');
        await this.prisma.refreshToken.deleteMany({
            where: { tokenHash: this.hashToken(refreshToken)}
        });
        return { success: true };
    }
}   

