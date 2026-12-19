import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import * as crypto from 'crypto';

interface ActiveChallenge {
  answer: string;
  ip: string;
  issuedAt: number;
  expiresAt: number;
}

interface IpRiskState {
  recentHits: number[];
  failedChecks: number;
  requireChallengeUntil: number;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const TRUST_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_HUMAN_ELAPSED_MS = 450;

@Injectable()
export class HumanGuardService {
  private readonly challenges = new Map<string, ActiveChallenge>();
  private readonly ipRisks = new Map<string, IpRiskState>();

  private getSigningSecret(): string {
    return (
      process.env.JWT_SECRET ||
      process.env.VAULT_SIGNING_SECRET ||
      'pactvault_human_guard_secret_2026'
    );
  }

  private normalizeIp(rawIp?: string): string {
    return String(rawIp || '127.0.0.1').split(',')[0].trim() || '127.0.0.1';
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [id, ch] of this.challenges.entries()) {
      if (ch.expiresAt <= now) this.challenges.delete(id);
    }
  }

  private getIpRisk(ip: string): IpRiskState {
    const now = Date.now();
    let state = this.ipRisks.get(ip);
    if (!state) {
      state = { recentHits: [], failedChecks: 0, requireChallengeUntil: 0 };
      this.ipRisks.set(ip, state);
    }
    state.recentHits = state.recentHits.filter((t) => now - t < 60_000);
    return state;
  }

  issueTrustToken(ip: string): string {
    const exp = Date.now() + TRUST_TOKEN_TTL_MS;
    const ipHash = crypto
      .createHash('sha256')
      .update(this.normalizeIp(ip))
      .digest('hex')
      .slice(0, 16);
    const payload = `${ipHash}.${exp}`;
    const sig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(payload)
      .digest('hex')
      .slice(0, 32);
    return `${payload}.${sig}`;
  }

  verifyTrustToken(token: string | undefined | null, ip: string): boolean {
    if (!token || typeof token !== 'string') return false;
    const parts = token.trim().split('.');
    if (parts.length !== 3) return false;
    const [ipHash, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp <= Date.now()) return false;

    const expectedIpHash = crypto
      .createHash('sha256')
      .update(this.normalizeIp(ip))
      .digest('hex')
      .slice(0, 16);
    if (ipHash !== expectedIpHash) return false;

    const expectedSig = crypto
      .createHmac('sha256', this.getSigningSecret())
      .update(`${ipHash}.${expStr}`)
      .digest('hex')
      .slice(0, 32);

    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  recordSuspiciousOrFailedAttempt(rawIp?: string): void {
    const ip = this.normalizeIp(rawIp);
    const risk = this.getIpRisk(ip);
    risk.failedChecks += 1;
    risk.requireChallengeUntil = Date.now() + 15 * 60 * 1000;
  }

  private buildArithmeticSvg(expressionText: string): string {
    const y1 = 10 + crypto.randomInt(0, 18);
    const y2 = 16 + crypto.randomInt(0, 16);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="48" viewBox="0 0 132 48">
      <rect width="132" height="48" rx="11" fill="#F2F8FF"/>
      <line x1="10" y1="${y1 + 4}" x2="122" y2="${y2 + 6}" stroke="#B8D4F8" stroke-width="1.3"/>
      <text x="66" y="30" text-anchor="middle" font-family="monospace" font-size="16" font-weight="700" letter-spacing="2" fill="#10284B">${expressionText}</text>
    </svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  }

  createOrSkipChallenge(rawIp?: string, _existingTrustToken?: string) {
    this.cleanupExpired();
    const ip = this.normalizeIp(rawIp);

    const opAdd = crypto.randomInt(0, 2) === 0;
    const a = opAdd ? crypto.randomInt(4, 19) : crypto.randomInt(11, 25);
    const b = opAdd ? crypto.randomInt(2, 12) : crypto.randomInt(2, 10);
    const answer = String(opAdd ? a + b : a - b);
    const label = `${a} ${opAdd ? '+' : '-'} ${b} = ?`;

    const challengeId = crypto.randomUUID();
    const now = Date.now();
    this.challenges.set(challengeId, {
      answer,
      ip,
      issuedAt: now,
      expiresAt: now + CHALLENGE_TTL_MS,
    });

    return {
      required: true,
      trusted: false,
      challengeId,
      svgDataUrl: this.buildArithmeticSvg(label),
    };
  }

  verifyHumanGuardOrThrow(
    rawIp: string | undefined,
    payload: {
      challengeId?: string;
      captchaAnswer?: string;
      humanTrustToken?: string;
      honeypot?: string;
    },
    ciRunnerTokenHeader?: string,
  ): { humanTrustToken: string } {
    this.cleanupExpired();
    const ip = this.normalizeIp(rawIp);

    const configuredCiToken = String(
      process.env.CI_AUTOMATED_E2E_TOKEN || '',
    ).trim();
    if (
      configuredCiToken.length >= 24 &&
      ciRunnerTokenHeader &&
      ciRunnerTokenHeader.length === configuredCiToken.length &&
      crypto.timingSafeEqual(
        Buffer.from(ciRunnerTokenHeader),
        Buffer.from(configuredCiToken),
      )
    ) {
      return { humanTrustToken: this.issueTrustToken(ip) };
    }

    if (payload?.honeypot && String(payload.honeypot).trim().length > 0) {
      this.recordSuspiciousOrFailedAttempt(ip);
      throw new BadRequestException('Yêu cầu bị từ chối bởi bộ lọc chống spam tự động.');
    }

    const risk = this.getIpRisk(ip);
    if (risk.recentHits.length >= 12) {
      throw new HttpException(
        'Thao tác quá nhanh. Vui lòng chờ ít giây trước khi thử lại.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    risk.recentHits.push(Date.now());

    const challengeId = String(payload?.challengeId || '').trim();
    const userAnswer = String(payload?.captchaAnswer || '').trim();
    if (!challengeId || !userAnswer) {
      throw new BadRequestException(
        'Vui lòng nhập kết quả phép tính xác thực chống spam.',
      );
    }

    const ch = this.challenges.get(challengeId);
    this.challenges.delete(challengeId);

    if (!ch || ch.expiresAt <= Date.now()) {
      throw new BadRequestException(
        'Mã kiểm tra chống spam đã hết hạn. Vui lòng nhập kết quả phép tính mới.',
      );
    }
    if (Date.now() - ch.issuedAt < MIN_HUMAN_ELAPSED_MS) {
      this.recordSuspiciousOrFailedAttempt(ip);
      throw new BadRequestException('Thao tác tự động bất thường bị chặn.');
    }
    if (ch.answer !== userAnswer) {
      this.recordSuspiciousOrFailedAttempt(ip);
      throw new BadRequestException(
        'Kết quả phép tính xác thực chưa đúng. Vui lòng thử lại.',
      );
    }

    risk.failedChecks = 0;
    risk.requireChallengeUntil = 0;
    return { humanTrustToken: this.issueTrustToken(ip) };
  }
}
