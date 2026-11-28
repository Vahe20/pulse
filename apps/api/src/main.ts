import "reflect-metadata";

import { ConsoleLogger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

import { AppModule } from "./app.module";
import { documentContracts, operationIdFactory } from "./openapi";

async function start() {
  if (
    process.env.NODE_ENV === "production" &&
    (process.env.DEMO_MODE === "true" ||
      process.env.SECURE_COOKIES !== "true" ||
      !process.env.WEB_ORIGIN?.startsWith("https://"))
  )
    throw Error(
      "Configure HTTPS, secure cookies and a live provider environment for production",
    );
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ json: true }),
  });
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("Pulse API")
      .setVersion("1")
      .addBearerAuth()
      .build(),
    { operationIdFactory },
  );
  SwaggerModule.setup("api/v1/docs", app, documentContracts(doc));
  await app.listen(Number(process.env.API_PORT || 4100), "0.0.0.0");
}
void start();
