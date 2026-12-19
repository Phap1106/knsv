import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';

export const AUTH_COOKIE_NAME = 'pv_auth_token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getJwtSigningSecret(): string {
  return (
    process.env.JWT_SECRET || 'keochuan_jwt_prod_secret_2026_mysql_real'
  );
}

export function extractCookieValue(
  cookieHeader: string | undefined,
  name: string,
): string | null {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const target = `${name}=`;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length)).trim() || null;
      } catch {
        return trimmed.slice(target.length).trim() || null;
      }
    }
  }
  return null;
}

export function extractRequestAuthToken(
  req: any,
  strictConflictCheck = true,
): string | null {
  const cookieToken = extractCookieValue(
    req?.headers?.['cookie'],
    AUTH_COOKIE_NAME,
  );
  const authHeader = String(req?.headers?.['authorization'] || '');
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim() || null
    : null;

  if (
    strictConflictCheck &&
    cookieToken &&
    bearerToken &&
    cookieToken !== bearerToken
  ) {
    throw new UnauthorizedException(
      'Phát hiện xung đột phiên xác thực (Anti-Tamper). Vui lòng đăng nhập lại.',
    );
  }
  return cookieToken || bearerToken || null;
}

export function attachHttpOnlyAuthCookie(
  res: Response,
  accessToken: string,
  rememberMe = true,
): void {
  const isSecureHttps =
    process.env.COOKIE_SECURE === 'true' ||
    String(process.env.FRONTEND_URL || '').startsWith('https://');

  res.cookie(AUTH_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureHttps,
    path: '/',
    ...(rememberMe ? { maxAge: SEVEN_DAYS_MS } : {}),
  });
}

export function clearHttpOnlyAuthCookie(res: Response): void {
  const isSecureHttps =
    process.env.COOKIE_SECURE === 'true' ||
    String(process.env.FRONTEND_URL || '').startsWith('https://');

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureHttps,
    path: '/',
  });
}

export async function verifyJwtAndActiveDbUser(
  jwtService: JwtService,
  userRepo: Repository<User>,
  rawToken: string | null | undefined,
): Promise<{ payload: any; dbUser: User }> {
  if (!rawToken) {
    throw new UnauthorizedException('Vui lòng đăng nhập để tiếp tục');
  }

  let payload: any;
  try {
    payload = await jwtService.verifyAsync(rawToken, {
      secret: getJwtSigningSecret(),
    });
  } catch {
    throw new UnauthorizedException(
      'Phiên đăng nhập không hợp lệ hoặc đã hết hạn',
    );
  }

  if (!payload?.sub) {
    throw new UnauthorizedException('Mã phiên xác thực bị thiếu định danh');
  }

  const dbUser = await userRepo.findOne({ where: { id: payload.sub } });
  if (!dbUser) {
    throw new UnauthorizedException('Tài khoản không còn tồn tại trên hệ thống');
  }
  if (dbUser.accountStatus === 'SUSPENDED') {
    throw new ForbiddenException(
      'Tài khoản đã bị Quản trị viên tạm khóa. Vui lòng liên hệ bộ phận hỗ trợ.',
    );
  }
  if (Number(payload.ver ?? -1) !== Number(dbUser.sessionVersion || 1)) {
    throw new UnauthorizedException(
      'Phiên đăng nhập đã bị thu hồi hoặc hết hiệu lực. Vui lòng đăng nhập lại.',
    );
  }

  return { payload, dbUser };
}
