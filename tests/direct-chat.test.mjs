import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const PASSWORD = "local-direct-chat-test-only";
const HOST = "https://staging.myworks.ai.kr";

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), "myworks-direct-chat-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const modulePath = join(directory, "middleware.mjs");
  await copyFile(new URL("../functions/_middleware.js", import.meta.url), modulePath);
  const { onRequest } = await import(pathToFileURL(modulePath).href);
  const DB = makeD1();
  t.after(() => DB.raw.close());
  DB.raw.exec(await readFile(new URL("../.github/staging/initialize.sql", import.meta.url), "utf8"));
  const env = { DB, MW_ENV: "staging" };

  async function request(path, { actor, query, body, method = body === undefined ? "GET" : "POST", status = 200, live = false } = {}) {
    const url = new URL(`/api/${path}`, live ? "https://myworks.ai.kr" : HOST);
    if (query) url.search = new URLSearchParams(query);
    const headers = new Headers();
    if (actor) headers.set("authorization", `Bearer ${actor.token}`);
    if (body !== undefined) headers.set("content-type", "application/json");
    const response = await onRequest({
      request: new Request(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }),
      env: live ? { ...env, MW_ENV: undefined } : env,
      next: () => new Response(null, { status: 404 })
    });
    const data = await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }

  async function login(loginId) {
    const { token } = await request("login", { body: { loginId, pw: PASSWORD } });
    const { me, ws } = await request("state", { actor: { token } });
    return { token, id: me, workspace: ws.id };
  }

  const { token } = await request("owner-setup", {
    body: { loginId: "chat-owner", pw: PASSWORD, name: "운영자", workspace: "메신저 시험" }
  });
  const { me: id, ws } = await request("state", { actor: { token } });
  const owner = { token, id, workspace: ws.id };

  async function member(loginId, name, role) {
    await request("member/create", { actor: owner, body: { loginId, pw: PASSWORD, name, role } });
    return login(loginId);
  }

  const admin = await member("chat-admin", "매장 관리자", "admin");
  const staff = await member("chat-staff", "내부 직원", "staff");
  const worker = await member("chat-worker", "현장 알바", "worker");
  const otherWorker = await member("chat-worker2", "다른 알바", "worker");
  const partner = await member("chat-partner", "외부 파트너", "partner");
  const facility = await member("chat-facility", "시설 담당", "facility");
  const disabled = await member("chat-disabled", "중지된 계정", "worker");
  await request("member/update", { actor: owner, body: { id: disabled.id, active: false } });

  await request("admin/settings", { actor: owner, body: { op: "save", settings: { signup: "open" } } });
  await request("signup", { body: {
    mode: "new", workspace: "다른 팀", loginId: "chat-outside", pw: PASSWORD, name: "다른 관리자",
    contact: "outside@example.invalid", agree: true
  } });
  const outside = await login("chat-outside");

  return { request, login, env, owner, admin, staff, worker, otherWorker, partner, facility, disabled, outside };
}

test("standalone chat follows the staging gate and room membership", async t => {
  const { request, login, env, owner, admin, staff, worker, otherWorker, partner, facility, disabled, outside } = await fixture(t);
  const chat = (path, options) => request(`chat/${path}`, options);
  const rooms = (actor, options) => chat("rooms", { actor, ...options });
  const messages = (actor, roomId, { before, ...options } = {}) => chat("messages", {
    actor, query: { roomId, ...(before ? { before } : {}) }, ...options
  });
  const direct = (actor, memberId, status) => chat("create", { actor, body: { kind: "direct", memberId }, status });
  const post = (actor, roomId, text, { requestId = crypto.randomUUID(), status } = {}) => chat("post", {
    actor, body: { roomId, text, requestId }, status
  });
  const invite = (actor, roomId, memberIds, status) => chat("invite", { actor, body: { roomId, memberIds }, status });

  await t.test("pilot and directory reveal only active eligible people in the current workspace", async () => {
    assert.equal((await rooms(undefined, { status: 401 })).error, "unauthorized");
    assert.deepEqual(await rooms(owner), { ok: true, enabled: false, rooms: [] });
    assert.equal((await request("state", { actor: owner })).chatEnabled, false);
    await chat("people", { actor: owner, status: 403 });

    env.MW_LAYOUT_WORKSPACES = `${owner.workspace},${outside.workspace}`;
    assert.deepEqual(await rooms(owner, { live: true }), { ok: true, enabled: false, rooms: [] });
    assert.equal((await request("state", { actor: owner, live: true })).chatEnabled, false);
    assert.equal((await request("state", { actor: worker })).chatEnabled, true);
    assert.equal((await request("sync", { actor: worker })).chatEnabled, true);
    assert.deepEqual(await rooms(worker), { ok: true, enabled: true, rooms: [] });
    for (const actor of [partner, facility]) {
      assert.deepEqual(await rooms(actor), { ok: true, enabled: false, rooms: [] });
      await chat("people", { actor, status: 403 });
    }
    await rooms(disabled, { status: 401 });
    assert.deepEqual((await chat("people", { actor: outside })).people, []);
    const { people } = await chat("people", { actor: owner });
    assert.deepEqual(new Set(people.map(person => person.id)), new Set([admin.id, staff.id, worker.id, otherWorker.id]));
    assert.deepEqual(people.find(person => person.id === worker.id), { id: worker.id, name: "현장 알바", role: "worker" });
  });

  await t.test("one direct room per pair with membership-scoped messages and reliable retries", async () => {
    for (const actor of [owner, disabled, partner, facility, outside]) {
      assert.equal((await direct(owner, actor.id, 400)).error, "bad-member");
    }
    const [forward, reverse] = await Promise.all([direct(owner, worker.id), direct(worker, owner.id)]);
    const { room } = forward;
    assert.equal(reverse.room.id, room.id);
    assert.equal((await direct(owner, worker.id)).room.id, room.id);
    assert.equal(room.kind, "direct");
    assert.equal(room.memberCount, 2);
    assert.equal(room.canInvite, false);
    assert.deepEqual((await rooms(owner)).rooms.map(item => item.id), [room.id]);
    assert.deepEqual((await rooms(worker)).rooms.map(item => item.id), [room.id]);
    assert.deepEqual((await rooms(admin)).rooms, []);
    assert.deepEqual((await rooms(outside)).rooms, []);
    for (const actor of [admin, staff, otherWorker, outside]) {
      assert.equal((await messages(actor, room.id, { status: 404 })).error, "not-found");
      assert.equal((await post(actor, room.id, "권한 없는 글", { status: 404 })).error, "not-found");
      assert.equal((await invite(actor, room.id, [otherWorker.id], 404)).error, "not-found");
    }
    await invite(owner, room.id, [admin.id], 403);
    await post(worker, room.id, " ", { status: 400 });
    await post(worker, room.id, "가".repeat(2001), { status: 400 });

    const requestId = crypto.randomUUID();
    const text = "개별 대화에서만 볼 수 있는 내용";
    const [sent, retried] = await Promise.all([post(worker, room.id, text, { requestId }), post(worker, room.id, text, { requestId })]);
    assert.deepEqual(retried.message, sent.message);
    assert.equal(sent.message.authorId, worker.id);
    assert.equal(sent.message.authorName, "현장 알바");
    assert.equal((await post(worker, room.id, "내용 변경", { requestId, status: 409 })).error, "request-conflict");
    const loaded = await messages(owner, room.id);
    assert.deepEqual(new Set(loaded.members.map(member => member.id)), new Set([owner.id, worker.id]));
    assert.deepEqual(loaded.messages.map(message => message.id), [sent.message.id]);
    assert.equal(loaded.room.lastMessage.id, sent.message.id);
    for (const path of ["state", "sync"]) {
      const independentData = await request(path, { actor: admin });
      assert.equal(JSON.stringify(independentData).includes(text), false);
    }
  });

  await t.test("group creator invites admins and workers without leaking pre-invite history", async () => {
    const create = (body, status) => chat("create", { actor: owner, body: { kind: "group", ...body }, status });
    const group = { name: "근무 조율", memberIds: [admin.id, worker.id, worker.id], requestId: crypto.randomUUID() };
    await create({ ...group, name: "  " }, 400);
    await create({ ...group, memberIds: [] }, 400);
    assert.equal((await create({ ...group, memberIds: [admin.id, outside.id] }, 400)).error, "bad-member");
    const [{ room }, repeated] = await Promise.all([create(group), create(group)]);
    assert.equal(repeated.room.id, room.id);
    assert.equal((await create({ ...group, name: "재전송 중 이름 변경" }, 409)).error, "request-conflict");
    assert.deepEqual([room.kind, room.name, room.memberCount, room.canInvite], ["group", "근무 조율", 3, true]);
    const adminGroup = (await rooms(admin)).rooms.find(item => item.id === room.id);
    assert.equal(adminGroup.canInvite, false);
    assert.equal((await rooms(worker)).rooms.some(item => item.id === room.id), true);
    assert.equal((await invite(admin, room.id, [otherWorker.id], 403)).error, "forbidden");
    assert.equal((await invite(worker, room.id, [otherWorker.id], 403)).error, "forbidden");
    assert.equal((await invite(owner, room.id, [otherWorker.id, outside.id], 400)).error, "bad-member");
    assert.deepEqual((await rooms(otherWorker)).rooms, []);
    await messages(otherWorker, room.id, { status: 404 });

    const privateMessage = (await post(admin, room.id, "초대 전에만 나눈 내용")).message;
    const joined = await invite(owner, room.id, [otherWorker.id]);
    assert.deepEqual(new Set(joined.members.map(member => member.id)), new Set([owner.id, admin.id, worker.id, otherWorker.id]));
    const recentRoom = (await rooms(otherWorker)).rooms.find(item => item.id === room.id);
    assert.equal(recentRoom.lastMessage, null);
    assert.deepEqual((await messages(otherWorker, room.id)).messages, []);
    assert.equal((await messages(otherWorker, room.id, { before: privateMessage.id, status: 404 })).error, "not-found");
    assert.equal((await messages(worker, room.id)).messages[0].id, privateMessage.id);

    const after = [];
    for (let index = 0; index < 43; index++) {
      const actor = index % 2 === 0 ? otherWorker : admin;
      after.push((await post(actor, room.id, `공유 메시지 ${index + 1}`)).message);
    }
    await invite(owner, room.id, [otherWorker.id]);
    const latest = await messages(otherWorker, room.id);
    const older = await messages(otherWorker, room.id, { before: latest.nextCursor });
    const visible = after.map((message, index) => ({
      ...message, sequence: index + 1, mine: message.authorId === otherWorker.id
    }));
    assert.equal(latest.room.lastMessage.id, after.at(-1).id);
    assert.equal(latest.room.lastMessage.sequence, after.length);
    assert.deepEqual(latest.messages, visible.slice(3));
    assert.deepEqual(older.messages, visible.slice(0, 3));
    assert.equal(older.nextCursor, null);
    const ownerPage = await messages(owner, room.id);
    assert.equal(ownerPage.room.lastMessage.sequence, after.length + 1);
    assert.deepEqual(ownerPage.messages.map(message => message.sequence), latest.messages.map(message => message.sequence + 1));

    const dm = (await rooms(worker)).rooms.find(item => item.kind === "direct");
    const { messages: privateChat } = await messages(worker, dm.id);
    assert.equal((await messages(worker, room.id, { before: privateChat[0].id, status: 404 })).error, "not-found");
    await messages(outside, room.id, { status: 404 });

    const { backup } = await request("backup", { actor: owner });
    assert.equal(JSON.stringify(backup).includes(privateMessage.text), false);
    assert.equal(JSON.stringify(backup).includes(privateChat[0].text), false);
    await request("member/update", { actor: owner, body: { id: otherWorker.id, active: false } });
    await rooms(otherWorker, { status: 401 });
    await request("member/delete", { actor: owner, body: { id: otherWorker.id } });
    await request("restore", { actor: owner, body: { data: backup } });
    const restoredWorker = await login("chat-worker2");
    assert.equal(restoredWorker.id, otherWorker.id);
    assert.deepEqual((await rooms(restoredWorker)).rooms, []);
    await messages(restoredWorker, room.id, { status: 404 });
  });
});
