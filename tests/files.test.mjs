import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const HOST = "https://staging.myworks.ai.kr";
const PW = "local-file-test-only";
const pdf = Buffer.from("%PDF-1.4\nmyworks synthetic file\n%%EOF\n");
const sampleName = "가상 매장 운영 문서.pdf";
const scopeProject = { scope: "project", targetId: "first-project" };
const scopeStore = { scope: "store", targetId: "first-store" };
const scopeWorkspace = { scope: "workspace" };
const projects = (ownerId, memberIds) => ({ kind: "project", id: "first-project", data: { id: "first-project", name: "가상 프로젝트", ownerId, memberIds } });

test("staging attachments preserve project access, file bytes and lifecycle rules", async t => {
  const directory = await mkdtemp(join(tmpdir(), "myworks-file-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const modulePath = join(directory, "middleware.mjs");
  await copyFile(new URL("../functions/_middleware.js", import.meta.url), modulePath);
  const { onRequest } = await import(pathToFileURL(modulePath).href);
  const DB = makeD1();
  t.after(() => DB.raw.close());
  DB.raw.exec(await readFile(new URL("../.github/staging/initialize.sql", import.meta.url), "utf8"));
  const env = { DB, MW_ENV: "staging", MW_LAYOUT_WORKSPACES: "off", MW_COLLAB_WORKSPACES: "off" };

  async function request(path, { token, json, bytes, query, headers, method, status = 200, download = false } = {}) {
    const url = new URL("/api/" + path, HOST);
    if (query) url.search = new URLSearchParams(query);
    const h = new Headers(headers);
    if (token) h.set("authorization", "Bearer " + token);
    if (json) h.set("content-type", "application/json");
    const response = await onRequest({
      request: new Request(url, { method: method || (json || bytes ? "POST" : "GET"), headers: h, body: json ? JSON.stringify(json) : bytes }),
      env, next: () => new Response(null, { status: 404 })
    });
    if (response.status !== status) throw new Error(method + " " + path + " expected " + status + " got " + response.status + " " + await response.text());
    return download ? response : response.json();
  }
  const list = (token, query, status) => request("files/list", { token, query, status });
  const upload = (token, source, { name = sampleName, bytes = pdf, requestId = crypto.randomUUID(), type = "application/pdf", status } = {}) => request("files/upload", {
    token, status, bytes, query: { ...source, requestId }, headers: { "content-type": type, "x-myworks-file-name": encodeURIComponent(name) }
  });
  const download = (token, id, status) => request("files/download", { token, query: { id }, status, download: status === undefined });
  const erase = (token, id, status) => request("files/delete", { token, json: { id }, status });
  async function login(loginId) {
    const { token } = await request("login", { json: { loginId, pw: PW } });
    return { token, ...(await request("state", { token })) };
  }

  await request("owner-setup", { json: { loginId: "files-owner", pw: PW, name: "가상 관리자", workspace: "파일 API 검증" } });
  const owner = await login("files-owner");
  const member = async (loginId, role) => {
    await request("member/create", { token: owner.token, json: { loginId, name: loginId, pw: PW, role } });
    return login(loginId);
  };
  const onProject = await member("files-staff", "staff");
  const notOnProject = await member("files-unassigned", "staff");
  const field = await member("files-worker", "worker");
  const taskStaff = await member("files-task-staff", "staff");
  await request("admin/settings", { token: owner.token, json: { op: "save", settings: { signup: "open" } } });
  await request("signup", { json: { mode: "new", workspace: "별도 팀", loginId: "files-outside", pw: PW, name: "별도 관리자", contact: "files-outside@example.invalid", agree: true } });
  const outside = await login("files-outside");

  const disabled = await list(owner.token, undefined, 403);
  assert.equal(disabled.error, "feature-disabled");
  env.MW_LAYOUT_WORKSPACES = owner.ws.id + "," + outside.ws.id;
  await list(field.token, undefined, 403);
  await list(undefined, undefined, 401);
  await request("files/list", { token: owner.token, method: "DELETE", status: 405 });
  const push = ops => request("push", { token: owner.token, json: { ops } });
  const initial = projects(owner.me, [onProject.me]);
  const store = { kind: "store", id: "first-store", data: { id: "first-store", name: "가상 매장", managerId: owner.me, memberIds: [] } };
  const task = { kind: "task", id: "project-task", data: { id: "project-task", projectId: initial.id, assigneeId: taskStaff.me, title: "파일 역할의 가상 업무" } };
  await push([initial, store, task]);

  const requestId = "bounded-file-retry";
  const [a, again] = await Promise.all([upload(owner.token, scopeProject, { requestId }), upload(owner.token, scopeProject, { requestId })]);
  assert.equal(a.file.id, again.file.id);
  assert.equal(a.file.sourceName, initial.data.name);
  assert.equal(a.file.name, sampleName);
  assert.equal(a.file.canDelete, true);
  assert.equal((await upload(owner.token, scopeProject, { requestId, name: "다른.pdf", status: 409 })).error, "request-conflict");
  const b = (await upload(onProject.token, scopeStore)).file, c = (await upload(owner.token, scopeWorkspace)).file;
  assert.equal((await list(owner.token)).files.length, 3);
  assert.equal((await list(owner.token, { q: "운영 문서" })).files.length, 3);
  assert.equal((await list(owner.token, scopeStore)).files[0].id, b.id);
  assert.equal((await list(onProject.token, scopeProject)).files[0].canDelete, false);
  await erase(onProject.token, a.file.id, 404);
  assert.equal((await list(onProject.token, scopeStore)).files[0].canDelete, true);
  assert.equal((await list(taskStaff.token, scopeProject)).files[0].id, a.file.id);
  assert.equal((await upload(taskStaff.token, scopeProject, { status: 403 })).error, "forbidden");
  assert.equal((await list(notOnProject.token)).files.length, 2);
  await list(notOnProject.token, scopeProject, 404);
  await download(notOnProject.token, a.file.id, 404);
  await download(outside.token, c.id, 404);
  assert.equal((await list(outside.token)).files.length, 0);
  const content = await download(onProject.token, a.file.id);
  assert.deepEqual(Buffer.from(await content.arrayBuffer()), pdf);
  assert.match(content.headers.get("content-disposition"), /^attachment;.*filename\*=UTF-8''%EA/);
  assert.equal(content.headers.get("content-type"), "application/octet-stream");
  assert.equal(content.headers.get("x-content-type-options"), "nosniff");
  assert.equal(content.headers.get("cache-control"), "no-store");
  await push([projects(owner.me, [notOnProject.me]), { kind: "task", id: task.id, deleted: true }]);
  assert.equal((await list(notOnProject.token, scopeProject)).files.length, 0);
  await download(notOnProject.token, a.file.id, 404);
  await download(onProject.token, a.file.id, 404);
  await download(taskStaff.token, a.file.id, 404);
  const newAttachment = (await upload(notOnProject.token, scopeProject)).file;
  assert.equal((await list(notOnProject.token, scopeProject)).files[0].id, newAttachment.id);
  await erase(notOnProject.token, newAttachment.id);
  await push([{ kind: "store", id: store.id, deleted: true }]);
  await download(owner.token, b.id, 404);
  await push([store]);
  assert.equal((await list(owner.token, scopeStore)).files[0].id, b.id);
  await push([{ kind: "store", id: store.id, deleted: true }]);
  await erase(onProject.token, b.id, 404);
  await erase(outside.token, b.id, 404);
  await erase(owner.token, b.id);
  await push([store]);
  assert.equal((await list(owner.token, scopeStore)).files.length, 0);

  for (const bad of [
    { name: "x/가출.pdf", status: 400 }, { name: "x\u0000.pdf", status: 400 }, { name: "x\u202e.pdf", status: 400 },
    { name: "x.csv", status: 415 }, { name: "x.html", status: 415 },
    { name: "가짜.pdf", bytes: Buffer.from("<html>"), status: 415 },
    { bytes: Buffer.alloc(1024 * 1024 + 1), status: 413 },
    { type: "text/html", status: 415 },
    { name: "비정상.zip.xlsx", type: "application/zip", bytes: Buffer.from("PK\x03\x04"), status: 415 }
  ]) await upload(owner.token, scopeWorkspace, bad);
  for (let i = 0; i < 41; i++) await upload(owner.token, scopeWorkspace, { name: "페이지 " + i + ".pdf" });
  const page1 = await list(owner.token, { q: "페이지" });
  assert.equal(page1.files.length, 40);
  const page2 = await list(owner.token, { q: "페이지", cursor: page1.nextCursor });
  assert.equal(page2.files.length, 1);
  assert.equal(new Set([...page1.files, ...page2.files].map(file => file.id)).size, 41);
  assert.equal(page2.nextCursor, null);
  await list(owner.token, { cursor: "bad" }, 400);
  const backup = await request("backup", { token: owner.token });
  assert.ok(!JSON.stringify(backup).includes(sampleName));
  await request("restore", { token: owner.token, json: { data: backup.backup } });
  assert.equal((await list(owner.token, scopeProject)).files[0].id, a.file.id);
  await request("wipe", { token: owner.token, json: {} });
  assert.equal((await list(owner.token)).files.length, 0);
  assert.equal(DB.raw.prepare("SELECT count(*) AS n FROM mw_file").get().n, 0);
});
