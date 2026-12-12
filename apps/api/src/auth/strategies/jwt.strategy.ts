import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(configService: ConfigService) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey:configService.get<string>('JWT_SECRET')!,
        });
    }
 
    async validate(payload: {sub:string; email:string, isAdmin:boolean, isVendor:boolean, isSupport?:boolean }){
        return {
            id: payload.sub, 
            email: payload.email,
            isAdmin: payload.isAdmin,
            // tokens issued before the role existed carry no claim: not support
            isSupport: payload.isSupport === true,
            isVendor: payload.isVendor,
        
        };
    }
}