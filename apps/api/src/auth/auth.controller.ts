import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";

import { AuthService } from "./auth.service";

const cookie = (req: Request) =>
  req.headers.cookie?.match(
    /(?:^|;\s*)pulse_refresh=([a-f0-9]{96})(?:;|$)/,
  )?.[1] ?? "";
const opts = () => ({
  httpOnly: true,
  secure: process.env.SECURE_COOKIES === "true",
  sameSite: "strict" as const,
  path: "/api/v1/auth",
});
@Controller("auth")
export class AuthController {
  constructor(private readonly service: AuthService) {}

  private csrf(req: Request) {
    if (
      req.header("x-pulse-client") !== "web" ||
      (req.headers.origin && req.headers.origin !== process.env.WEB_ORIGIN)
    )
      throw new ForbiddenException();
  }
  @Post("login")
  @HttpCode(200)
  async login(
    @Body() raw: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.csrf(req);
    const { refreshToken, ...session } = await this.service.login(
      raw,
      req.ip ?? "local",
    );
    res.cookie("pulse_refresh", refreshToken, {
      ...opts(),
      maxAge: 7 * 86400000,
    });
    return session;
  }

  @Post("refresh")
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.csrf(req);
    const { refreshToken, ...session } = await this.service.refresh(
      cookie(req),
    );
    res.cookie("pulse_refresh", refreshToken, {
      ...opts(),
      maxAge: 7 * 86400000,
    });
    return session;
  }

  @Post("logout")
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.csrf(req);
    await this.service.logout(cookie(req));
    res.clearCookie("pulse_refresh", opts());
    return { ok: true };
  }
}
