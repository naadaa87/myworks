import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const temporaryDirectory = await mkdtemp(join(tmpdir(), "myworks-staging-test-"));
after(() => rm(temporaryDirectory, { recursive: true, force: true }));
const modulePath = join(temporaryDirectory, "middleware.mjs");
await copyFile(new URL("../functions/_middleware.js", import.meta.url), modulePath);
const { onRequest } = await import(pathToFileURL(modulePath).href);
const stagingEnvironment = { MW_ENV: "staging" };

function request(url, env) {
  return onRequest({ request: new Request(url), env, next: () => new Response("static page") });
}

test("production routing keeps working without the staging flag", async () => {
  const response = await request("https://myworks.ai.kr/app/", {});
  assert.equal(await response.text(), "static page");
  for (const host of ["www.myworks.ai.kr", "myworkspro.pages.dev"]) {
    const alias = await request("https://" + host + "/app/", {});
    assert.equal(alias.status, 301);
    assert.equal(alias.headers.get("Location"), "https://myworks.ai.kr/app/");
  }
});

test("staging flag blocks production and unrecognized hosts before database access", async () => {
  let queried = false;
  const env = { ...stagingEnvironment, DB: { prepare() { queried = true; } } };
  for (const host of ["myworks.ai.kr", "www.myworks.ai.kr", "myworkspro.pages.dev", "other.example.com"]) {
    assert.equal((await request("https://" + host + "/api/status", env)).status, 503);
  }
  assert.equal(queried, false);
});

test("default and preview staging Pages aliases are blocked before database access", async () => {
  let queried = false;
  const DB = { prepare() { queried = true; } };
  for (const host of ["myworks-staging.pages.dev", "staging.myworks-staging.pages.dev", "123abc.myworks-staging.pages.dev"]) {
    for (const env of [{ DB }, { ...stagingEnvironment, DB }]) {
      const response = await request("https://" + host + "/app/", env);
      assert.equal(response.status, 404);
    }
  }
  assert.equal(queried, false);
});

test("staging verifies its D1 before setup and blocks external integration routes", async () => {
  const database = makeD1();
  try {
    const statusUrl = "https://staging.myworks.ai.kr/api/status";
    assert.equal((await request(statusUrl, { DB: database })).status, 503);
    assert.equal((await request(statusUrl, stagingEnvironment)).status, 503);
    assert.equal((await request(statusUrl, { ...stagingEnvironment, DB: database })).status, 503);
    assert.equal(database.raw.prepare("SELECT name FROM sqlite_master WHERE name = 'mw_meta'").get(), undefined);

    const markerSql = await readFile(new URL("../.github/staging/initialize.sql", import.meta.url), "utf8");
    database.raw.exec(markerSql);
    const env = { ...stagingEnvironment, DB: database };
    const stage = await request(statusUrl, env);
    assert.equal(stage.status, 200);
    assert.match(stage.headers.get("X-Robots-Tag"), /noindex/);
    const status = await stage.json();
    assert.equal(status.ok, true);
    assert.equal(status.staging, true);
    assert.equal(status.initialized, false);

    const local = await request("http://127.0.0.1:8788/api/status", env);
    assert.equal(local.status, 200);
    assert.equal((await local.json()).staging, true);
    for (const path of ["/api/tick", "/api/msg/send", "/api/sp/sync", "/api/nt/test", "/mcp"]) {
      const blocked = await request("https://staging.myworks.ai.kr" + path, env);
      assert.equal(blocked.status, 403);
      assert.equal((await blocked.json()).error, "staging-integration-disabled");
    }
  } finally {
    database.raw.close();
  }
});
