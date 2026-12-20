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
  const env = { DB, MW_ENV: "staging", MW_LAYOUT_WORKSPACES: "off", MW_COLLAB_WORKSPACES: "off" };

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

  async function raw(path, { actor, query, bytes, headers = {} } = {}) {
    const url = new URL(`/api/${path}`, HOST);
    if (query) url.search = new URLSearchParams(query);
    const h = new Headers(headers);
    if (actor) h.set("authorization", `Bearer ${actor.token}`);
    return onRequest({ request: new Request(url, { method: bytes ? "POST" : "GET", headers: h, body: bytes }), env, next: () => new Response(null, { status: 404 }) });
  }

  return { request, raw, login, env, owner, admin, staff, worker, otherWorker, partner, facility, disabled, outside };
}

test("standalone chat follows the staging gate and room membership", async t => {
  const { request, login, env, owner, admin, staff, worker, otherWorker, partner, facility, disabled, outside } = await fixture(t);
  const chat = (path, options) => request(`chat/${path}`, options);
  const rooms = (actor, options) => chat("rooms", { actor, ...options });
  const messages = (actor, roomId, { before, ...options } = {}) => chat("messages", {
    actor, query: { roomId, ...(before ? { before } : {}) }, ...options
  });
  const direct = (actor, memberId, status) => chat("create", { actor, body: { kind: "direct", memberId }, status });
  const post = (actor, roomId, text, { requestId = crypto.randomUUID(), quoteId, status } = {}) => chat("post", {
    actor, body: { roomId, text, requestId, quoteId }, status
  });
  const react = (actor, roomId, id, emoji, active, status) => chat("react", {
    actor, body: { roomId, id, emoji, active }, status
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

    const id = sent.message.id;
    assert.deepEqual(sent.message.reactions, []);
    assert.deepEqual([sent.message.quoted, sent.message.quote], [false, null]);
    assert.equal((await chat("react", { actor: owner, body: { roomId: room.id, id, emoji: "👍", active: true }, status: 403, live: true })).error,
      "feature-disabled");
    await react(undefined, room.id, id, "👍", true, 401);
    await react(partner, room.id, id, "👍", true, 403);
    for (const actor of [admin, otherWorker, outside]) await react(actor, room.id, id, "👍", true, 404);
    await chat("react", { actor: owner, query: { roomId: room.id, id }, status: 405 });
    await react(owner, room.id, id, "👎", true, 400);
    await react(owner, room.id, id, "👍", "true", 400);
    const added = await Promise.all([react(owner, room.id, id, "👍", true), react(owner, room.id, id, "👍", true)]);
    for (const result of added) assert.deepEqual(result.message.reactions, [{ emoji: "👍", count: 1, mine: true }]);
    assert.deepEqual((await react(worker, room.id, id, "👍", true)).message.reactions, [{ emoji: "👍", count: 2, mine: true }]);
    await react(owner, room.id, id, "❤️", true);
    const reactions = (await messages(worker, room.id)).messages.find(message => message.id === id).reactions;
    assert.deepEqual(new Map(reactions.map(({ emoji, ...state }) => [emoji, state])), new Map([
      ["👍", { count: 2, mine: true }], ["❤️", { count: 1, mine: false }]
    ]));
    assert.deepEqual((await rooms(worker)).rooms.find(item => item.id === room.id).lastMessage.reactions, reactions);
    for (let index = 0; index < 2; index++) await react(worker, room.id, id, "👍", false);
    assert.deepEqual((await messages(owner, room.id)).messages.find(message => message.id === id).reactions.find(item => item.emoji === "👍"),
      { emoji: "👍", count: 1, mine: true });
    await react(owner, room.id, id, "👍", false);
    assert.deepEqual((await messages(worker, room.id)).messages.find(message => message.id === id).reactions,
      [{ emoji: "❤️", count: 1, mine: false }]);

    await post(owner, room.id, "존재하지 않는 인용", { quoteId: crypto.randomUUID(), status: 404 });
    await post(owner, room.id, "잘못된 인용 값", { quoteId: { id }, status: 400 });
    const quoteRequest = { requestId: crypto.randomUUID(), quoteId: id };
    const quoted = (await post(owner, room.id, "이 메시지를 인용해요", quoteRequest)).message;
    assert.equal(quoted.quoted, true);
    assert.deepEqual(quoted.quote, { id, authorName: sent.message.authorName, text });
    assert.equal((await post(owner, room.id, quoted.text, quoteRequest)).message.id, quoted.id);
    assert.equal((await post(owner, room.id, quoted.text, { ...quoteRequest, quoteId: undefined, status: 409 })).error, "request-conflict");
    assert.deepEqual((await messages(worker, room.id)).room.lastMessage.quote, quoted.quote);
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
    await react(otherWorker, room.id, privateMessage.id, "👍", true, 404);
    await post(otherWorker, room.id, "초대 전 메시지 인용 금지", { quoteId: privateMessage.id, status: 404 });

    const after = [];
    for (let index = 0; index < 43; index++) {
      const actor = index % 2 === 0 ? otherWorker : admin;
      const quoteId = index === 1 ? privateMessage.id : index === 2 ? after[0].id : undefined;
      after.push((await post(actor, room.id, `공유 메시지 ${index + 1}`, { quoteId })).message);
      if (index === 1) {
        const preview = (await rooms(otherWorker)).rooms.find(item => item.id === room.id).lastMessage;
        assert.equal(preview.quoted, true);
        assert.equal(preview.quote, null);
        assert.equal(JSON.stringify(preview).includes(privateMessage.id), false);
        assert.equal(JSON.stringify(preview).includes(privateMessage.text), false);
        const reaction = await react(otherWorker, room.id, after[1].id, "😮", true);
        assert.equal(reaction.message.quoted, true);
        assert.equal(reaction.message.quote, null);
        assert.deepEqual(reaction.message.reactions, [{ emoji: "😮", count: 1, mine: true }]);
        await react(otherWorker, room.id, after[1].id, "😮", false);
      }
    }
    await invite(owner, room.id, [otherWorker.id]);
    const latest = await messages(otherWorker, room.id);
    const older = await messages(otherWorker, room.id, { before: latest.nextCursor });
    const visible = after.map((message, index) => ({
      ...message, sequence: index + 1, mine: message.authorId === otherWorker.id,
      ...(index === 1 ? { quote: null } : {})
    }));
    assert.equal(latest.room.lastMessage.id, after.at(-1).id);
    assert.equal(latest.room.lastMessage.sequence, after.length);
    assert.deepEqual(latest.messages, visible.slice(3));
    assert.deepEqual(older.messages, visible.slice(0, 3));
    assert.equal(older.nextCursor, null);
    const ownerPage = await messages(owner, room.id);
    assert.equal(ownerPage.room.lastMessage.sequence, after.length + 1);
    assert.deepEqual(ownerPage.messages.map(message => message.sequence), latest.messages.map(message => message.sequence + 1));
    const ownerOlder = await messages(owner, room.id, { before: ownerPage.nextCursor });
    assert.deepEqual(ownerOlder.messages.find(message => message.id === after[1].id).quote,
      { id: privateMessage.id, authorName: privateMessage.authorName, text: privateMessage.text });
    assert.deepEqual(older.messages[2].quote, { id: after[0].id, authorName: after[0].authorName, text: after[0].text });

    const dm = (await rooms(worker)).rooms.find(item => item.kind === "direct");
    const { messages: privateChat } = await messages(worker, dm.id);
    assert.equal((await messages(worker, room.id, { before: privateChat[0].id, status: 404 })).error, "not-found");
    await react(worker, room.id, privateChat[0].id, "👍", true, 404);
    await post(worker, room.id, "다른 방 메시지 인용 금지", { quoteId: privateChat[0].id, status: 404 });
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

  await t.test("each member has one private self chat pinned first that nobody else can reach", async () => {
    // The restore above ends existing sessions, so sign everyone in again.
    const [owner, admin, staff, worker, partner, outside] = await Promise.all(
      ["chat-owner", "chat-admin", "chat-staff", "chat-worker", "chat-partner", "chat-outside"].map(id => login(id)));
    const selfChat = (actor, body = { kind: "direct", self: true }, status) => chat("create", { actor, body, status });
    await selfChat(staff, { kind: "group", self: true, name: "x", memberIds: [admin.id], requestId: crypto.randomUUID() }, 400);
    await selfChat(staff, { kind: "direct", self: "yes" }, 400);
    await chat("create", { actor: partner, body: { kind: "direct", self: true }, status: 403 });
    assert.equal((await direct(staff, staff.id, 400)).error, "bad-member");
    await selfChat(staff, { kind: "direct", self: true, memberId: admin.id }, 400);
    const [first, second] = await Promise.all([selfChat(staff), selfChat(staff)]);
    const { room } = first;
    assert.equal(second.room.id, room.id);
    assert.deepEqual([room.kind, room.self, room.name, room.memberCount, room.canInvite], ["direct", true, "나와의 채팅", 1, false]);
    const adminSelf = (await selfChat(admin)).room;
    assert.notEqual(adminSelf.id, room.id);
    const outsideSelf = (await selfChat(outside)).room;
    assert.notEqual(outsideSelf.id, room.id);

    await direct(staff, admin.id);
    const note = (await post(staff, room.id, "내일 케이터링 입금 확인 https://example.invalid")).message;
    assert.equal(note.mine, true);
    const listed = (await rooms(staff)).rooms;
    assert.equal(listed[0].id, room.id);
    assert.equal(listed[0].self, true);
    assert.equal(listed.filter(item => item.self).length, 1);
    assert.equal(listed.find(item => item.kind === "direct" && !item.self).self, false);
    const loaded = await messages(staff, room.id);
    assert.deepEqual(loaded.members.map(member => member.id), [staff.id]);
    assert.deepEqual(loaded.messages.map(message => message.id), [note.id]);

    for (const actor of [owner, admin, worker, outside]) {
      assert.equal((await rooms(actor)).rooms.some(item => item.id === room.id), false);
      await messages(actor, room.id, { status: 404 });
      await post(actor, room.id, "남의 메모장", { status: 404 });
      await react(actor, room.id, note.id, "👍", true, 404);
      await invite(actor, room.id, [actor.id], 404);
    }
    assert.equal((await invite(staff, room.id, [admin.id], 403)).error, "forbidden");
    assert.deepEqual((await messages(staff, room.id)).members.map(member => member.id), [staff.id]);
    assert.equal((await chat("create", { actor: staff, body: { kind: "group", name: "나만", memberIds: [staff.id], requestId: crypto.randomUUID() }, status: 400 })).error, "bad-member");
  });

  await t.test("authors edit their own messages and authors or admins soft-delete them", async () => {
    const [owner, admin, staff, worker, outside] = await Promise.all(
      ["chat-owner", "chat-admin", "chat-staff", "chat-worker", "chat-outside"].map(id => login(id)));
    const change = (action, actor, body, status) => chat(action, { actor, body, status });
    const { room } = await chat("create", { actor: staff, body: { kind: "group", name: "수정 시험방", memberIds: [admin.id, worker.id], requestId: crypto.randomUUID() } });
    const requestId = crypto.randomUUID();
    const original = (await post(worker, room.id, "처음 글", { requestId })).message;
    await react(staff, room.id, original.id, "👍", true);
    const reply = (await post(staff, room.id, "답장", { quoteId: original.id })).message;
    await change("edit", staff, { roomId: room.id, id: original.id, text: "남의 글" }, 409);
    await change("edit", worker, { roomId: room.id, id: original.id, text: " " }, 400);
    for (const actor of [owner, outside]) await change("edit", actor, { roomId: room.id, id: original.id, text: "침입" }, 404);
    const edited = (await change("edit", worker, { roomId: room.id, id: original.id, text: "고친 글" })).message;
    assert.deepEqual([edited.text, edited.edited, edited.deleted, edited.mine], ["고친 글", true, false, true]);
    assert.equal((await post(worker, room.id, "처음 글", { requestId })).message.id, original.id);
    assert.equal((await messages(staff, room.id)).messages.find(m => m.id === reply.id).quote.text, "고친 글");

    assert.equal((await change("delete", staff, { roomId: room.id, id: original.id }, 409)).error, "not-author");
    for (const actor of [owner, outside]) await change("delete", actor, { roomId: room.id, id: original.id }, 404);
    const removed = (await change("delete", admin, { roomId: room.id, id: original.id })).message;
    assert.deepEqual([removed.text, removed.deleted, removed.edited, removed.reactions, removed.quote], ["", true, false, [], null]);
    assert.equal((await change("edit", worker, { roomId: room.id, id: original.id, text: "복구" }, 409)).error, "message-deleted");
    const seen = (await messages(worker, room.id)).messages;
    assert.equal(seen.find(m => m.id === original.id).deleted, true);
    assert.deepEqual(seen.find(m => m.id === reply.id).quote, { id: original.id, authorName: original.authorName, text: "", deleted: true });
    const own = (await post(staff, room.id, "마지막 글")).message;
    assert.equal((await change("delete", staff, { roomId: room.id, id: own.id })).message.deleted, true);
    const preview = (await rooms(staff)).rooms.find(item => item.id === room.id).lastMessage;
    assert.deepEqual([preview.id, preview.text, preview.deleted], [own.id, "", true]);
  });
});

test("chat attachments stay inside the room and follow message deletion", async t => {
  const { request, raw, env, owner, staff, worker, otherWorker } = await fixture(t);
  env.MW_LAYOUT_WORKSPACES = owner.workspace;
  const { room } = await request("chat/create", { actor: staff, body: { kind: "direct", memberId: worker.id } });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("synthetic image bytes")]);
  const attach = (actor, name, bytes, requestId = "attach-" + name.replace(/\W/g, "")) => raw("chat/attach", {
    actor, query: { roomId: room.id, requestId }, bytes, headers: { "x-myworks-file-name": encodeURIComponent(name) }
  });

  const posted = await attach(staff, "매장 사진.png", png);
  assert.equal(posted.status, 200, await posted.clone().text());
  const { message } = await posted.json();
  assert.deepEqual([message.text, message.file.name, message.file.image, message.file.size], ["매장 사진.png", "매장 사진.png", true, png.length]);
  // A retried request returns the same message instead of posting twice.
  const again = await (await attach(staff, "매장 사진.png", png)).json();
  assert.equal(again.message.id, message.id);

  const bad = await attach(staff, "가짜.png", Buffer.from("not a png"), "attach-fake");
  assert.equal(bad.status, 415);
  const script = await attach(staff, "run.html", Buffer.from("<script>"), "attach-html");
  assert.equal(script.status, 415);
  assert.equal((await attach(otherWorker, "남의 방.png", png, "attach-outsider")).status, 404);

  const read = actor => raw("chat/file", { actor, query: { roomId: room.id, id: message.file.id } });
  const fetched = await read(worker);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.headers.get("content-type"), "image/png");
  assert.match(fetched.headers.get("content-disposition"), /^inline;/);
  assert.equal(fetched.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await fetched.arrayBuffer()), png);
  assert.equal((await read(otherWorker)).status, 404);

  const { messages } = await request("chat/messages", { actor: worker, query: { roomId: room.id } });
  assert.equal(messages.at(-1).file.id, message.file.id);
  await request("chat/edit", { actor: staff, body: { roomId: room.id, id: message.id, text: "바꾼 이름" }, status: 400 });

  const library = await request("chat/files", { actor: worker });
  assert.deepEqual(library.files.map(file => [file.id, file.roomId, file.name, file.image, file.mine]), [[message.file.id, room.id, "매장 사진.png", true, false]]);
  assert.equal(library.files[0].roomName, "내부 직원");
  assert.deepEqual((await request("chat/files", { actor: otherWorker })).files, []);

  const checked = await request("chat/react", { actor: worker, body: { roomId: room.id, id: message.id, emoji: "✅", active: true } });
  assert.deepEqual(checked.message.reactions, [{ emoji: "✅", count: 1, mine: true }]);

  await request("chat/delete", { actor: staff, body: { roomId: room.id, id: message.id } });
  assert.equal((await read(worker)).status, 404);
  assert.equal((await read(staff)).status, 404);
  assert.deepEqual((await request("chat/files", { actor: staff })).files, []);
});

test("room list counts unread messages until the room is opened", async t => {
  const { request, env, staff, worker } = await fixture(t);
  env.MW_LAYOUT_WORKSPACES = staff.workspace;
  const { room } = await request("chat/create", { actor: staff, body: { kind: "direct", memberId: worker.id } });
  const unread = async actor => (await request("chat/rooms", { actor })).rooms.find(item => item.id === room.id).unread;
  assert.equal(await unread(worker), 0);
  for (const text of ["하나", "둘", "셋"]) await request("chat/post", { actor: staff, body: { roomId: room.id, requestId: crypto.randomUUID(), text } });
  assert.equal(await unread(worker), 3);
  assert.equal(await unread(staff), 0, "own messages never count");
  const opened = await request("chat/messages", { actor: worker, query: { roomId: room.id } });
  assert.equal(opened.room.unread, 0);
  assert.equal(await unread(worker), 0);
  const { message } = await request("chat/post", { actor: staff, body: { roomId: room.id, requestId: crypto.randomUUID(), text: "넷" } });
  assert.equal(await unread(worker), 1);
  await request("chat/delete", { actor: staff, body: { roomId: room.id, id: message.id } });
  assert.equal(await unread(worker), 0, "deleted messages drop out of the count");
});
