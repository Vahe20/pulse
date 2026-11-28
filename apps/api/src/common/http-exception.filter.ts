import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const code =
      error instanceof Prisma.PrismaClientKnownRequestError ? error.code : "";
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : code === "P2025"
          ? 404
          : code === "P2002"
            ? 409
            : code === "P2003"
              ? 400
              : 500;
    const message =
      error instanceof HttpException
        ? error.message
        : status === 404
          ? "Record unavailable"
          : status === 409
            ? "Record already exists"
            : status === 400
              ? "Invalid reference"
              : "Server error";
    if (status >= 500)
      console.error(
        JSON.stringify({ event: "request.failed", code: code || "internal" }),
      );
    res.status(status).json({ statusCode: status, message });
  }
}
