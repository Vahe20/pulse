import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(
  new URL("../apps/api/package.json", import.meta.url),
);
require("reflect-metadata");
const { Module } = require("@nestjs/common");
const { NestFactory } = require("@nestjs/core");
const { JwtService } = require("@nestjs/jwt");
const { AnalysisModule } = require("./dist/analysis/analysis.module");
const { Db } = require("./dist/database/db");
const { DirectoryModule } = require("./dist/directory/directory.module");
const { IssuesModule } = require("./dist/issues/issues.module");
const { ReportsModule } = require("./dist/reports/reports.module");
const { SurveysModule } = require("./dist/surveys/surveys.module");

test("feature controllers enforce sessions and scope lecturer survey reads", async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  // Use the production feature modules with fake database reads and no job worker.
  class TestModule {}
  Module({
    imports: [
      DirectoryModule,
      SurveysModule,
      AnalysisModule,
      ReportsModule,
      IssuesModule,
    ],
  })(TestModule);
  const app = await NestFactory.create(TestModule, {
    logger: false,
    abortOnError: false,
  });
  t.after(() => app.close());
  app.setGlobalPrefix("api/v1");
  await app.listen(0, "127.0.0.1");

  const userId = randomUUID();
  const sessionId = randomUUID();
  const surveyId = randomUUID();
  const db = app.get(Db);
  const lookup = t.mock.fn(async () => ({
    id: sessionId,
    userId,
    user: { name: "Test lecturer", role: { name: "LECTURER" } },
  }));
  const survey = t.mock.fn(async () => null);
  db.refreshSession = { findFirst: lookup };
  db.survey = { findFirst: survey };
  const url = (path) => app.getUrl().then((base) => `${base}/api/v1/${path}`);

  for (const path of [
    "users",
    "surveys",
    `surveys/${surveyId}/analysis`,
    "reports",
    "issues",
  ]) {
    const response = await fetch(await url(path));
    assert.equal(response.status, 401, path);
    await response.body.cancel();
  }
  assert.equal(lookup.mock.callCount(), 0);

  const token = await app
    .get(JwtService)
    .signAsync(
      { sub: userId, sid: sessionId },
      { issuer: "pulse-api", audience: "pulse-web" },
    );
  const headers = { authorization: `Bearer ${token}` };
  const detail = await fetch(await url(`surveys/${surveyId}`), { headers });
  assert.equal(detail.status, 404);
  await detail.body.cancel();
  assert.equal(survey.mock.callCount(), 1);
  assert.deepEqual(survey.mock.calls[0].arguments[0].where, {
    id: surveyId,
    lecturer: { userId },
    status: { not: "DRAFT" },
  });

  const invitations = await fetch(
    await url(`surveys/${surveyId}/invitations`),
    { headers },
  );
  assert.equal(invitations.status, 403);
  await invitations.body.cancel();
});
