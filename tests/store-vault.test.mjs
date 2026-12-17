import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const HOST = "https://staging.myworks.ai.kr";
const LOCAL_ACCOUNT_PASSWORD = "vault-local-account-only";
const OTHER_ADMIN_PASSWORD = "vault-different-admin-only";
const STORE_A = "s_vault_test_a";
const STORE_B = "s_vault_test_b";
const REMOVED_STORE = "s_vault_test_removed";

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), "myworks-vault-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const modulePath = join(directory, "middleware.mjs");
  await copyFile(new URL("../functions/_middleware.js", import.meta.url), modulePath);
  const { onRequest } = await import(pathToFileURL(modulePath).href);
  const DB = makeD1();
  t.after(() => DB.raw.close());
  DB.raw.exec(await readFile(new URL("../.github/staging/initialize.sql", import.meta.url), "utf8"));
  const env = { DB, MW_ENV: "staging", MW_LAYOUT_WORKSPACES: "off", MW_COLLAB_WORKSPACES: "off" };

  async function request(path, { actor, query, body, method = body === undefined ? "GET" : "POST", status = 200, live = false } = {}) {
    const url = new URL(path === "mcp" ? "/mcp" : `/api/${path}`, live ? "https://myworks.ai.kr" : HOST);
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
    assert.equal(response.status, status, `${method} ${path} (${data.error || "ok"})`);
    return { data, headers: response.headers };
  }
  async function login(loginId, accountPassword = LOCAL_ACCOUNT_PASSWORD) {
    const { data: { token } } = await request("login", { body: { loginId, pw: accountPassword } });
    const { data: { me: id, ws } } = await request("state", { actor: { token } });
    return { token, id, workspace: ws.id, accountPassword };
  }
  const { data: { token } } = await request("owner-setup", {
    body: { loginId: "vault-owner", pw: LOCAL_ACCOUNT_PASSWORD, name: "금고 관리자", workspace: "금고 로컬 테스트" }
  });
  const { data: { me: id, ws } } = await request("state", { actor: { token } });
  const owner = { token, id, workspace: ws.id, accountPassword: LOCAL_ACCOUNT_PASSWORD };

  async function member(loginId, name, role, accountPassword = LOCAL_ACCOUNT_PASSWORD) {
    await request("member/create", { actor: owner, body: { loginId, pw: accountPassword, name, role } });
    return login(loginId, accountPassword);
  }
  const admin = await member("vault-admin", "운영 관리자", "admin", OTHER_ADMIN_PASSWORD);
  const assignedStaff = await member("vault-assigned", "매장 배정 직원", "staff");
  const otherStaff = await member("vault-other-staff", "매장 미배정 직원", "staff");
  const worker = await member("vault-worker", "현장 근무자", "worker");
  const partner = await member("vault-partner", "협력사", "partner");

  function putStore(id, name, memberIds = []) {
    return { kind: "store", id, data: { id, name, status: "운영중", managerId: owner.id, memberIds } };
  }
  await request("push", { actor: owner, body: { ops: [
    putStore(STORE_A, "금고 A점", [assignedStaff.id, worker.id]), putStore(STORE_B, "금고 B점"), putStore(REMOVED_STORE, "금고 폐점")
  ] } });
  await request("push", { actor: owner, body: { ops: [{ kind: "store", id: REMOVED_STORE, deleted: true }] } });

  await request("admin/settings", { actor: owner, body: { op: "save", settings: { signup: "open" } } });
  await request("signup", { body: {
    mode: "new", workspace: "다른 금고 팀", loginId: "vault-outside", pw: LOCAL_ACCOUNT_PASSWORD, name: "다른 팀 관리자",
    contact: "vault-outside@example.invalid", agree: true
  } });
  const outside = await login("vault-outside");
  await request("push", { actor: outside, body: { ops: [putStore(STORE_A, "별도 팀 같은 ID 매장")] } });

  return { DB, env, request, login, owner, admin, assignedStaff, otherStaff, worker, partner, outside };
}

const randomKey = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");
const credential = (name, changes = {}) => ({
  name,
  login: "synthetic-vault-login",
  password: "  synthetic-only-38-연습!  ",
  url: "https://vault-synthetic-data.example.invalid/",
  note: "합성 금고 메모 보기 전 공개 금지",
  ...changes
});

function assertNoSecret(data, secret, fields = ["login", "password", "url", "note"]) {
  const serialized = JSON.stringify(data);
  for (const field of fields) {
    assert.equal(serialized.includes(secret[field]), false, `response leaks synthetic ${field}`);
  }
}

test("store credential vault isolates access and secret storage", async t => {
  const { DB, env, request, login, owner, admin, assignedStaff, otherStaff, worker, partner, outside } = await fixture(t);
  const vault = (path, options) => request(`store-vault/${path}`, options);
  const list = (actor, storeId, options = {}) => vault("list", { actor, query: { storeId }, ...options });
  const save = (actor, storeId, input, options = {}) => vault("save", { actor, body: { storeId, ...input }, ...options });
  const reveal = (actor, storeId, id, { accountPassword = actor?.accountPassword, ...options } = {}) => vault("reveal", {
    actor, body: { storeId, id, accountPassword }, ...options
  });
  const bulk = (actor, storeId, requestId, entries, options = {}) => vault("import", {
    actor, body: { storeId, requestId, entries }, ...options
  });
  const remove = (actor, storeId, entry, options = {}) => vault("delete", {
    actor, body: { storeId, id: entry.id, revision: entry.revision }, ...options
  });
  const newRequest = data => ({ ...data, requestId: crypto.randomUUID() });
  const original = credential("연습 예약 서비스");
  const key = randomKey();
  let primary, second;

  await t.test("staging and store gates fail closed before key-dependent operations", async () => {
    await list(undefined, STORE_A, { status: 401 });
    await list(owner, STORE_A, { status: 403 });
    env.MW_LAYOUT_WORKSPACES = `${owner.workspace},${outside.workspace}`;
    assert.equal((await list(owner, STORE_A, { status: 503 })).data.error, "vault-unavailable");
    env.MW_STORE_VAULT_KEY = "synthetic-malformed-key";
    assert.equal((await list(owner, STORE_A, { status: 503 })).data.error, "vault-unavailable");
    env.MW_STORE_VAULT_KEY = Buffer.alloc(31).toString("base64");
    await save(owner, STORE_A, newRequest(original), { status: 503 });
    env.MW_STORE_VAULT_KEY = key;
    await list(owner, STORE_A, { status: 403, live: true });
    await list(owner, "s_vault_missing", { status: 404 });
    await list(owner, REMOVED_STORE, { status: 404 });
    await vault("list", { actor: owner, body: { storeId: STORE_A }, status: 405 });
    for (const actor of [worker, partner]) {
      await list(actor, STORE_A, { status: 403 });
      await save(actor, STORE_A, newRequest(original), { status: 403 });
    }
    const empty = await vault("list", { actor: owner });
    assert.equal(empty.data.canEdit, true);
    assert.deepEqual(empty.data.entries, []);
    assert.deepEqual(new Set(empty.data.stores.map(store => store.id)), new Set([STORE_A, STORE_B]));
  });

  await t.test("entry metadata is separate from secrets and writes can be retried once", async () => {
    const input = newRequest(original);
    const pair = await Promise.all([save(owner, STORE_A, input), save(owner, STORE_A, input)]);
    primary = pair[0].data.entry;
    assert.deepEqual(pair[1].data.entry, primary);
    assert.deepEqual(Object.keys(primary).sort(), ["createdAt", "id", "login", "name", "revision", "storeId", "updatedAt", "url"]);
    assert.deepEqual([primary.name, primary.storeId, primary.login, primary.url], [original.name, STORE_A, original.login, original.url]);
    assertNoSecret(pair[0].data, original, ["password", "note"]);
    assert.equal((await save(owner, STORE_A, { ...input, note: "다른 메모" }, { status: 409 })).data.error, "request-conflict");
    second = (await save(owner, STORE_B, newRequest({ ...original, name: "연습 발주 서비스" }))).data.entry;
    assert.notEqual(primary.id, second.id);
    assert.equal((await vault("list", { actor: owner })).data.entries.length, 2);

    const manager = await list(admin, STORE_A);
    assert.deepEqual(manager.data.entries, [primary]);
    assert.match(manager.headers.get("cache-control"), /no-store/i);
    assertNoSecret(manager.data, original, ["password", "note"]);
    for (const actor of [assignedStaff, otherStaff]) {
      const staffList = await list(actor, STORE_A);
      assert.equal(staffList.data.canEdit, false);
      assert.deepEqual(staffList.data.entries, [primary]);
      assertNoSecret(staffList.data, original, ["password", "note"]);
      await reveal(actor, STORE_A, primary.id, { status: 403 });
      await save(actor, STORE_A, newRequest(original), { status: 403 });
      await remove(actor, STORE_A, primary, { status: 403 });
      await bulk(actor, STORE_A, crypto.randomUUID(), [original], { status: 403 });
    }
    assert.deepEqual((await list(outside, STORE_A)).data.entries, []);
    await reveal(outside, STORE_A, primary.id, { status: 404 });
    await reveal(owner, STORE_B, primary.id, { status: 404 });
    await reveal(owner, STORE_A, second.id, { status: 404 });
    await vault("reveal", { actor: owner, query: { storeId: STORE_A, id: primary.id }, status: 405 });
    assert.equal((await reveal(owner, STORE_A, primary.id, { accountPassword: "wrong-local-account", status: 403 })).data.error, "invalid-password");
    assert.equal((await reveal(admin, STORE_A, primary.id, { accountPassword: owner.accountPassword, status: 403 })).data.error, "invalid-password");
    const { data, headers } = await reveal(admin, STORE_A, primary.id);
    const { name, ...secret } = original;
    assert.deepEqual(data, { ok: true, secret });
    assert.match(headers.get("cache-control"), /no-store/i);
  });

  await t.test("stored envelopes use fresh nonces and need the original key and record context", async () => {
    const row = id => DB.raw.prepare(`SELECT metadata_iv, metadata_cipher, secret_iv, secret_cipher FROM store_vault_entry WHERE ws=? AND id=?`)
      .get(owner.workspace, id);
    const left = row(primary.id), right = row(second.id);
    assert.ok(left && right);
    assertNoSecret([left, right], original);
    assertNoSecret(DB.raw.prepare("SELECT * FROM store_vault_operation").all(), original);
    const nonces = [left.metadata_iv, left.secret_iv, right.metadata_iv, right.secret_iv];
    assert.equal(new Set(nonces).size, nonces.length);
    for (const nonce of nonces) assert.equal(Buffer.from(nonce, "base64").length, 12);
    assert.notEqual(left.secret_cipher, right.secret_cipher);
    for (const ciphertext of [left.metadata_cipher, left.secret_cipher, right.metadata_cipher, right.secret_cipher]) {
      for (const field of ["login", "password", "url", "note"]) {
        assert.equal(Buffer.from(ciphertext, "base64").includes(Buffer.from(original[field])), false);
      }
    }

    env.MW_STORE_VAULT_KEY = randomKey();
    try {
      assert.equal((await list(owner, STORE_A, { status: 503 })).data.error, "vault-unavailable");
      await save(owner, STORE_A, newRequest(credential("잘못된 키에서 쓰기 금지")), { status: 503 });
      await reveal(owner, STORE_A, primary.id, { status: 503 });
      await bulk(owner, STORE_A, crypto.randomUUID(), [credential("잘못된 키에서 가져오기 금지")], { status: 503 });
      await remove(owner, STORE_A, primary, { status: 503 });
    } finally {
      env.MW_STORE_VAULT_KEY = key;
    }
    assert.deepEqual((await list(owner, STORE_A)).data.entries, [primary]);
    assert.equal((await reveal(owner, STORE_A, primary.id)).data.secret.password, original.password);

    const replaceEnvelope = DB.raw.prepare("UPDATE store_vault_entry SET secret_iv=?,secret_cipher=? WHERE ws=? AND id=?");
    replaceEnvelope.run(right.secret_iv, right.secret_cipher, owner.workspace, primary.id);
    try {
      const swapped = await reveal(owner, STORE_A, primary.id, { status: 503 });
      assert.equal(swapped.data.error, "vault-unavailable");
      assertNoSecret(swapped.data, original);
    } finally {
      replaceEnvelope.run(left.secret_iv, left.secret_cipher, owner.workspace, primary.id);
    }
  });

  await t.test("edits preserve password when omitted and reject stale or unsafe changes", async () => {
    for (const url of ["javascript:alert(1)", "https://user:local@example.invalid/", "https://example.invalid/?token=local-only"]) {
      await save(owner, STORE_A, newRequest(credential("검증용 URL", { url })), { status: 400 });
    }
    const old = primary;
    const changed = newRequest({ id: old.id, revision: old.revision, name: old.name, login: "synthetic-updated-login", url: old.url });
    primary = (await save(admin, STORE_A, changed)).data.entry;
    assert.notEqual(primary.revision, old.revision);
    assert.equal(primary.login, changed.login);
    assert.equal((await reveal(owner, STORE_A, primary.id)).data.secret.password, original.password);
    assert.equal((await save(admin, STORE_A, newRequest(changed), { status: 409 })).data.error, "stale-entry");
    assert.deepEqual((await list(owner, STORE_A)).data.entries, [primary]);
  });

  await t.test("bulk imports reject invalid rows atomically and do not duplicate on retry", async () => {
    const importId = crypto.randomUUID();
    const first = credential("가상 입고 사이트", { login: "local-import-only-user" });
    const invalid = credential("가상 빈 비밀번호", { password: "" });
    await bulk(owner, STORE_B, importId, [first, invalid], { status: 400 });
    assert.deepEqual((await list(owner, STORE_B)).data.entries, [second]);
    await bulk(owner, REMOVED_STORE, importId, [first], { status: 404 });
    await bulk(owner, STORE_B, importId, [], { status: 400 });
    await bulk(owner, STORE_B, importId, Array.from({ length: 101 }, (_, i) => credential(`초과 ${i}`)), { status: 400 });
    const many = Array.from({ length: 100 }, (_, i) => credential(`가상 대량 기록 ${i}`));
    const records = [first, ...many.slice(0, 99)];
    const results = await Promise.all([bulk(owner, STORE_B, importId, records), bulk(owner, STORE_B, importId, records)]);
    assert.deepEqual(results.map(result => result.data.imported), [100, 100]);
    assertNoSecret(results[0].data, first);
    assert.equal((await bulk(owner, STORE_B, importId, [first], { status: 409 })).data.error, "request-conflict");
    const entries = (await list(owner, STORE_B)).data.entries;
    assert.equal(entries.length, 101);
    assert.equal(new Set(entries.map(entry => entry.id)).size, 101);
    const nonceRows = DB.raw.prepare("SELECT metadata_iv,secret_iv FROM store_vault_entry WHERE ws=? AND store_id=?")
      .all(owner.workspace, STORE_B);
    const nonces = nonceRows.flatMap(row => [row.metadata_iv, row.secret_iv]);
    assert.equal(new Set(nonces).size, 202);
    const imported = entries.find(entry => entry.name === first.name);
    assert.equal((await reveal(owner, STORE_B, imported.id)).data.secret.login, first.login);
    await remove(assignedStaff, STORE_B, imported, { status: 403 });
    await remove(admin, STORE_B, imported);
    await reveal(admin, STORE_B, imported.id, { status: 404 });
    assert.equal((await list(owner, STORE_B)).data.entries.length, 100);
  });

  await t.test("backups, sync, export, and AI routes do not expose vault credentials", async () => {
    for (const path of ["state", "sync", "backup"]) {
      const { data } = await request(path, { actor: owner });
      assertNoSecret(data, { ...original, login: primary.login });
      assert.equal(JSON.stringify(data).includes(primary.id), false);
    }
    const { data: { tables } } = await request("admin/export", { actor: owner, body: { op: "tables" } });
    assert.ok(tables.every(name => !name.includes("vault")));
    await request("admin/export", { actor: owner, body: { table: "store_vault_entry" }, status: 400 });
    for (const path of ["ai/workspace", "mcp"]) {
      const { data } = await request(path, { actor: owner, status: 403 });
      assert.equal(data.error, "staging-integration-disabled");
      assertNoSecret(data, original);
    }
  });

  await t.test("invalid password attempts are limited across a manager's sessions and stores", async () => {
    const otherSession = await login("vault-admin", OTHER_ADMIN_PASSWORD);
    for (let i = 0; i < 5; i++) {
      const result = await reveal(admin, STORE_A, primary.id, { accountPassword: "not-the-local-manager-password", status: 403 });
      assert.equal(result.data.error, "invalid-password");
    }
    const result = await reveal(otherSession, STORE_B, second.id, { status: 429 });
    assert.equal(result.data.error, "vault-locked");
    assertNoSecret(result.data, original);
    assert.equal((await reveal(owner, STORE_A, primary.id)).data.secret.password, original.password);
  });

  await t.test("revoked roles and removed stores cannot reveal existing entries", async () => {
    await request("member/update", { actor: owner, body: { id: admin.id, role: "staff" } });
    assert.equal((await list(admin, STORE_A)).data.canEdit, false);
    await reveal(admin, STORE_A, primary.id, { status: 403 });
    await request("push", { actor: owner, body: { ops: [{ kind: "store", id: STORE_B, deleted: true }] } });
    await list(owner, STORE_B, { status: 404 });
    await reveal(owner, STORE_B, second.id, { status: 404 });
    assert.deepEqual((await vault("list", { actor: owner })).data.entries, [primary]);
  });
});
