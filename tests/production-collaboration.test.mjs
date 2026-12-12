import assert from "node:assert/strict";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const HOST = "https://myworks.ai.kr";
const PASSWORD = "local-production-collaboration-test-only";

test("production collaboration is enabled only for selected workspaces and retains feature permissions", async t => {
  const directory = await mkdtemp(join(tmpdir(), "myworks-production-collaboration-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const modulePath = join(directory, "middleware.mjs");
  await copyFile(new URL("../functions/_middleware.js", import.meta.url), modulePath);
  const { onRequest } = await import(pathToFileURL(modulePath).href);
  const DB = makeD1();
  t.after(() => DB.raw.close());
  const env = { DB };

  async function request(path, { token, query, body, bytes, headers, status = 200, binary = false } = {}) {
    const url = new URL(`/api/${path}`, HOST);
    if (query) url.search = new URLSearchParams(query);
    const requestHeaders = new Headers(headers);
    if (token) requestHeaders.set("authorization", `Bearer ${token}`);
    if (body !== undefined) requestHeaders.set("content-type", "application/json");
    const response = await onRequest({
      request: new Request(url, {
        method: body === undefined && bytes === undefined ? "GET" : "POST",
        headers: requestHeaders,
        body: body === undefined ? bytes : JSON.stringify(body)
      }),
      env,
      next: () => new Response(null, { status: 404 })
    });
    assert.equal(response.status, status, `${path}: ${response.status === status ? "" : await response.text()}`);
    return binary ? response : response.json();
  }

  async function login(loginId) {
    const { token } = await request("login", { body: { loginId, pw: PASSWORD } });
    const state = await request("state", { token });
    return { token, id: state.me, workspace: state.ws.id };
  }

  await request("owner-setup", {
    body: { loginId: "prod-collab-owner", pw: PASSWORD, name: "가상 관리자", workspace: "가상 운영 워크스페이스" }
  });
  const owner = await login("prod-collab-owner");
  async function addMember(loginId, role) {
    await request("member/create", { token: owner.token, body: { loginId, name: loginId, pw: PASSWORD, role } });
    return login(loginId);
  }

  const teammate = await addMember("prod-collab-staff", "staff");
  const otherStaff = await addMember("prod-collab-other", "staff");
  const worker = await addMember("prod-collab-worker", "worker");
  await request("admin/settings", { token: owner.token, body: { op: "save", settings: { signup: "open" } } });
  await request("signup", {
    body: {
      mode: "new", workspace: "별도 가상 팀", loginId: "prod-collab-outside", pw: PASSWORD,
      name: "별도 관리자", contact: "outside@example.invalid", agree: true
    }
  });
  const outside = await login("prod-collab-outside");

  const flags = async token => {
    const result = await request("ui/prefs", { token });
    return [result.enabled, result.operationsEnabled, result.filesEnabled];
  };
  for (const allowlist of [undefined, outside.workspace]) {
    env.MW_COLLAB_WORKSPACES = allowlist;
    assert.deepEqual(await flags(owner.token), [false, false, false]);
    assert.equal((await request("state", { token: owner.token })).chatEnabled, false);
    assert.equal((await request("chat/rooms", { token: owner.token })).enabled, false);
    assert.equal((await request("files/list", { token: owner.token, status: 403 })).error, "feature-disabled");
  }

  env.MW_COLLAB_WORKSPACES = owner.workspace;
  assert.deepEqual(await flags(owner.token), [true, false, true]);
  assert.deepEqual(await flags(outside.token), [false, false, false]);
  assert.deepEqual(await flags(worker.token), [false, false, false]);
  assert.equal((await request("state", { token: owner.token })).chatEnabled, true);
  assert.equal((await request("sync", { token: worker.token })).chatEnabled, true);
  assert.equal((await request("state", { token: outside.token })).chatEnabled, false);
  assert.equal((await request("files/list", { token: worker.token, status: 403 })).error, "forbidden");
  assert.equal((await request("files/list", { status: 401 })).error, "unauthorized");
  await request("ui/prefs", { token: owner.token, body: { prefs: { hidden: ["files"] } } });
  assert.deepEqual((await request("ui/prefs", { token: owner.token })).prefs.hidden, ["files"]);
  assert.deepEqual((await request("ui/prefs", { token: teammate.token })).prefs.hidden, []);

  const project = { id: "release-project", name: "가상 프로젝트", ownerId: owner.id, memberIds: [teammate.id] };
  const store = { id: "release-store", name: "가상 지점", managerId: owner.id, memberIds: [worker.id] };
  const hiddenStore = { id: "release-other-store", name: "별도 지점", managerId: owner.id, memberIds: [] };
  const ops = [["project", project], ["store", store], ["store", hiddenStore]].map(([kind, data]) => ({ kind, id: data.id, data }));
  await request("push", { token: owner.token, body: { ops } });
  assert.equal((await request("sp/store-page", {
    token: owner.token, query: { storeId: store.id, page: "reservations" }, status: 403
  })).error, "feature-disabled");
  assert.equal((await request("store-vault/list", { token: owner.token, query: { storeId: store.id }, status: 403 })).error, "feature-disabled");
  assert.equal((await request("store-cashflow/overview", { token: owner.token, status: 403 })).error, "feature-disabled");
  assert.deepEqual((await request("store-chat/stores", { token: worker.token })).stores.map(item => item.id), [store.id]);
  const staffChannel = { storeId: store.id, channel: "staff" };
  const posted = await request("store-chat/post", {
    token: worker.token, body: { ...staffChannel, text: "가상 근무 확인", requestId: crypto.randomUUID() }
  });
  assert.deepEqual((await request("store-chat/list", { token: owner.token, query: staffChannel })).messages.map(m => m.id), [posted.message.id]);
  await request("store-chat/list", { token: worker.token, query: { ...staffChannel, channel: "orders" }, status: 403 });
  await request("store-chat/list", { token: worker.token, query: { ...staffChannel, storeId: hiddenStore.id }, status: 404 });

  const { room: direct } = await request("chat/create", { token: owner.token, body: { kind: "direct", memberId: teammate.id } });
  const { room: group } = await request("chat/create", {
    token: owner.token,
    body: { kind: "group", name: "가상 근무방", memberIds: [teammate.id, worker.id], requestId: crypto.randomUUID() }
  });
  assert.deepEqual((await request("chat/rooms", { token: worker.token })).rooms.map(room => room.id), [group.id]);
  assert.deepEqual((await request("chat/rooms", { token: otherStaff.token })).rooms, []);
  await request("chat/messages", { token: worker.token, query: { roomId: direct.id }, status: 404 });

  const pdf = Buffer.from("%PDF-1.4\nsynthetic release document\n%%EOF\n");
  const projectScope = { scope: "project", targetId: project.id };
  const { file } = await request("files/upload", {
    token: owner.token,
    query: { ...projectScope, requestId: crypto.randomUUID() },
    headers: { "content-type": "application/pdf", "x-myworks-file-name": encodeURIComponent("가상 운영 자료.pdf") },
    bytes: pdf
  });
  assert.equal((await request("files/list", { token: teammate.token, query: projectScope })).files[0].id, file.id);
  const downloaded = await request("files/download", { token: teammate.token, query: { id: file.id }, binary: true });
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), pdf);
  assert.match(downloaded.headers.get("content-disposition"), /^attachment;/);
  await request("files/download", { token: otherStaff.token, query: { id: file.id }, status: 404 });

  env.MW_COLLAB_WORKSPACES = `${owner.workspace}, ${outside.workspace}`;
  assert.deepEqual((await request("files/list", { token: outside.token })).files, []);
  await request("files/download", { token: outside.token, query: { id: file.id }, status: 404 });
  await request("chat/messages", { token: outside.token, query: { roomId: group.id }, status: 404 });
  env.MW_COLLAB_WORKSPACES = "";
  await request("files/download", { token: owner.token, query: { id: file.id }, status: 403 });
  assert.equal((await request("chat/rooms", { token: owner.token })).enabled, false);
  env.MW_COLLAB_WORKSPACES = owner.workspace;
  assert.equal((await request("files/list", { token: owner.token })).files[0].id, file.id);
  const status = await request("status");
  assert.equal(status.staging, undefined);
  assert.ok(DB.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='mw_file'").get());
  assert.equal(DB.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='store_vault'").get(), undefined);
});
