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
  const env = { DB, MW_LAYOUT_WORKSPACES: "off", MW_COLLAB_WORKSPACES: "off" };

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
  for (const allowlist of ["off", outside.workspace]) {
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

  // Store chat edit/delete: authors edit their own text; authors and admins soft-delete; reactions and quotes follow.
  const change = (action, token, body, status) => request(`store-chat/${action}`, { token, body: { ...staffChannel, ...body }, status });
  const postRequest = crypto.randomUUID();
  const draft = (await request("store-chat/post", { token: worker.token, body: { ...staffChannel, text: "오타 있는 글", requestId: postRequest } })).message;
  assert.equal(draft.mine, true);
  assert.equal((await change("edit", owner.token, { id: draft.id, text: "남의 글 수정" }, 409)).error, "not-author");
  const edited = (await change("edit", worker.token, { id: draft.id, text: "고친 글" })).message;
  assert.deepEqual([edited.text, edited.edited, edited.deleted], ["고친 글", true, false]);
  const retried = (await request("store-chat/post", { token: worker.token, body: { ...staffChannel, text: "오타 있는 글", requestId: postRequest } })).message;
  assert.equal(retried.id, draft.id);
  await request("store-chat/react", { token: owner.token, body: { ...staffChannel, id: draft.id, emoji: "👍", active: true } });
  const quoting = (await request("store-chat/post", { token: owner.token, body: { ...staffChannel, text: "답장", quoteId: draft.id, requestId: crypto.randomUUID() } })).message;
  assert.equal((await change("delete", otherStaff.token, { id: draft.id }, 409)).error, "not-author");
  assert.equal((await change("delete", worker.token, { id: posted.message.id, channel: "orders" }, 403)).error, "forbidden");
  const removed = (await change("delete", owner.token, { id: draft.id })).message;
  assert.deepEqual([removed.text, removed.deleted, removed.edited, removed.reactions], ["", true, false, []]);
  assert.equal((await change("delete", worker.token, { id: draft.id })).message.deleted, true);
  assert.equal((await change("edit", worker.token, { id: draft.id, text: "되살리기" }, 409)).error, "message-deleted");
  assert.deepEqual((await request("store-chat/react", { token: owner.token, body: { ...staffChannel, id: draft.id, emoji: "👍", active: true } })).message.reactions, []);
  const listed = (await request("store-chat/list", { token: worker.token, query: staffChannel })).messages;
  assert.equal(listed.find(m => m.id === draft.id).deleted, true);
  assert.deepEqual(listed.find(m => m.id === quoting.id).quote, { id: draft.id, authorName: draft.authorName, text: "", deleted: true });
  assert.equal(DB.raw.prepare("SELECT count(*) AS n FROM sp_store_chat_reaction WHERE message_id=?").get(draft.id).n, 0);
  const own = (await request("store-chat/post", { token: worker.token, body: { ...staffChannel, text: "내가 지울 글", requestId: crypto.randomUUID() } })).message;
  assert.equal((await change("delete", worker.token, { id: own.id })).message.deleted, true);
  const outsideChat = await request("store-chat/delete", { token: outside.token, body: { ...staffChannel, id: own.id }, status: 403 });
  assert.equal(outsideChat.error, "feature-disabled");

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
  env.MW_COLLAB_WORKSPACES = "off";
  await request("files/download", { token: owner.token, query: { id: file.id }, status: 403 });
  assert.equal((await request("chat/rooms", { token: owner.token })).enabled, false);
  env.MW_COLLAB_WORKSPACES = owner.workspace;
  assert.equal((await request("files/list", { token: owner.token })).files[0].id, file.id);
  // Purchase orders: delete only before any receipt; staff only their own request, admins any.
  env.MW_LAYOUT_WORKSPACES = owner.workspace;
  const supply = (await request("sp/sup/save", { token: owner.token, body: { branch_id: store.id, name: "가상 소모품", qty: 3, min_qty: 1, unit: "개" } })).supply;
  const orderRequest = (token, qty) => request("sp/order/request", { token, body: { storeId: store.id, supplyId: supply.id, qty, requestId: crypto.randomUUID() } });
  const deleteOrder = (token, id, status) => request("sp/order/delete", { token, body: { storeId: store.id, id }, status });
  const mine = (await orderRequest(teammate.token, 2)).order;
  assert.equal(mine.requestedMemberId, teammate.id);
  assert.equal((await deleteOrder(otherStaff.token, mine.id, 403)).error, "forbidden");
  await deleteOrder(worker.token, mine.id, 403);
  assert.equal((await deleteOrder(teammate.token, mine.id)).deleted, mine.id);
  assert.equal((await deleteOrder(teammate.token, mine.id, 404)).error, "not-found");
  const confirmed = (await orderRequest(teammate.token, 4)).order;
  await request("sp/order/confirm", { token: owner.token, body: { storeId: store.id, id: confirmed.id } });
  const received = (await orderRequest(teammate.token, 5)).order;
  await request("sp/order/confirm", { token: owner.token, body: { storeId: store.id, id: received.id } });
  await request("sp/order/receive", { token: owner.token, body: { storeId: store.id, id: received.id, qty: 2, requestId: crypto.randomUUID() } });
  assert.equal((await deleteOrder(owner.token, received.id, 409)).error, "has-receipts");
  assert.equal((await deleteOrder(owner.token, confirmed.id)).deleted, confirmed.id);
  const orders = (await request("sp/orders", { token: owner.token, query: { storeId: store.id } })).orders;
  assert.deepEqual(orders.map(order => order.id), [received.id]);
  assert.equal(DB.raw.prepare("SELECT qty FROM sp_sup WHERE id=?").get(supply.id).qty, 5);
  env.MW_LAYOUT_WORKSPACES = "off";
  const status = await request("status");
  assert.equal(status.staging, undefined);
  assert.ok(DB.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='mw_file'").get());
  assert.equal(DB.raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='store_vault'").get(), undefined);
});
