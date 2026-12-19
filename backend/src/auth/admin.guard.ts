import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req.user || req.user.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Khu vực dành riêng cho Quản trị viên hệ thống PactVault.',
      );
    }
    return true;
  }
}
