import { createHash, randomBytes } from "node:crypto";

import {
  HttpException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { loginSchema } from "@pulse/shared";

import { parse } from "../common/validation";
import { Db } from "../database/db";
import { hashPassword, verify } from "./password";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
@Injectable()
export class AuthService {
  private attempts = new Map<string, { count: number; until: number }>();
  private dummy = hashPassword(randomBytes(32).toString("hex"));
  constructor(
    private readonly db: Db,
    private readonly jwt: JwtService,
  ) {}
  private async result(
    user: { id: string; name: string; role: { name: string } },
    sid: string,
    refresh: string,
  ) {
    return {
      refreshToken: refresh,
      accessToken: await this.jwt.signAsync(
        { sub: user.id, sid },
        { expiresIn: "10m", issuer: "pulse-api", audience: "pulse-web" },
      ),
      user: { id: user.id, name: user.name, role: user.role.name },
    };
  }
  async login(raw: unknown, ip: string) {
    const b = parse(loginSchema, raw);
    const t = Date.now();
    for (const [k, v] of this.attempts)
      if (v.until < t) this.attempts.delete(k);
    const attempt = this.attempts.get(ip) ?? { count: 0, until: t + 60000 };
    if (attempt.count >= 20) throw new HttpException("Try again later", 429);
    const user = await this.db.user.findUnique({
      where: { email: b.email },
      include: { role: true },
    });
    if (
      !(await verify(b.password, user?.passwordHash ?? (await this.dummy))) ||
      !user
    ) {
      this.attempts.set(ip, { ...attempt, count: attempt.count + 1 });
      throw new UnauthorizedException("Invalid credentials");
    }
    const token = randomBytes(48).toString("hex");
    const session = await this.db.refreshSession.create({
      data: {
        userId: user.id,
        digest: digest(token),
        expiresAt: new Date(t + 7 * 86400000),
      },
    });
    return this.result(user, session.id, token);
  }
  async refresh(refreshToken: string) {
    const old = digest(refreshToken);
    const token = randomBytes(48).toString("hex");
    const session = await this.db.$transaction(async (tx) => {
      if (
        !(
          await tx.refreshSession.updateMany({
            where: {
              digest: old,
              revoked: false,
              expiresAt: { gt: new Date() },
            },
            data: { digest: digest(token) },
          })
        ).count
      )
        throw new UnauthorizedException();
      return tx.refreshSession.findUniqueOrThrow({
        where: { digest: digest(token) },
        include: { user: { include: { role: true } } },
      });
    });
    return this.result(session.user, session.id, token);
  }
  async logout(refreshToken: string) {
    await this.db.refreshSession.updateMany({
      where: { digest: digest(refreshToken) },
      data: { revoked: true },
    });
  }
}
