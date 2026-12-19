import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import {
  extractRequestAuthToken,
  verifyJwtAndActiveDbUser,
} from './auth-cookie.util';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const token = extractRequestAuthToken(req, true);
    const { payload, dbUser } = await verifyJwtAndActiveDbUser(
      this.jwtService,
      this.userRepo,
      token,
    );

    req.user = {
      ...payload,
      sub: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role || 'USER',
    };
    return true;
  }
}
