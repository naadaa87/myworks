// Run with Node 22.13+ and add --browser to exercise the app in local Chromium.
// Browser mode supports NODE_PATH for Playwright and CHROME for its executable.
// Use --serve to open an isolated staging preview with synthetic data on loopback.
import assert from "node:assert/strict";
import { once } from "node:events";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { makeD1 } from "./d1-local.mjs";

const ROOT = new URL("../", import.meta.url);
const PW = "local-layout-test-only";
const STORE_A = "s_layout_a";
const STORE_B = "s_layout_b";
const STORE_C = "s_layout_c";
const STORE_C_NAME = "배치 C 지점";
const STORE_C_SUPPLY = "C 세제";
const PROJECT_SHARED = { id: "p_layout_shared", name: "배치 공동 프로젝트" };
const PROJECT_PRIVATE = { id: "p_layout_private", name: "배치 관리자 전용 프로젝트" };
const PROJECT_DOCUMENT = { title: "연결된 프로젝트 자료", url: "https://example.invalid/project-guide.pdf" };
const STORE_DOCUMENT = { title: "연결된 매장 자료", url: "https://example.invalid/store-guide.pdf" };
const STORE_PAGE_FIXTURES = [
  { id: STORE_A, name: "배치 A 지점", customer: "A 가상 예약자", supply: "A 원두", task: "A 지점 업무 보존", slot: "day", quantity: 2 },
  { id: STORE_B, name: "배치 B 지점", customer: "B 가상 예약자", supply: "B 종이컵", task: "B 지점 별도 업무", slot: "night", quantity: 8 },
];
const browserTest = process.argv.includes("--browser");
const servePreview = process.argv.includes("--serve");
const DB = makeD1();
const env = { DB, MW_LAYOUT_WORKSPACES: "off", MW_COLLAB_WORKSPACES: "off" };
const dir = await mkdtemp(join(tmpdir(), "mw-layout-test-"));
const middleware = join(dir, "middleware.mjs");
let onRequest;

async function request(path, body, token) {
  const url = new URL(`/api/${path}`, "http://localhost");
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (body) headers.set("content-type", "application/json");
  const req = new Request(url, { headers, method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined });
  const response = await onRequest({ request: req, env, next: () => null });
  return { status: response.status, data: await response.json() };
}

async function expect(path, body, token, status = 200) {
  const result = await request(path, body, token);
  assert.equal(result.status, status, `${path}: ${JSON.stringify(result.data)}`);
  return result.data;
}

const readPrefs = (token, storeId, status) => expect(`ui/prefs${storeId ? `?storeId=${encodeURIComponent(storeId)}` : ""}`, null, token, status);
const savePrefs = (token, prefs, storeId, status) => expect("ui/prefs", storeId ? { prefs, storeId } : { prefs }, token, status);
const resetPrefs = (token, storeId) => expect("ui/prefs", storeId ? { reset: true, storeId } : { reset: true }, token);
const readStorePage = (token, storeId, page, status) => expect(`sp/store-page?${new URLSearchParams({ storeId, page })}`, null, token, status);
const readOrders = (token, filter, status) => expect(`sp/orders?${new URLSearchParams(filter)}`, null, token, status);
const readOrderDetail = (token, storeId, id, status) => expect(`sp/order/detail?${new URLSearchParams({ storeId, id })}`, null, token, status);
const readReservationOverview = (token, month, status) => expect(`sp/res/overview?${new URLSearchParams({ month })}`, null, token, status);
const saveReservationPayment = (token, body, status) => expect("sp/res/payment", body, token, status);
const readLaborOverview = (token, month, status) => expect(`pp/store-overview?${new URLSearchParams({ month })}`, null, token, status);
const readVendorBills = (token, status) => expect("os/vendor/bills", null, token, status);
const vendorQuery = (token, action, filter, status) => expect(`os/vendor/${action}?${new URLSearchParams(filter)}`, null, token, status);
const vendorAction = (token, action, body, status) => expect(`os/vendor/${action}`, body, token, status);
const readCashflow = (token, options, status) => expect(`store-cashflow/overview?${new URLSearchParams(options)}`, null, token, status);
const readStockAlerts = (token, days, status) => expect(`sp/stock/alerts${days === undefined ? "" : `?${new URLSearchParams({ days })}`}`, null, token, status);
const readStockLots = (token, storeId, supplyId, status) => expect(`sp/stock/lots?${new URLSearchParams({ storeId, supplyId })}`, null, token, status);
const saveStockLot = (token, input, status) => expect("sp/stock/lot/save", input, token, status);
const offsetDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const chatQuery = (token, action, filter, status) => expect(`store-chat/${action}${filter ? `?${new URLSearchParams(filter)}` : ""}`, null, token, status);
const chatAction = (token, action, body, status) => expect(`store-chat/${action}`, body, token, status);

async function seed() {
  const owner = await expect("owner-setup", { loginId: "layout-owner", pw: PW, name: "관리자", workspace: "지점 배치 시험" });
  const ownerState = await expect("state", null, owner.token);
  const ids = {};
  const actors = { admin: owner.token };
  const supplies = {};
  for (const [role, name] of [["staff", "직원"], ["worker", "현장 근무자"], ["facility", "시설 담당자"], ["partner", "협력사"]]) {
    const loginId = `layout-${role}`;
    const created = await expect("member/create", { loginId, pw: PW, name, role }, owner.token);
    ids[role] = created.member.id;
    actors[role] = (await expect("login", { loginId, pw: PW })).token;
  }
  const now = new Date().toISOString();
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  await expect("push", { ops: [
    ...[PROJECT_SHARED, PROJECT_PRIVATE].map(project => ({
      kind: "project", id: project.id, data: {
        ...project, status: "진행중", brand: "테스트", priority: "보통", ownerId: ownerState.me,
        memberIds: project === PROJECT_SHARED ? [ids.staff] : [], startDate: today, dueDate: "",
        goals: [], links: project === PROJECT_PRIVATE ? [PROJECT_DOCUMENT] : [], createdAt: now, updatedAt: now,
      },
    })),
    { kind: "store", id: STORE_A, data: { id: STORE_A, name: "배치 A 지점", brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [ids.partner], status: "운영중", monthlyTarget: 1000000, checkCycleDays: 7, createdAt: now, updatedAt: now, checks: [], notes: "A 지점 메모" } },
    { kind: "store", id: STORE_B, data: { id: STORE_B, name: "배치 B 지점", brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [], status: "운영중", checkCycleDays: 7, createdAt: now, updatedAt: now, checks: [], notes: "B 지점 메모", links: [STORE_DOCUMENT] } },
    { kind: "store", id: STORE_C, data: { id: STORE_C, name: STORE_C_NAME, brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [ids.facility], status: "오픈준비", checkCycleDays: 14, createdAt: now, updatedAt: now, checks: [], notes: "C 지점 메모" } },
    { kind: "task", id: "t_layout_a", data: { id: "t_layout_a", storeId: STORE_A, title: STORE_PAGE_FIXTURES[0].task, status: "대기", assigneeId: ids.staff, createdAt: now, updatedAt: now } },
    { kind: "task", id: "t_layout_b", data: { id: "t_layout_b", storeId: STORE_B, title: STORE_PAGE_FIXTURES[1].task, status: "대기", assigneeId: ids.staff, createdAt: now, updatedAt: now } },
  ] }, owner.token);
  for (const store of STORE_PAGE_FIXTURES) {
    await expect("sp/prof", { sid: store.id, on: 1, type: "space" }, owner.token);
    await expect("sp/res/save", { branch_id: store.id, res_date: today, slot: store.slot, status: "확정", customer: store.customer, amount: 150000 }, owner.token);
    const { supply } = await expect("sp/sup/save", { branch_id: store.id, name: store.supply, qty: store.quantity, min_qty: 5, unit: "개" }, owner.token);
    supplies[store.id] = supply;
  }
  // 새 매장은 등록과 함께 마이스토어가 시작돼요. C 지점은 '시작하지 않은 매장'을 검증하려고 꺼요
  const storeCStarted = () => JSON.parse(DB.raw.prepare("SELECT d FROM sp_prof WHERE sid=?").get(STORE_C)?.d || "{}").on;
  assert.equal(storeCStarted(), 1, "새로 등록한 매장은 마이스토어가 바로 시작돼요");
  await expect("sp/prof", { sid: STORE_C, on: 0 }, owner.token);
  await expect("push", { ops: [{ kind: "store", id: STORE_C, data: { id: STORE_C, name: STORE_C_NAME, brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [ids.facility], status: "오픈준비", checkCycleDays: 7 } }] }, owner.token);
  assert.equal(storeCStarted(), 0, "이미 있는 매장을 고쳐도 마이스토어 설정은 그대로예요");
  supplies[STORE_C] = (await expect("sp/sup/save", { branch_id: STORE_C, name: STORE_C_SUPPLY, qty: 4, min_qty: 5, unit: "개" }, owner.token)).supply;
  supplies.common = (await expect("sp/sup/save", { name: "공통 보충품", qty: 12, min_qty: 5, unit: "개" }, owner.token)).supply;
  await expect("admin/settings", { op: "save", settings: { signup: "open" } }, owner.token);
  await expect("signup", { mode: "new", workspace: "별도 워크스페이스", name: "별도 관리자", loginId: "layout-outside", pw: PW, contact: "outside@example.invalid", agree: true });
  actors.outside = (await expect("login", { loginId: "layout-outside", pw: PW })).token;
  return { actors, supplies, memberIds: ids, workspace: ownerState.ws.id, otherWorkspace: (await expect("state", null, actors.outside)).ws.id };
}

async function checkApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const menuDefaults = { hidden: [] };
  const storeDefaults = { order: [], hidden: [] };

  await readPrefs(undefined, undefined, 401);
  assert.equal((await readPrefs(admin)).enabled, false);
  assert.deepEqual((await readPrefs(admin, STORE_A)).prefs, storeDefaults);
  await savePrefs(admin, { hidden: ["projects"] }, undefined, 403);
  await readStorePage(admin, STORE_A, "reservations", 403);
  assert.equal((await readReservationOverview(admin, "2025-01", 403)).error, "feature-disabled");
  assert.equal((await saveReservationPayment(admin, { storeId: STORE_A, id: "r_unavailable", deposit: 0, balance: 0, revision: null }, 403)).error, "feature-disabled");
  assert.equal((await readVendorBills(admin, 403)).error, "feature-disabled");
  assert.equal((await chatQuery(admin, "stores", null, 403)).error, "feature-disabled");

  env.MW_LAYOUT_WORKSPACES = workspace;
  assert.equal((await readPrefs(admin)).enabled, true);
  assert.deepEqual((await readPrefs(admin)).prefs, menuDefaults);
  assert.deepEqual((await readPrefs(staff, STORE_A)).prefs, storeDefaults);
  for (const token of [worker, facility, partner, outside]) {
    assert.equal((await readPrefs(token)).enabled, false);
    await savePrefs(token, { hidden: ["projects"] }, undefined, 403);
    await savePrefs(token, { hidden: ["tasks"] }, STORE_A, 403);
  }
  for (const [index, store] of STORE_PAGE_FIXTURES.entries()) {
    const token = index === 0 ? admin : staff;
    const { reservations, booking } = await readStorePage(token, store.id, "reservations");
    const { items } = await readStorePage(token, store.id, "inventory");
    assert.deepEqual(reservations.map(({ branch_id, customer }) => [branch_id, customer]), [[store.id, store.customer]]);
    assert.deepEqual(booking, { enabled: true, kind: "space" });
    assert.deepEqual(items.map(({ branch_id, name, qty }) => [branch_id, name, qty]), [[store.id, store.supply, store.quantity]]);
  }
  const inactiveStore = await readStorePage(admin, STORE_C, "reservations");
  assert.deepEqual(inactiveStore.booking, { enabled: false, kind: "" });
  assert.deepEqual(inactiveStore.reservations, []);
  await readStorePage(undefined, STORE_A, "reservations", 401);
  await readStorePage(worker, STORE_A, "reservations", 403);
  await readStorePage(facility, STORE_A, "inventory", 403);
  await readStorePage(partner, STORE_A, "inventory", 403);
  await readStorePage(admin, STORE_A, "unknown", 400);
  await readStorePage(admin, "s_missing", "reservations", 404);

  await savePrefs(admin, { hidden: ["projects", "projects", "unknown-nav"] });
  assert.deepEqual((await readPrefs(admin)).prefs.hidden, ["projects"]);
  assert.deepEqual((await readPrefs(staff)).prefs, menuDefaults);
  await savePrefs(staff, { hidden: ["plan"] });
  assert.deepEqual((await readPrefs(staff)).prefs.hidden, ["plan"]);
  assert.deepEqual((await readPrefs(admin)).prefs.hidden, ["projects"]);

  // 휴대폰 하단 탭: 순서를 지키고, 모르는 키·중복은 버리고, 최대 5개, 메뉴만 저장해도 그대로, 빈 목록이면 기본 배치로
  await savePrefs(admin, { hidden: ["projects"], tabbar: ["stores", "chat", "plan", "chat", "unknown-nav"] });
  assert.deepEqual((await readPrefs(admin)).prefs, { hidden: ["projects"], tabbar: ["stores", "chat", "plan"] });
  await savePrefs(admin, { hidden: ["projects"] });
  assert.deepEqual((await readPrefs(admin)).prefs.tabbar, ["stores", "chat", "plan"]);
  assert.equal((await readPrefs(staff)).prefs.tabbar, undefined);
  await savePrefs(admin, { hidden: ["projects"], tabbar: ["dashboard", "plan", "projects", "stores", "board", "chat"] });
  assert.deepEqual((await readPrefs(admin)).prefs.tabbar, ["dashboard", "plan", "projects", "stores", "board"]);
  await savePrefs(admin, { order: [], hidden: [], tabbar: ["stores"] }, STORE_A, 400);
  await savePrefs(admin, { hidden: [], tabbar: "stores" }, undefined, 400);
  await savePrefs(admin, { hidden: ["projects"], tabbar: [] });
  assert.deepEqual((await readPrefs(admin)).prefs, { hidden: ["projects"] });

  // 매장 탭 숨김은 워크스페이스 공용이에요: 관리자만 저장하고, 알 수 없는 키는 버리고, 모든 구성원이 같은 값을 읽어요
  const saveStoreTabs = (token, hidden, status) => expect("ui/store-tabs", { hidden }, token, status);
  assert.deepEqual((await readPrefs(admin)).storeTabsHidden, []);
  assert.deepEqual((await saveStoreTabs(admin, ["my:board", "payables", "my:board", "overview", "unknown-tab"])).hidden, ["my:board", "payables"]);
  assert.deepEqual((await readPrefs(admin)).storeTabsHidden, ["my:board", "payables"]);
  assert.deepEqual((await readPrefs(staff)).storeTabsHidden, ["my:board", "payables"]);
  assert.deepEqual((await readPrefs(admin)).prefs, { hidden: ["projects"] });
  assert.equal((await saveStoreTabs(staff, [], 403)).error, "forbidden");
  for (const token of [worker, facility, partner]) await saveStoreTabs(token, [], 403);
  await saveStoreTabs(admin, "payables", 400);
  assert.equal((await readPrefs(outside)).enabled, false);
  await savePrefs(admin, { hidden: ["projects"] });
  assert.deepEqual((await readPrefs(staff)).storeTabsHidden, ["my:board", "payables"]);
  assert.equal((await readPrefs(admin, STORE_A)).storeTabsHidden, undefined);
  assert.deepEqual((await saveStoreTabs(admin, [])).hidden, []);
  assert.deepEqual((await readPrefs(staff)).storeTabsHidden, []);

  const firstLayout = { order: ["tasks", "checks", "notes"], hidden: ["checks"] };
  await savePrefs(admin, { order: [...firstLayout.order, "tasks", "unknown-card"], hidden: ["checks", "checks", "unknown-card"] }, STORE_A);
  assert.deepEqual((await readPrefs(admin, STORE_A)).prefs, firstLayout);
  assert.deepEqual((await readPrefs(admin, STORE_B)).prefs, storeDefaults);
  assert.deepEqual((await readPrefs(staff, STORE_A)).prefs, storeDefaults);
  const otherLayout = { order: ["notes", "finance"], hidden: ["comments"] };
  await savePrefs(staff, otherLayout, STORE_A);
  assert.deepEqual((await readPrefs(staff, STORE_A)).prefs, otherLayout);
  assert.deepEqual((await readPrefs(admin, STORE_A)).prefs, firstLayout);

  await readPrefs(admin, "s_missing", 404);
  await savePrefs(admin, firstLayout, "s_missing", 404);
  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  assert.equal((await readPrefs(outside)).enabled, true);
  await readPrefs(outside, STORE_A, 404);
  await savePrefs(outside, firstLayout, STORE_A, 404);
  await expect("ws/modules", { modules: ["space"] }, outside);
  await readStorePage(outside, STORE_A, "reservations", 404);
  env.MW_LAYOUT_WORKSPACES = workspace;

  await resetPrefs(admin, STORE_A);
  assert.deepEqual((await readPrefs(admin, STORE_A)).prefs, storeDefaults);
  assert.deepEqual((await readPrefs(admin)).prefs.hidden, ["projects"]);
  assert.deepEqual((await readPrefs(staff, STORE_A)).prefs, otherLayout);
  await resetPrefs(admin);
  assert.deepEqual((await readPrefs(admin)).prefs, menuDefaults);
  await resetPrefs(staff);
  await resetPrefs(staff, STORE_A);

  const state = await expect("state", null, admin);
  assert.equal(state.entities.store.find(store => store.id === STORE_A).notes, "A 지점 메모");
  assert.equal(state.entities.task.find(task => task.id === "t_layout_a").storeId, STORE_A);
  console.log("배치 API 검증 통과: 기능 게이트, 역할과 워크스페이스, 개인·지점 격리, 초기화, 기존 기록 보존");
  console.log("매장 페이지 API 검증 통과: 지점별 예약과 재고, 공통 재고 제외, 역할과 워크스페이스 권한");
}

async function checkOrderApi({ actors, supplies, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const stock = supplies[STORE_C];
  const storeId = stock.branch_id;
  const orderInput = { storeId, supplyId: stock.id, qty: 10, note: "테스트 발주", requestId: crypto.randomUUID() };
  const inbound = { scope: "inbound" };
  const change = (action, body, token = admin, status) => expect(`sp/order/${action}`, body, token, status);
  const stockQty = async () => (await readStorePage(admin, storeId, "inventory")).items.find(item => item.id === stock.id).qty;

  await readOrders(undefined, inbound, 401);
  for (const token of [worker, facility, partner, outside]) {
    await readOrders(token, inbound, 403);
    await change("request", orderInput, token, 403);
  }
  for (const qty of [0, -1, 1.5]) await change("request", { ...orderInput, qty }, admin, 400);
  await change("request", { ...orderInput, supplyId: supplies[STORE_A].id }, admin, 404);
  await change("request", { ...orderInput, supplyId: supplies.common.id }, admin, 404);

  const [created, repeated] = await Promise.all([
    change("request", orderInput, staff),
    change("request", orderInput, staff),
  ]);
  const { order } = created;
  const ref = { storeId, id: order.id };
  assert.deepEqual(repeated.order, order);
  assert.equal(repeated.v, created.v);
  assert.deepEqual([order.storeId, order.supplyId, order.itemName, order.requestedQty, order.receivedQty, order.status],
    [storeId, stock.id, stock.name, 10, 0, "requested"]);
  assert.deepEqual((await readOrders(admin, { storeId })).orders.map(entry => entry.id), [order.id]);
  assert.deepEqual((await readOrders(admin, inbound)).orders, []);
  assert.equal(await stockQty(), stock.qty);
  assert.equal((await change("request", { ...orderInput, qty: 11 }, staff, 409)).error, "request-conflict");
  await readOrderDetail(admin, STORE_A, order.id, 404);
  await change("confirm", { ...ref, storeId: STORE_A }, admin, 404);
  const early = { ...ref, qty: 1, requestId: crypto.randomUUID() };
  assert.equal((await change("receive", early, staff, 409)).error, "bad-state");

  const ordered = await change("confirm", ref, admin);
  assert.equal(ordered.order.status, "ordered");
  assert.equal((await change("confirm", ref, staff)).v, ordered.v);
  assert.deepEqual((await readOrders(staff, inbound)).orders.map(entry => entry.id), [order.id]);
  assert.equal(await stockQty(), stock.qty);
  assert.equal((await expect("sp/sup/del", { id: stock.id }, admin, 409)).error, "outstanding-orders");
  assert.equal((await expect("sp/sup/save", { id: stock.id, branch_id: STORE_B }, admin, 409)).error, "outstanding-orders");
  assert.equal((await expect("sp/sup/save", { id: stock.id, unit: "박스" }, admin, 409)).error, "outstanding-orders");

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await expect("push", { ops: [{ kind: "store", id: storeId, data: { id: storeId, name: "별도 워크스페이스 매장", status: "운영중" } }] }, outside);
    assert.deepEqual((await readOrders(outside, { storeId })).orders, []);
    assert.deepEqual((await readOrders(outside, inbound)).orders, []);
    await readOrderDetail(outside, storeId, order.id, 404);
    await change("confirm", ref, outside, 404);
    await change("receive", early, outside, 404);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }

  for (const qty of [0, -1, 1.5]) await change("receive", { ...early, qty }, staff, 400);
  const duplicate = { ...ref, qty: 3, requestId: crypto.randomUUID() };
  const [partial, replay] = await Promise.all([
    change("receive", duplicate, staff),
    change("receive", duplicate, staff),
  ]);
  assert.deepEqual(replay.order, partial.order);
  assert.equal(replay.v, partial.v);
  assert.equal(partial.order.status, "partial");
  assert.equal(partial.order.receivedQty, 3);
  assert.equal(await stockQty(), stock.qty + 3);
  assert.deepEqual((await readOrders(admin, inbound)).orders.map(entry => [entry.id, entry.status]), [[order.id, "partial"]]);
  assert.equal((await change("receive", { ...duplicate, qty: 4 }, staff, 409)).error, "request-conflict");
  assert.equal((await change("receive", { ...ref, qty: 8, requestId: crypto.randomUUID() }, staff, 409)).error, "over-receipt");
  assert.equal(await stockQty(), stock.qty + 3);

  const finalInputs = [4, 3].map(qty => ({ ...ref, qty, requestId: crypto.randomUUID() }));
  await Promise.all(finalInputs.map(input => change("receive", input, staff)));
  const { order: completed, receipts } = await readOrderDetail(admin, storeId, order.id);
  assert.equal(completed.status, "received");
  assert.equal(completed.requestedQty, 10);
  assert.equal(completed.receivedQty, 10);
  assert.deepEqual(receipts.map(receipt => receipt.qty).sort((a, b) => a - b), [3, 3, 4]);
  assert.equal((await change("receive", finalInputs[0], staff)).order.receivedQty, 10);
  assert.equal((await change("receive", { ...ref, qty: 1, requestId: crypto.randomUUID() }, staff, 409)).error, "over-receipt");
  assert.deepEqual((await readOrders(admin, inbound)).orders, []);
  assert.equal(await stockQty(), stock.qty + 10);

  const oldInventory = (await expect("sp/data", null, admin)).sup;
  for (const original of Object.values(supplies)) {
    assert.equal(oldInventory.find(item => item.id === original.id).qty, original.qty + (original.id === stock.id ? 10 : 0));
  }
  console.log("발주 API 검증 통과: 요청·확정·부분 입고·완료, 중복과 동시 처리, 접근 제한, 기존 재고 반영");
}

async function checkExpiryApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const storeId = STORE_C;
  const stock = (await expect("sp/sup/save", { branch_id: storeId, name: "C 유통기한 시험", qty: 4, min_qty: 4, unit: "팩" }, admin)).supply;
  const supplyId = stock.id;
  const ref = { storeId, supplyId };
  const read = () => readStockLots(admin, storeId, supplyId);
  const readAlert = async days => (await readStockAlerts(admin, days)).items.find(item => item.supplyId === supplyId);
  const legacy = await read();
  const { today } = legacy;
  assert.equal(today, new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10));
  assert.deepEqual([legacy.item.qty, legacy.item.usableQty, legacy.item.undatedQty, legacy.lots], [4, 4, 4, []]);
  const past = offsetDate(today, -1), soon = offsetDate(today, 7), later = offsetDate(today, 8);
  const assign = (qty, expiresOn) => ({ ...ref, qty, expiresOn, requestId: crypto.randomUUID() });

  await readStockAlerts(undefined, 7, 401);
  for (const actor of [worker, facility, partner, outside]) {
    await readStockAlerts(actor, 7, 403);
    await readStockLots(actor, storeId, supplyId, 403);
    await saveStockLot(actor, assign(1, today), 403);
  }
  for (const days of [-1, 1.5, 91]) await readStockAlerts(admin, days, 400);
  assert.equal((await readStockAlerts(staff)).days, 7);
  assert.equal((await readAlert(7)).low, true);
  await readStockLots(admin, STORE_A, supplyId, 404);
  await saveStockLot(admin, { ...assign(1, today), storeId: STORE_A }, 404);
  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    assert.deepEqual((await readStockAlerts(outside)).items, []);
    await readStockLots(outside, storeId, supplyId, 404);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }
  for (const invalid of [null, "2026-02-30", "2126-13-01", "12-15"]) {
    assert.equal((await saveStockLot(admin, assign(1, invalid), 400)).error, "bad-expiry");
  }

  const order = (await expect("sp/order/request", { ...ref, qty: 8, requestId: crypto.randomUUID() }, admin)).order;
  const orderRef = { storeId, id: order.id };
  await expect("sp/order/confirm", orderRef, staff);
  const receive = (qty, expiresOn) => ({ ...orderRef, qty, expiresOn, requestId: crypto.randomUUID() });
  assert.equal((await expect("sp/order/receive", receive(1, "2026-02-30"), staff, 400)).error, "bad-expiry");
  const expiredReceipt = receive(2, past);
  const [first, retry] = await Promise.all([expiredReceipt, expiredReceipt].map(input => expect("sp/order/receive", input, staff)));
  assert.equal(first.order.receivedQty, 2);
  assert.equal(retry.v, first.v);
  assert.equal((await expect("sp/order/receive", { ...expiredReceipt, expiresOn: today }, staff, 409)).error, "request-conflict");
  await expect("sp/order/receive", receive(3, soon), staff);
  await expect("sp/order/receive", receive(2, later), staff);
  assert.equal((await expect("sp/order/receive", receive(2, today), staff, 409)).error, "over-receipt");
  const final = await expect("sp/order/receive", receive(1, undefined), staff);
  assert.equal(final.order.status, "received");
  let detail = await readOrderDetail(admin, storeId, order.id);
  assert.deepEqual(detail.receipts.map(receipt => receipt.expiresOn).sort(), [past, soon, later, null].sort());

  await expect("sp/sup/save", { id: supplyId, min_qty: 10 }, admin);
  let alert = await readAlert(7);
  assert.deepEqual([alert.storeId, alert.qty, alert.usableQty, alert.minQty, alert.low], [storeId, 12, 10, 10, true]);
  assert.deepEqual(alert.lots.map(lot => [lot.expiresOn, lot.remainingQty]), [[past, 2], [soon, 3]]);
  assert.deepEqual((await readAlert(0)).lots.map(lot => lot.expiresOn), [past]);
  assert.deepEqual((await readAlert(8)).lots.map(lot => lot.expiresOn), [past, soon, later]);
  const expiryStore = await readStorePage(admin, storeId, "inventory");
  assert.equal(expiryStore.today, today);
  const stockRow = expiryStore.items.find(item => item.id === supplyId);
  assert.deepEqual([stockRow.qty, stockRow.usable_qty, stockRow.undated_qty, stockRow.expiry_on], [12, 10, 5, past]);

  const expiredLot = (await read()).lots.find(lot => lot.expiresOn === past);
  assert.equal(expiredLot.receiptId, detail.receipts.find(receipt => receipt.expiresOn === past).id);
  const correction = { ...ref, id: expiredLot.id, expectedExpiresOn: past, expiresOn: later };
  const corrected = await saveStockLot(admin, correction);
  assert.equal(corrected.lot.expiresOn, later);
  assert.equal((await saveStockLot(admin, correction)).v, corrected.v);
  assert.equal((await saveStockLot(staff, { ...correction, expiresOn: today }, 409)).error, "stale-expiry");
  detail = await readOrderDetail(admin, storeId, order.id);
  assert.equal(detail.receipts.find(receipt => receipt.id === expiredLot.receiptId).expiresOn, later);
  const correctedReplay = await expect("sp/order/receive", expiredReceipt, staff);
  assert.equal(correctedReplay.order.receivedQty, 8);
  assert.equal((await expect("sp/order/receive", { ...expiredReceipt, expiresOn: later }, staff, 409)).error, "request-conflict");
  await saveStockLot(admin, { ...ref, id: expiredLot.id, expectedExpiresOn: later, expiresOn: past });

  const assignToday = assign(2, today);
  const [assigned, assignedRetry] = await Promise.all([assignToday, assignToday].map(input => saveStockLot(staff, input)));
  assert.equal(assigned.lot.remainingQty, 2);
  assert.equal(assignedRetry.lot.id, assigned.lot.id);
  assert.equal(assignedRetry.v, assigned.v);
  assert.equal((await saveStockLot(staff, { ...assignToday, expiresOn: soon }, 409)).error, "request-conflict");
  assert.equal((await saveStockLot(staff, assign(4, today), 409)).error, "untracked-stock");
  assert.deepEqual((await readAlert(0)).lots.map(lot => lot.expiresOn), [past, today]);
  const beforeDebit = await read();
  assert.deepEqual([beforeDebit.item.qty, beforeDebit.item.undatedQty], [12, 3]);
  assert.equal((await expect("sp/sup/save", { id: supplyId, branch_id: STORE_B }, admin, 409)).error, "tracked-stock");
  assert.equal((await expect("sp/sup/save", { id: supplyId, unit: "박스" }, admin, 409)).error, "tracked-stock");
  assert.equal((await expect("sp/sup/del", { id: supplyId }, admin, 409)).error, "tracked-stock");

  await expect("sp/sup/save", { id: supplyId, qtyDelta: -1 }, admin);
  const partialLot = (await read()).lots.find(lot => lot.id === expiredLot.id);
  assert.equal(partialLot.remainingQty, 1);
  await expect("sp/sup/save", { id: supplyId, qty: 8, expectedQty: 11 }, admin);
  const afterDebit = await read();
  assert.deepEqual([afterDebit.item.qty, afterDebit.item.usableQty, afterDebit.item.undatedQty], [8, 8, 3]);
  assert.deepEqual(afterDebit.lots.map(lot => [lot.expiresOn, lot.remainingQty]), [[soon, 3], [later, 2]]);
  assert.deepEqual((await readAlert(7)).lots.map(lot => lot.expiresOn), [soon]);
  assert.deepEqual((await readAlert(0)).lots, []);
  assert.equal((await readOrderDetail(admin, storeId, order.id)).receipts.find(receipt => receipt.id === expiredLot.receiptId).expiresOn, past);

  console.log("유통기한 API 검증 통과: 입고·재고 연결, 기한·수량·재시도, 부족 및 날짜 경계, 권한과 지점 격리");
  return { stock, today, soon };
}

async function checkStoreChatApi({ actors, memberIds, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const orders = { storeId: STORE_A, channel: "orders" };
  const reservations = { storeId: STORE_B, channel: "reservations" };
  const shifts = { storeId: STORE_A, channel: "staff" };
  const overview = (token, filter, status) => chatQuery(token, "overview", filter, status);
  const message = (room, text, parentId) => ({ ...room, text, parentId, requestId: crypto.randomUUID() });
  const check = (token, room, target, done, status) => chatAction(token, "check", {
    ...room, id: target.id, done, expectedRevision: target.revision,
  }, status);
  const workerMemberId = memberIds.worker;
  const setWorkerAssignment = async assigned => {
    const store = (await expect("state", null, admin)).entities.store.find(row => row.id === STORE_A);
    const assignedIds = store.memberIds.filter(id => id !== workerMemberId);
    if (assigned) assignedIds.push(workerMemberId);
    await expect("push", { ops: [{ kind: "store", id: store.id, data: { ...store, memberIds: assignedIds } }] }, admin);
  };

  await chatQuery(undefined, "list", orders, 401);
  await overview(undefined, null, 401);
  assert.equal((await chatQuery(outside, "stores", null, 403)).error, "feature-disabled");
  assert.equal((await overview(outside, null, 403)).error, "feature-disabled");
  for (const token of [facility, partner]) {
    assert.equal((await chatQuery(token, "stores", null, 403)).error, "forbidden");
    assert.equal((await overview(token, null, 403)).error, "forbidden");
    await chatAction(token, "post", message(shifts, "미승인 메시지"), 403);
  }
  await chatAction(admin, "overview", {}, 405);
  await overview(admin, { channel: "unknown" }, 400);
  await overview(admin, { status: "done" }, 400);
  await overview(admin, { before: "" }, 400);
  await overview(worker, { channel: "orders" }, 403);
  await overview(worker, { channel: "reservations" }, 403);
  assert.deepEqual((await chatQuery(worker, "stores")).stores, []);
  await chatQuery(worker, "list", shifts, 404);
  await setWorkerAssignment(true);
  assert.deepEqual((await chatQuery(worker, "stores")).stores.map(store => store.id), [STORE_A]);
  assert.deepEqual((await chatQuery(staff, "stores")).stores.map(store => store.id).sort(), [STORE_A, STORE_B, STORE_C]);
  await chatQuery(worker, "list", orders, 403);
  await chatQuery(worker, "list", { ...shifts, storeId: STORE_C }, 404);
  await chatAction(worker, "post", message({ ...shifts, channel: "reservations" }, "예약 접근 금지"), 403);
  for (const text of [" \n ", "x".repeat(2001)]) {
    await chatAction(admin, "post", message(orders, text), 400);
  }
  await chatQuery(admin, "list", { ...orders, channel: "unknown" }, 400);

  const request = message(orders, "  발주 샘플\n수량 확인  ");
  const [original, retry] = await Promise.all([request, request].map(body => chatAction(staff, "post", body)));
  const root = original.message;
  assert.equal(root.text, "발주 샘플\n수량 확인");
  assert.equal(root.authorId, memberIds.staff);
  assert.equal(root.authorName, "직원");
  assert.equal(root.parentId, null);
  assert.equal(root.doneAt, null);
  assert.equal(root.replyCount, 0);
  assert.ok(Number.isFinite(Date.parse(root.createdAt)));
  assert.deepEqual(retry.message, root);
  assert.equal((await chatAction(staff, "post", { ...request, text: "수량 다름" }, 409)).error, "request-conflict");
  assert.deepEqual((await chatQuery(admin, "list", orders)).messages.map(row => row.id), [root.id]);

  const reply = (await chatAction(admin, "post", message(orders, "발주 확인 댓글", root.id))).message;
  assert.equal(reply.parentId, root.id);
  assert.deepEqual((await chatQuery(admin, "list", orders)).messages.map(row => [row.id, row.replyCount]), [[root.id, 1]]);
  const thread = await chatQuery(staff, "thread", { ...orders, id: root.id });
  assert.equal(thread.message.replyCount, 1);
  assert.deepEqual(thread.replies.map(row => row.id), [reply.id]);
  assert.deepEqual((await chatQuery(admin, "list", { ...orders, storeId: STORE_B })).messages, []);
  assert.deepEqual((await chatQuery(admin, "list", { ...orders, channel: "reservations" })).messages, []);
  await chatQuery(admin, "thread", { ...orders, storeId: STORE_B, id: root.id }, 404);
  await chatQuery(admin, "thread", { ...reservations, id: root.id }, 404);
  await chatAction(admin, "post", message(reservations, "다른 방 댓글", root.id), 404);
  await chatAction(admin, "post", message(orders, "대댓글", reply.id), 404);
  await check(admin, orders, reply, true, 404);

  const marked = (await check(staff, orders, root, true)).message;
  assert.equal(marked.doneByName, "직원");
  assert.ok(Number.isFinite(Date.parse(marked.doneAt)));
  assert.notEqual(marked.revision, root.revision);
  assert.deepEqual((await check(staff, orders, root, true)).message, marked);
  assert.equal((await check(admin, orders, root, false, 409)).error, "stale-message");
  const reopened = (await check(admin, orders, marked, false)).message;
  assert.equal(reopened.doneAt, null);
  assert.equal(reopened.doneByName, null);
  await check(staff, orders, marked, true, 409);
  assert.equal((await chatQuery(admin, "thread", { ...orders, id: root.id })).message.revision, reopened.revision);

  const workerMessage = (await chatAction(worker, "post", message(shifts, "A점 근무 교대 샘플"))).message;
  assert.equal(workerMessage.authorId, workerMemberId);
  const workerReply = await chatAction(staff, "post", message(shifts, "교대 일정 확인", workerMessage.id));
  assert.deepEqual((await chatQuery(worker, "thread", { ...shifts, id: workerMessage.id })).replies.map(row => row.id), [workerReply.message.id]);
  assert.equal((await check(worker, shifts, workerMessage, true)).message.doneByName, "현장 근무자");
  await setWorkerAssignment(false);
  assert.deepEqual((await chatQuery(worker, "stores")).stores, []);
  assert.deepEqual(await overview(worker), { ok: true, messages: [], nextCursor: null });
  await overview(worker, { before: workerMessage.id }, 404);
  await chatQuery(worker, "list", shifts, 404);
  await chatAction(worker, "post", message(shifts, "배정 해제 뒤 접근 금지"), 404);
  await setWorkerAssignment(true);

  const pages = await Promise.all(Array.from({ length: 43 }, (_, index) => chatAction(staff, "post", message(reservations, `B점 예약 샘플 ${index}`))));
  const latest = await chatQuery(admin, "list", reservations);
  assert.ok(latest.nextCursor);
  const older = await chatQuery(admin, "list", { ...reservations, before: latest.nextCursor });
  assert.equal(older.nextCursor, null);
  const ids = [...older.messages, ...latest.messages].map(row => row.id);
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(new Set(ids), new Set(pages.map(entry => entry.message.id)));
  await chatQuery(admin, "list", { ...orders, before: latest.nextCursor }, 404);

  const oldReservation = (await chatAction(staff, "post", message(reservations, "예전 예약 확인"))).message;
  const oldReply = (await chatAction(staff, "post", message(reservations, "예전 예약 답변", oldReservation.id))).message;
  DB.raw.prepare("UPDATE sp_store_chat SET created_at=? WHERE ws=? AND id=?")
    .run("2000-01-01T00:00:00.000Z", workspace, oldReservation.id);
  const cRoom = { ...shifts, storeId: STORE_C };
  const cRoot = (await chatAction(staff, "post", message(cRoom, "C점 근무 교대 샘플"))).message;
  const first = await overview(admin);
  assert.equal(first.messages.length, 40);
  assert.equal(first.nextCursor, first.messages.at(-1).id);
  const second = await overview(admin, { before: first.nextCursor });
  assert.equal(second.nextCursor, null);
  const all = [...first.messages, ...second.messages];
  const expectedIds = [...ids, root.id, workerMessage.id, oldReservation.id, cRoot.id];
  assert.deepEqual(all.map(row => row.id).sort(), expectedIds.sort());
  assert.deepEqual(all, [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)));
  assert.deepEqual(all.find(row => row.id === root.id), {
    ...(await chatQuery(admin, "thread", { ...orders, id: root.id })).message,
    ...orders, storeName: STORE_PAGE_FIXTURES[0].name,
  });
  assert.deepEqual(all.find(row => row.id === cRoot.id), { ...cRoot, mine: false, ...cRoom, storeName: STORE_C_NAME });
  assert.deepEqual((await overview(staff, { channel: "orders", status: "open" })).messages.map(row => row.id), [root.id]);
  assert.deepEqual((await overview(staff, { channel: "staff", status: "open" })).messages.map(row => row.id), [cRoot.id]);
  assert.deepEqual((await overview(worker)).messages.map(row => row.id), [workerMessage.id]);
  assert.deepEqual((await overview(worker, { channel: "staff", status: "open" })).messages, []);
  await overview(worker, { before: root.id }, 404);
  await overview(worker, { before: cRoot.id }, 404);
  await overview(admin, { before: reply.id }, 404);
  await overview(admin, { channel: "orders", before: latest.nextCursor }, 404);

  const unread = await overview(admin, { channel: "reservations", status: "open" });
  const anchor = unread.messages.at(-1);
  assert.equal(unread.nextCursor, anchor.id);
  await check(staff, reservations, anchor, true);
  const unreadOlder = await overview(admin, { channel: "reservations", status: "open", before: anchor.id });
  assert.equal(unreadOlder.messages.length, 4);
  assert.equal(unreadOlder.messages.at(-1).id, oldReservation.id);
  for (const row of unread.messages.slice(0, 3)) await check(staff, reservations, row, true);
  const filtered = await overview(admin, { channel: "reservations", status: "open" });
  assert.equal(filtered.messages.length, 40);
  assert.equal(filtered.messages.at(-1).id, oldReservation.id);
  assert.equal(filtered.nextCursor, null);
  assert.ok(filtered.messages.every(row => row.channel === "reservations" && row.doneAt === null));
  assert.ok(!(await chatQuery(admin, "list", reservations)).messages.some(row => row.id === oldReservation.id));
  await check(staff, reservations, oldReservation, true);
  assert.ok(!(await overview(admin, { channel: "reservations", status: "open" })).messages.some(row => row.id === oldReservation.id));
  const oldThread = await chatQuery(admin, "thread", { ...reservations, id: oldReservation.id });
  assert.equal(oldThread.message.id, oldReservation.id);
  assert.ok(oldThread.message.doneAt);
  assert.deepEqual(oldThread.replies.map(row => row.id), [oldReply.id]);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await expect("push", { ops: [{ kind: "store", id: STORE_A, data: { id: STORE_A, name: "타 워크스페이스 동일 지점 키" } }] }, outside);
    const own = (await chatAction(outside, "post", message(orders, "별도 워크스페이스 메시지"))).message;
    assert.deepEqual((await chatQuery(outside, "list", orders)).messages.map(row => row.id), [own.id]);
    assert.deepEqual((await chatQuery(admin, "list", orders)).messages.map(row => row.id), [root.id]);
    assert.deepEqual((await overview(outside)).messages.map(row => [row.id, row.storeName]), [[own.id, "타 워크스페이스 동일 지점 키"]]);
    assert.deepEqual((await overview(admin, { channel: "orders" })).messages.map(row => row.id), [root.id]);
    await overview(outside, { before: root.id }, 404);
    await overview(admin, { before: own.id }, 404);
    await chatQuery(outside, "thread", { ...orders, id: root.id }, 404);
    await chatAction(outside, "post", message(orders, "워크스페이스 외부 댓글", root.id), 404);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }
  console.log("매장 채팅 API 검증 통과: 주제·매장·워크스페이스 격리, 댓글과 확인 상태, 재시도와 페이지 이동, 배정 해제");
  console.log("통합 채팅 API 검증 통과: 지점·주제 필터, 페이지 이동, 권한과 범위, 이전 메시지 스레드");
  return { orders, root, reply, shifts, workerMessage, cRoot, oldReservation, oldReply };
}

async function checkStoreChatEnhancementApi({ actors, workspace, otherWorkspace }, { orders, root, reply, shifts, workerMessage, cRoot }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const react = (token, room, id, emoji, active, status) => chatAction(token, "react", { ...room, id, emoji, active }, status);
  const post = (token, room, extra, status) => chatAction(token, "post", { ...room, text: "인용 검증", requestId: crypto.randomUUID(), ...extra }, status);
  const thread = token => chatQuery(token, "thread", { ...orders, id: root.id });
  const otherStore = { ...orders, storeId: STORE_B };
  const otherRoom = { ...orders, channel: "reservations" };
  const initial = (await thread(admin)).message;
  assert.deepEqual(initial.reactions, []);

  await react(undefined, orders, root.id, "👍", true, 401);
  await chatQuery(admin, "react", { ...orders, id: root.id }, 405);
  for (const token of [worker, facility, partner]) await react(token, orders, root.id, "👍", true, 403);
  await react(admin, orders, root.id, "🛠️", true, 400);
  await react(admin, orders, root.id, "👍", 1, 400);
  await react(admin, orders, crypto.randomUUID(), "👍", true, 404);
  for (const room of [otherStore, otherRoom]) {
    await react(admin, room, root.id, "👍", true, 404);
    await post(admin, room, { quoteId: root.id }, 404);
  }

  const duplicate = await Promise.all([react(admin, orders, root.id, "👍", true), react(admin, orders, root.id, "👍", true)]);
  for (const result of duplicate) {
    assert.deepEqual(result.message.reactions, [{ emoji: "👍", count: 1, mine: true }]);
    assert.equal(result.message.doneAt, initial.doneAt);
  }
  await react(staff, orders, root.id, "👍", true);
  assert.deepEqual((await thread(admin)).message.reactions, [{ emoji: "👍", count: 2, mine: true }]);
  for (let index = 0; index < 2; index++) await react(admin, orders, root.id, "👍", false);
  const forStaff = (await chatQuery(staff, "list", orders)).messages.find(message => message.id === root.id);
  assert.deepEqual(forStaff.reactions, [{ emoji: "👍", count: 1, mine: true }]);
  const forAdmin = (await chatQuery(admin, "overview", { channel: "orders" })).messages.find(message => message.id === root.id);
  assert.deepEqual(forAdmin.reactions, [{ emoji: "👍", count: 1, mine: false }]);
  await react(admin, orders, reply.id, "😂", true);
  assert.deepEqual((await thread(admin)).replies.find(message => message.id === reply.id).reactions,
    [{ emoji: "😂", count: 1, mine: true }]);
  assert.deepEqual((await thread(staff)).replies.find(message => message.id === reply.id).reactions,
    [{ emoji: "😂", count: 1, mine: false }]);

  const badQuoteId = crypto.randomUUID();
  await post(admin, orders, { quoteId: badQuoteId }, 404);
  await post(admin, orders, { quoteId: [root.id] }, 400);
  const quoteInput = { parentId: root.id, quoteId: reply.id, requestId: crypto.randomUUID() };
  const quotedReply = (await post(staff, orders, quoteInput)).message;
  const replyQuote = { id: reply.id, authorName: reply.authorName, text: reply.text };
  assert.deepEqual([quotedReply.parentId, quotedReply.quoted, quotedReply.quote], [root.id, true, replyQuote]);
  assert.equal((await post(staff, orders, quoteInput)).message.id, quotedReply.id);
  assert.equal((await post(staff, orders, { ...quoteInput, quoteId: root.id }, 409)).error, "request-conflict");
  assert.deepEqual((await thread(admin)).replies.find(message => message.id === quotedReply.id).quote, replyQuote);
  const inline = (await post(admin, orders, { quoteId: quotedReply.id, text: "발주 방에서 댓글을 인용" })).message;
  assert.equal(inline.parentId, null);
  assert.deepEqual((await chatQuery(staff, "overview", { channel: "orders" })).messages.find(message => message.id === inline.id).quote,
    { id: quotedReply.id, authorName: quotedReply.authorName, text: quotedReply.text });

  assert.deepEqual((await react(worker, shifts, workerMessage.id, "🙏", true)).message.reactions,
    [{ emoji: "🙏", count: 1, mine: true }]);
  await post(worker, shifts, { quoteId: root.id }, 404);
  await react(worker, { ...shifts, storeId: STORE_C }, cRoot.id, "🙏", true, 404);
  await post(worker, { ...shifts, storeId: STORE_C }, { quoteId: cRoot.id }, 404);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await react(outside, orders, root.id, "👍", true, 404);
    await post(outside, orders, { quoteId: root.id }, 404);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }
  console.log("매장 채팅 반응·인용 API 검증 통과: 재시도, 댓글, 원문 범위, 역할과 워크스페이스 격리");
}

async function checkReservationApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const month = "2025-01";
  const create = async (branch_id, res_date, rest) => (await expect("sp/res/save", { branch_id, res_date, ...rest }, admin)).reservation;
  const a = await create(STORE_A, `${month}-01`, { customer: "예약금 시험", amount: 200000, phone: "010-0000-0000", memo: "개인 메모", issue: "개인 확인 사항" });
  const b = await create(STORE_B, `${month}-20`, { customer: "잔금 시험", amount: 175000 });
  const c = await create(STORE_C, `${month}-31`, { customer: "미수납 확인", amount: 90000, status: "취소" });
  const next = await create(STORE_A, "2025-02-01", { customer: "다음 달 시험", amount: 100000 });
  const paymentInput = (reservation, deposit, balance, revision = null) => ({ storeId: reservation.branch_id, id: reservation.id, deposit, balance, revision });

  await readReservationOverview(undefined, month, 401);
  await saveReservationPayment(undefined, paymentInput(a, 1, 0), 401);
  for (const token of [worker, facility, partner, outside]) {
    await readReservationOverview(token, month, 403);
    await saveReservationPayment(token, paymentInput(a, 1, 0), 403);
  }
  for (const invalid of ["2025-00", "2025-13", "2025-1", "2025-01-01"]) await readReservationOverview(admin, invalid, 400);
  await expect(`sp/res/overview?month=${month}`, {}, admin, 405);
  await expect("sp/res/payment", null, admin, 405);

  const first = await readReservationOverview(admin, month);
  assert.deepEqual(first.reservations.map(({ id, branch_id, amount, payment }) => [id, branch_id, amount, payment]), [
    [a.id, STORE_A, 200000, null], [b.id, STORE_B, 175000, null], [c.id, STORE_C, 90000, null],
  ]);
  const firstDay = await expect(`sp/res/overview?month=${month}&day=${month}-01`, null, admin);
  assert.deepEqual(firstDay.reservations.map(row => row.id), [a.id]);
  await expect(`sp/res/overview?month=${month}&day=2025-02-01`, null, admin, 400);
  await expect("sp/res/overview?month=2025-02&day=2025-02-29", null, admin, 400);
  for (const field of ["phone", "memo", "issue"]) assert.equal(Object.hasOwn(first.reservations[0], field), false);
  assert.deepEqual((await readReservationOverview(staff, "2025-02")).reservations.map(r => r.id), [next.id]);
  const scoped = async (storeId, id) => {
    const params = new URLSearchParams({ storeId, page: "reservations", from: `${month}-01`, to: `${month}-31` });
    return (await expect(`sp/store-page?${params}`, null, admin)).reservations.find(r => r.id === id);
  };
  assert.equal((await scoped(STORE_A, a.id)).phone, "010-0000-0000");
  assert.equal((await scoped(STORE_A, a.id)).payment, null);

  const initial = paymentInput(a, 50000, 15000);
  for (const deposit of [-1, 1.5, "100", 1000000001]) await saveReservationPayment(admin, { ...initial, deposit }, 400);
  await saveReservationPayment(admin, { ...initial, storeId: STORE_B }, 404);
  await saveReservationPayment(admin, { ...initial, id: "r_missing" }, 404);
  await expect("ws/modules", { modules: [] }, admin);
  assert.equal((await readReservationOverview(admin, month)).ok, true);   // 마이스토어는 기본 모듈이라 확장판을 모두 꺼도 계속 켜져 있어요
  await expect("ws/modules", { modules: ["space"] }, admin);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await expect("push", { ops: [{ kind: "store", id: STORE_A, data: { id: STORE_A, name: "별도 예약 지점", status: "운영중" } }] }, outside);
    const isolated = (await expect("sp/res/save", { branch_id: STORE_A, res_date: `${month}-01`, customer: "별도 예약자", amount: 42000 }, outside)).reservation;
    assert.deepEqual((await readReservationOverview(outside, month)).reservations.map(r => r.id), [isolated.id]);
    await saveReservationPayment(outside, initial, 404);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }

  const saved = await saveReservationPayment(staff, initial);
  assert.deepEqual([saved.payment.deposit, saved.payment.balance, saved.payment.updatedBy], [50000, 15000, "직원"]);
  assert.ok(saved.payment.revision);
  assert.ok(Number.isFinite(Date.parse(saved.payment.updatedAt)));
  const replay = await saveReservationPayment(staff, initial);
  assert.deepEqual(replay.payment, saved.payment);
  assert.equal(replay.v, saved.v);
  assert.deepEqual((await scoped(STORE_A, a.id)).payment, saved.payment);
  const knownDepositOnly = await saveReservationPayment(admin, paymentInput(b, 30000, null));
  assert.deepEqual([knownDepositOnly.payment.deposit, knownDepositOnly.payment.balance], [30000, null]);
  const zero = await saveReservationPayment(admin, paymentInput(c, 0, 0));
  assert.deepEqual([zero.payment.deposit, zero.payment.balance], [0, 0]);

  const competing = [65000, 75000].map(balance => paymentInput(a, 50000, balance, saved.payment.revision));
  const results = await Promise.all(competing.map(input => request("sp/res/payment", input, admin)));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  const latest = results.find(result => result.status === 200).data;
  assert.notEqual(latest.payment.revision, saved.payment.revision);
  assert.equal(results.find(result => result.status === 409).data.error, "stale-payment");
  assert.equal((await saveReservationPayment(staff, initial, 409)).error, "stale-payment");
  const after = await readReservationOverview(staff, month);
  assert.deepEqual(after.reservations.map(({ id, payment }) => [id, payment]), [[a.id, latest.payment], [b.id, knownDepositOnly.payment], [c.id, zero.payment]]);
  assert.deepEqual((await scoped(STORE_A, a.id)).payment, latest.payment);
  assert.equal((await expect("sp/res/del", { id: a.id }, admin, 409)).error, "booking-has-payments");
  await expect("sp/res/del", { id: c.id }, admin);
  const { backup } = await expect("backup", null, admin);
  assert.equal(backup.space.sp_res_payment.some(row => row.reservation_id === c.id), false);
  assert.deepEqual((await readReservationOverview(staff, month)).reservations.map(row => row.id), [a.id, b.id]);
  console.log("예약·수납 API 검증 통과: 월·지점 범위, 금액 미기록과 확인된 0원, 권한, 동시 수정과 재시도");
  return { month, booking: a, payment: latest.payment };
}

async function checkReservationBackup(admin, { month, booking, payment }, expiry, chat) {
  const bills = (await readVendorBills(admin)).bills;
  const { backup } = await expect("backup", null, admin);
  const stockRef = [admin, expiry.stock.branch_id, expiry.stock.id];
  const stockState = await readStockLots(...stockRef);
  const chatTarget = { ...chat.orders, id: chat.root.id };
  const thread = await chatQuery(admin, "thread", chatTarget);
  assert.ok(backup.space.sp_stock_lot.length >= stockState.lots.length);
  assert.ok(backup.space.sp_store_chat.length >= thread.replies.length + 1);
  assert.ok(backup.space.sp_store_chat_reaction.some(row => row.message_id === chat.root.id));
  assert.equal(backup.mods.os_vendor_bill.length, bills.length);
  assert.ok(backup.mods.os_vendor_payment.length > 0);
  const updated = await saveReservationPayment(admin, { storeId: booking.branch_id, id: booking.id, deposit: 1, balance: 1, revision: payment.revision });
  assert.notEqual(updated.payment.revision, payment.revision);
  const addedReply = await chatAction(admin, "post", { ...chat.orders, text: "복원 시 되돌릴 댓글", parentId: chat.root.id, requestId: crypto.randomUUID() });
  assert.notEqual(addedReply.message.id, chat.reply.id);
  await expect("restore", { data: backup }, admin);
  const original = (await readReservationOverview(admin, month)).reservations.find(row => row.id === booking.id);
  assert.deepEqual(original.payment, payment);
  assert.deepEqual((await readVendorBills(admin)).bills, bills);
  assert.deepEqual((await readStockLots(...stockRef)).lots, stockState.lots);
  assert.deepEqual(await chatQuery(admin, "thread", chatTarget), thread);
  const oldBackup = { ...backup, mods: { ...backup.mods }, space: { ...backup.space } };
  delete oldBackup.mods.os_vendor_bill;
  delete oldBackup.mods.os_vendor_payment;
  delete oldBackup.space.sp_stock_lot;
  delete oldBackup.space.sp_store_chat;
  delete oldBackup.space.sp_store_chat_reaction;
  await expect("restore", { data: oldBackup }, admin);
  assert.deepEqual((await readVendorBills(admin)).bills, []);
  assert.deepEqual((await chatQuery(admin, "list", chat.orders)).messages, []);
  assert.ok((await expect("state", null, admin)).entities.fin.some(row => row.id === "f_vendor_a_direct"));
  const olderStock = await readStockLots(...stockRef);
  assert.deepEqual([olderStock.item.qty, olderStock.item.undatedQty, olderStock.lots], [stockState.item.qty, stockState.item.qty, []]);
  await expect("restore", { data: backup }, admin);
  assert.deepEqual((await readVendorBills(admin)).bills, bills);
  assert.deepEqual((await readStockLots(...stockRef)).lots, stockState.lots);
  assert.deepEqual(await chatQuery(admin, "thread", chatTarget), thread);
  await expect("wipe", {}, admin);
  assert.deepEqual((await readReservationOverview(admin, month)).reservations, []);
  const { backup: wiped } = await expect("backup", null, admin);
  assert.deepEqual((await readVendorBills(admin)).bills, []);
  assert.deepEqual((await readStockAlerts(admin, 7)).items, []);
  assert.deepEqual(wiped.space.sp_stock_lot, []);
  assert.deepEqual(wiped.space.sp_store_chat, []);
  assert.deepEqual(wiped.space.sp_store_chat_reaction, []);
  for (const table of ["os_vendor_bill", "os_vendor_payment"]) assert.deepEqual(wiped.mods[table], []);
  for (const [table, rows] of Object.entries(wiped.space)) {
    if (table.startsWith("sp_res") && Array.isArray(rows)) assert.deepEqual(rows, []);
  }
  console.log("예약 수납 백업·복원·초기화 검증 통과");
}

async function checkReservationImport(admin) {
  const month = "2025-03", res_date = `${month}-15`;
  const kept = { branch_id: STORE_A, res_date, resno: "EXCEL-1", customer: "엑셀 이름", amount: 100000 };
  const removed = { branch_id: STORE_B, res_date, resno: "EXCEL-2", customer: "엑셀 취소", amount: 200000 };
  const untracked = { branch_id: STORE_C, res_date, resno: "EXCEL-3", customer: "엑셀 미수납", amount: 300000 };
  await expect("sp/res/import", { mode: "replace", rows: [kept, removed, untracked] }, admin);
  const before = (await readReservationOverview(admin, month)).reservations;
  const original = [kept, removed, untracked].map(imported => before.find(row => row.customer === imported.customer));
  const [paymentA, paymentB] = await Promise.all(original.slice(0, 2).map(row => saveReservationPayment(admin, {
    storeId: row.branch_id, id: row.id, deposit: 10000, balance: 0, revision: null,
  })));
  await expect("sp/res/import", { mode: "replace", rows: [
    { ...kept, customer: "수정한 엑셀 이름", amount: 120000 },
    { ...kept, branch_id: STORE_C, customer: "다른 지점 동일 예약번호" },
  ] }, admin);
  const current = (await readReservationOverview(admin, month)).reservations;
  const updated = current.find(row => row.id === original[0].id);
  assert.deepEqual({ customer: updated.customer, amount: updated.amount, payment: updated.payment }, {
    customer: "수정한 엑셀 이름", amount: 120000, payment: paymentA.payment,
  });
  const held = current.find(row => row.id === original[1].id);
  assert.match(held.status, /취소|환불|cancel|refund/i);
  assert.deepEqual(held.payment, paymentB.payment);
  assert.equal(current.some(row => row.id === original[2].id), false);
  const other = current.find(row => row.customer === "다른 지점 동일 예약번호");
  assert.notEqual(other.id, original[0].id);
  assert.equal(other.payment, null);
  console.log("예약 수납 엑셀 검증 통과: 동일 예약 다시 가져오기, 삭제된 수납 기록 보존, 다른 지점의 같은 번호 제외");
}

async function checkLaborApi({ actors, memberIds, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const month = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 7);
  const [year, mon] = month.split("-").map(Number);
  const previousLastDay = new Date(Date.UTC(year, mon - 1, 0)).toISOString().slice(0, 10);
  const nextFirstDay = new Date(Date.UTC(year, mon, 1)).toISOString().slice(0, 10);
  const firstDay = `${month}-01`, secondDay = `${month}-02`;
  const lastDay = new Date(Date.UTC(year, mon, 0)).toISOString().slice(0, 10);

  await readLaborOverview(undefined, month, 401);
  assert.equal((await readLaborOverview(admin, month)).ok, true);   // 마이피플은 기본 모듈이라 처음부터 켜져 있어요
  await expect("ws/modules", { modules: ["space", "people"] }, admin);
  await expect("ws/modules", { modules: ["space", "people"] }, outside);
  for (const token of [worker, facility, partner]) assert.equal((await readLaborOverview(token, month, 403)).error, "forbidden");
  assert.equal((await readLaborOverview(outside, month, 403)).error, "feature-disabled");
  for (const invalid of ["", "2025-00", "2025-13", "2025-1", "2025-01-01"])
    await readLaborOverview(admin, invalid, 400);
  await expect(`pp/store-overview?month=${month}`, {}, admin, 405);

  const addStaff = async (name, store_id, values = {}) => (await expect("pp/staff/save", {
    name, store_id, kind: "part", rate: 11000, phone: "010-0000-0000", bank: "가상 급여 계좌", memo: "비공개 고용 메모", ...values,
  }, admin)).staff;
  const a = await addStaff("A점 가상 아르바이트", STORE_A, { member_id: memberIds.staff });
  const b = await addStaff("B점 가상 아르바이트", STORE_C);
  const c = await addStaff("C점 가상 아르바이트", STORE_C);
  const shared = await addStaff("여러 매장 가상 근무자", STORE_A);
  const unscheduled = await addStaff("근무표 미등록 가상 근무자", STORE_C);
  const noStore = await addStaff("매장 미지정 가상 근무자", null);
  const removedStore = "s_layout_removed";
  await expect("push", { ops: [{ kind: "store", id: removedStore, data: { id: removedStore, name: "삭제 시험 매장", status: "운영중" } }] }, admin);
  const shiftInputs = [
    [a, firstDay, null, "09:00", "14:00"],
    [b, secondDay, STORE_B, "10:00", "16:00"],
    [c, lastDay, STORE_C, "15:00", "20:00"],
    [shared, previousLastDay, STORE_A, "12:00", "18:00"],
    [shared, firstDay, STORE_B, "14:00", "20:00"],
    [unscheduled, nextFirstDay, STORE_C, "10:00", "14:00"],
    [noStore, secondDay, null, "16:00", "20:00"],
    [a, secondDay, removedStore, "16:00", "20:00"],
  ].map(([person, date, store_id, t_start, t_end]) => ({
    staff_id: person.id, date, store_id, t_start, t_end, brk: 30, note: "비공개 근무 메모",
  }));
  const { shifts } = await expect("pp/shift/save", { rows: shiftInputs }, staff);
  await expect("push", { ops: [{ kind: "store", id: removedStore, deleted: true }] }, admin);
  const addPay = async (person, period, pfrom, pto, gross, deduction, status) => {
    const { pay } = await expect("pp/pay/save", {
      staff_id: person.id, period, pfrom, pto, pay_date: nextFirstDay,
      items: [{ k: "base", label: "급여 시험", amount: gross }],
      deds: deduction ? [{ k: "deduct", label: "공제 시험", amount: deduction }] : [],
      memo: "비공개 급여 메모",
    }, admin);
    return status === "draft" ? pay : (await expect("pp/pay/status", { id: pay.id, status, paid_at: nextFirstDay }, admin)).pay;
  };
  const aPay = await addPay(a, month, firstDay, firstDay, 60000, 5000, "paid");
  const bPay = await addPay(b, month, firstDay, lastDay, 72000, 0, "confirmed");
  const cPay = await addPay(c, month, firstDay, lastDay, 15000, 0, "draft");
  const sharedPay = await addPay(shared, `${month}-W1`, previousLastDay, secondDay, 28000, 0, "confirmed");
  const unassignedPay = await addPay(unscheduled, month, firstDay, lastDay, 21000, 0, "draft");
  const nextPay = await addPay(unscheduled, nextFirstDay.slice(0, 7), nextFirstDay, nextFirstDay, 28000, 0, "confirmed");

  const overview = await readLaborOverview(admin, month);
  assert.equal(overview.admin, true);
  assert.equal(overview.month, month);
  assert.deepEqual(new Map(overview.shifts.map(shift => [shift.id, shift.store_id || null])), new Map([
    [shifts[0].id, STORE_A], [shifts[1].id, STORE_B], [shifts[2].id, STORE_C], [shifts[4].id, STORE_B], [shifts[6].id, null], [shifts[7].id, null],
  ]));
  const byId = (rows, id) => rows.find(row => row.id === id);
  const aShift = byId(overview.shifts, shifts[0].id);
  assert.deepEqual([aShift.staff_id, aShift.date, aShift.t_start, aShift.t_end, aShift.brk], [a.id, firstDay, "09:00", "14:00", 30]);
  for (const field of ["phone", "bank", "birth", "rate", "memo", "note"])
    assert.equal(Object.hasOwn(aShift, field), false);
  const payScope = id => {
    const { scope, store_id, net, status } = byId(overview.pays, id);
    return [scope, store_id || null, net, status];
  };
  assert.equal(overview.pays.length, 5);
  assert.deepEqual(payScope(aPay.id), ["store", STORE_A, 55000, "paid"]);
  assert.deepEqual(payScope(bPay.id), ["store", STORE_B, 72000, "confirmed"]);
  assert.deepEqual(payScope(cPay.id), ["store", STORE_C, 15000, "draft"]);
  assert.deepEqual(payScope(sharedPay.id), ["multi", null, 28000, "confirmed"]);
  assert.deepEqual(payScope(unassignedPay.id), ["unassigned", null, 21000, "draft"]);
  assert.deepEqual(byId(overview.pays, sharedPay.id).store_ids.slice().sort(), [STORE_A, STORE_B]);
  assert.equal(byId(overview.pays, aPay.id).paid_at, nextFirstDay);
  for (const field of ["memo", "items", "deds", "fin_id", "employer"])
    assert.equal(Object.hasOwn(byId(overview.pays, aPay.id), field), false);

  const team = await readLaborOverview(staff, month);
  assert.equal(team.admin, false);
  assert.equal(Object.hasOwn(team, "pays"), false);
  assert.deepEqual(team.shifts, overview.shifts);
  const next = await readLaborOverview(admin, nextFirstDay.slice(0, 7));
  assert.deepEqual(next.shifts.map(row => row.id), [shifts[5].id]);
  assert.deepEqual(next.pays.map(row => row.id), [nextPay.id]);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await expect("push", { ops: [{ kind: "store", id: STORE_A, data: { id: STORE_A, name: "별도 근무 지점", status: "운영중" } }] }, outside);
    const ownStaff = (await expect("pp/staff/save", { name: "별도 근무자", store_id: STORE_A }, outside)).staff;
    const ownShift = (await expect("pp/shift/save", { staff_id: ownStaff.id, date: firstDay, t_start: "09:00", t_end: "14:00" }, outside)).shifts[0];
    const unrelated = await readLaborOverview(outside, month);
    assert.deepEqual(unrelated.shifts.map(row => row.id), [ownShift.id]);
    assert.deepEqual(unrelated.pays, []);
    assert.equal((await readLaborOverview(admin, month)).shifts.some(row => row.id === ownShift.id), false);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }
  console.log("알바·근무 API 검증 통과: 지점과 기간 구분, 급여 중복 방지, 개인정보와 워크스페이스 격리");
  return { month, aPay, bPay, cPay, sharedPay, unassignedPay, shifts };
}

async function checkCashflowApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const month = "2024-02", first = "2024-02-01", middle = "2024-02-12", last = "2024-02-29";
  const removedStore = "s_cashflow_removed";
  const metric = (inflow, outflow, count) => ({ inflow, outflow, net: inflow - outflow, count });
  const put = (kind, data) => ({ kind, id: data.id, data });
  const entry = (id, storeId, amount, kind, date, extra = {}) => ({
    id: `cashflow-${id}`, storeId, amount, kind, date, category: "운영비", memo: `샘플 ${id}`, ...extra,
  });
  const push = (ops, token = admin) => expect("push", { ops }, token);
  const assign = (token, invoiceId, storeId, status) => expect("store-cashflow/assign", { invoiceId, storeId }, token, status);

  await readCashflow(null, { month }, 401);
  for (const token of [worker, facility, partner, outside]) await readCashflow(token, { month }, 403);
  await expect(`store-cashflow/overview?month=${month}`, {}, admin, 405);
  const defaultPeriod = await readCashflow(admin, {});
  assert.equal(defaultPeriod.month, defaultPeriod.today.slice(0, 7));
  for (const options of [{ month: "2024-2" }, { month: "2024-00" }, { month: "2024-13" },
    { month, direction: "bad" }, { month, scope: "bad" }, { month, scope: "unassigned", storeId: STORE_A }]) {
    await readCashflow(admin, options, 400);
  }

  await push([put("store", { id: removedStore, name: "삭제한 매장", status: "운영중" })]);
  await push([{ kind: "store", id: removedStore, deleted: true }]);
  await readCashflow(admin, { month, storeId: removedStore }, 404);
  const aIncome = entry("a-income", STORE_A, 125000, "수입", first);
  const aExpense = entry("a-expense", STORE_A, 10000, "지출", last, { tx: "out", txr: "보증금 (돌려받을 돈)" });
  const aLinked = entry("a-linked", "", 23000, "지출", middle);
  const bIncome = entry("b-income", STORE_B, 55000, "수입", middle, { source: "outsourcing" });
  const bEdited = entry("b-edited", "", 6500, "지출", middle);
  const cIncome = entry("c-income", STORE_C, 41000, "수입", middle);
  const cExpense = entry("c-expense", STORE_C, 18000, "지출", last);
  const missingIncome = entry("unassigned", "", 7170, "수입", middle);
  const removedExpense = entry("removed", removedStore, 2500, "지출", middle);
  const deleted = entry("deleted", STORE_C, 109000, "수입", middle);
  const future = entry("future", STORE_B, 123456, "수입", "9998-12-09");
  const nonCashRows = [
    entry("prev", STORE_A, 124900, "수입", "2024-01-31"),
    entry("next", STORE_B, 234900, "지출", "2024-03-01"),
    entry("invalid-date", STORE_C, 32000, "수입", "2024-02-30"),
    entry("space-aggregate", STORE_A, 876000, "수입", middle, { source: "space" }),
    entry("commerce-aggregate", STORE_C, 741000, "지출", middle, { source: "commerce" }),
    entry("internal-transfer", STORE_A, 23000, "지출", middle, { tx: "out", txr: "내 계좌끼리 옮긴 돈" }),
    entry("stale-invoice-mirror", STORE_B, 178000, "수입", middle, { source: "outsourcing" }),
  ];
  await push([aIncome, aExpense, aLinked, bIncome, bEdited, cIncome, cExpense,
    missingIncome, removedExpense, deleted, future, ...nonCashRows].map(data => put("fin", data)));
  await push([{ kind: "fin", id: deleted.id, deleted: true }]);

  const { job } = await expect("os/job/save", { title: "둘 이상의 매장이 연관된 행사", client_name: "비공개 현금흐름 시험 고객" }, admin);
  const bill = async (storeId, total) => (await vendorAction(admin, "save", {
    storeId, billDate: first, title: "업체 청구", vendorName: "가상 업체", jobId: job.id, total, revision: null, requestId: crypto.randomUUID(),
  })).bill;
  const [aBill, bBill] = await Promise.all([bill(STORE_A, 450000), bill(STORE_B, 320000)]);
  await vendorAction(admin, "link", { id: aBill.id, finId: aLinked.id });
  await vendorAction(admin, "link", { id: bBill.id, finId: bEdited.id });
  const { fin: bExpense } = await vendorAction(admin, "record", {
    id: bBill.id, amount: 17500, date: last, memo: "실제 지급", requestId: crypto.randomUUID(),
  });
  await push([put("fin", { ...bEdited, amount: 7700 })]);
  const invoice = async values => (await expect("os/invoice/save", {
    job_id: job.id, status: "paid", paid_at: middle, tax_mode: "vat", ...values,
  }, admin)).invoice;
  const bInvoice = await invoice({ amount: 50000, fin_id: bIncome.id });
  const unattachedInvoice = await invoice({ amount: 90000 });
  const issued = await invoice({ amount: 876543, status: "issued", due_date: last });
  const voided = await invoice({ amount: 654321, status: "void" });
  const later = await invoice({ amount: 23456, paid_at: "9998-12-09" });

  const overview = await readCashflow(admin, { month });
  const stores = overview.stores.map(({ id, name, ...amounts }) => [id, amounts]);
  assert.equal(overview.month, month);
  assert.deepEqual(new Map(stores), new Map([
    [STORE_A, metric(125000, 33000, 3)], [STORE_B, metric(55000, 17500, 2)], [STORE_C, metric(41000, 18000, 2)],
  ]));
  assert.deepEqual(overview.totals, metric(221000, 68500, 7));
  assert.deepEqual(overview.unassigned, metric(106170, 10200, 4));
  assert.equal(overview.nextCursor, null);
  assert.deepEqual(overview.transactions.map(row => row.date), overview.transactions.map(row => row.date).sort().reverse());
  assert.deepEqual(new Set(overview.transactions.map(row => row.finId)),
    new Set([aIncome, aExpense, aLinked, bIncome, bExpense, cIncome, cExpense].map(row => row.id)));
  const compact = row => [row.storeId, row.date, row.direction, row.amount, row.source];
  const byFin = id => overview.transactions.find(row => row.finId === id);
  assert.deepEqual(compact(byFin(aIncome.id)), [STORE_A, first, "in", 125000, "money"]);
  assert.deepEqual(compact(byFin(aLinked.id)), [STORE_A, middle, "out", 23000, "vendor"]);
  assert.equal(byFin(aLinked.id).billId, aBill.id);
  assert.deepEqual(compact(byFin(bExpense.id)), [STORE_B, last, "out", 17500, "vendor"]);
  assert.equal(byFin(bExpense.id).billId, bBill.id);
  assert.deepEqual(compact(byFin(bIncome.id)), [STORE_B, middle, "in", 55000, "trade"]);
  assert.deepEqual([byFin(bIncome.id).invoiceId, byFin(bIncome.id).jobId], [bInvoice.id, job.id]);
  assert.equal(byFin(bIncome.id).canAssignStore, false);
  assert.equal(JSON.stringify(overview).includes(job.client_name), false);
  assert.deepEqual(await readCashflow(staff, { month }), overview);

  const incomeA = await readCashflow(staff, { month, storeId: STORE_A, direction: "in" });
  assert.deepEqual(incomeA.totals, overview.totals);
  assert.deepEqual(incomeA.stores, overview.stores);
  assert.deepEqual(incomeA.transactions.map(row => row.finId), [aIncome.id]);
  const unassigned = await readCashflow(admin, { month, scope: "unassigned" });
  assert.deepEqual(unassigned.totals, overview.totals);
  assert.deepEqual(unassigned.unassigned, overview.unassigned);
  assert.ok(unassigned.transactions.every(row => !row.storeId));
  const trade = unassigned.transactions.find(row => row.invoiceId === unattachedInvoice.id);
  assert.deepEqual([trade.date, trade.direction, trade.amount, trade.source], [middle, "in", 99000, "trade"]);
  assert.equal(trade.canAssignStore, true);
  assert.deepEqual(new Set(unassigned.transactions.filter(row => row.finId).map(row => row.finId)),
    new Set([missingIncome.id, removedExpense.id, bEdited.id]));
  await assign(null, unattachedInvoice.id, STORE_C, 401);
  for (const token of [worker, facility, partner, outside]) await assign(token, unattachedInvoice.id, STORE_C, 403);
  for (const row of [issued, voided, later]) await assign(admin, row.id, STORE_C, 404);
  await assign(admin, unattachedInvoice.id, removedStore, 404);
  assert.equal((await assign(admin, bInvoice.id, STORE_C, 409)).error, "store-fixed");
  assert.deepEqual(await assign(staff, unattachedInvoice.id, STORE_C), { ok: true, invoiceId: unattachedInvoice.id, storeId: STORE_C });
  const assigned = await readCashflow(admin, { month, storeId: STORE_C });
  assert.deepEqual(assigned.totals, metric(320000, 68500, 8));
  assert.deepEqual(assigned.unassigned, metric(7170, 10200, 3));
  assert.deepEqual(compact(assigned.transactions.find(row => row.invoiceId === unattachedInvoice.id)), [STORE_C, middle, "in", 99000, "trade"]);
  assert.deepEqual(await assign(admin, unattachedInvoice.id, null), { ok: true, invoiceId: unattachedInvoice.id, storeId: null });

  await expect("os/invoice/save", { id: bInvoice.id, status: "issued" }, admin);
  const reverted = await readCashflow(admin, { month });
  assert.deepEqual(reverted.totals, metric(166000, 68500, 6));
  assert.ok(reverted.transactions.every(row => row.finId !== bIncome.id && row.invoiceId !== bInvoice.id));
  await expect("os/invoice/save", { id: bInvoice.id, status: "paid", paid_at: middle }, admin);

  for (const emptyMonth of ["2024-05", "9998-12"]) {
    const empty = await readCashflow(admin, { month: emptyMonth });
    assert.deepEqual(empty.totals, metric(0, 0, 0));
    assert.deepEqual(empty.unassigned, metric(0, 0, 0));
    assert.equal(empty.stores.length, 3);
    assert.deepEqual(empty.transactions, []);
    assert.equal(empty.nextCursor, null);
  }

  const paginationMonth = "2024-04";
  const many = Array.from({ length: 52 }, (_, i) => entry(`batch-${i}`, STORE_A, i + 1, "수입", "2024-04-19"));
  await push(many.map(data => put("fin", data)));
  const page1 = await readCashflow(admin, { month: paginationMonth });
  assert.deepEqual(page1.totals, metric(1378, 0, 52));
  assert.equal(page1.transactions.length, 50);
  assert.ok(page1.nextCursor);
  const page2 = await readCashflow(admin, { month: paginationMonth, before: page1.nextCursor });
  assert.deepEqual(page2.totals, page1.totals);
  assert.equal(page2.nextCursor, null);
  assert.equal(page2.transactions.length, 2);
  const combined = [...page1.transactions, ...page2.transactions].map(row => row.finId);
  assert.equal(new Set(combined).size, combined.length);
  assert.deepEqual(new Set(combined), new Set(many.map(row => row.id)));
  await readCashflow(admin, { month: paginationMonth, before: page1.nextCursor, direction: "out" }, 404);
  await readCashflow(admin, { month: paginationMonth, before: page1.nextCursor, scope: "unassigned" }, 404);
  await readCashflow(admin, { month: paginationMonth, before: page1.nextCursor, storeId: STORE_B }, 404);
  await readCashflow(admin, { month, before: page1.nextCursor }, 404);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    await push([put("store", { id: STORE_A, name: "별도 팀 A점", status: "운영중" }), put("fin", { ...aIncome, amount: 27 })], outside);
    const foreign = await readCashflow(outside, { month });
    assert.deepEqual(foreign.totals, metric(27, 0, 1));
    assert.deepEqual(foreign.stores.filter(row => row.count > 0).map(({ id, name }) => [id, name]), [[STORE_A, "별도 팀 A점"]]);
    await assign(outside, unattachedInvoice.id, STORE_A, 404);
    assert.deepEqual((await readCashflow(admin, { month })).totals, overview.totals);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }
  console.log("매장 입출금 API 검증 통과: 실제 거래·돈 중복 방지, 기간·매장·미지정 조회, 페이징과 워크스페이스 격리");
}

async function checkVendorApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const date = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const options = { billDate: date, dueDate: null, revision: null, contactId: null, jobId: null };
  const inputA = { ...options, storeId: STORE_A, vendorName: "A 샘플 케이터링", title: "A점 케이터링 대금", total: 300000, requestId: crypto.randomUUID() };
  const inputB = { ...options, storeId: STORE_B, vendorName: "B 샘플 출장뷔페", title: "B점 출장뷔페 대금", total: 150000, requestId: crypto.randomUUID() };
  const inputC = { ...options, storeId: STORE_C, vendorName: "C 샘플 케이터링", title: "C점 행사 케이터링 대금", total: 90000, requestId: crypto.randomUUID() };

  await readVendorBills(undefined, 401);
  for (const token of [worker, facility, partner, outside]) {
    await readVendorBills(token, 403);
    await vendorAction(token, "save", inputA, 403);
  }
  await expect("os/vendor/bills", {}, admin, 405);
  await expect("os/vendor/save", null, admin, 405);
  for (const total of [0, -1, 1.5, "300000"]) await vendorAction(admin, "save", { ...inputA, total }, 400);
  await vendorAction(admin, "save", { ...inputA, billDate: "2025-02-30" }, 400);
  await vendorAction(admin, "save", { ...inputA, storeId: "s_vendor_missing" }, 404);

  const contact = { id: "c_vendor_contact", name: inputA.vendorName, kind: "거래처", phone: "010-0000-0000" };
  const expense = (id, storeId, amount, extra = {}) => ({ id, storeId, amount, kind: "지출", category: "외주비", date, memo: id, ...extra });
  const direct = expense("f_vendor_a_direct", STORE_A, 60000);
  const unassigned = expense("f_vendor_unassigned", "", 40000);
  const directB = expense("f_vendor_b_direct", STORE_B, 150000);
  const spareC = expense("f_vendor_c_manual", STORE_C, 15000, { memo: "C점 브라우저 시험 지출" });
  const invalidC = expense("f_vendor_c_removed", STORE_C, 20000);
  const income = expense("f_vendor_income", STORE_A, 60000, { kind: "수입", source: "outsourcing" });
  const payroll = expense("f_vendor_payroll", STORE_A, 60000, { source: "people" });
  const large = expense("f_vendor_a_large", STORE_A, 900000);
  const putFin = data => ({ kind: "fin", id: data.id, data });
  await expect("push", { ops: [{ kind: "contact", id: contact.id, data: contact }, ...[direct, unassigned, directB, spareC, invalidC, income, payroll, large].map(putFin)] }, admin);
  const { job } = await expect("os/job/save", { title: "기존 고객 행사 안건", client_name: "가상 고객", amount: 900000 }, admin);
  await expect("os/invoice/save", { job_id: job.id, amount: 900000, status: "paid", fin_id: income.id }, admin);
  const firstA = { ...inputA, contactId: contact.id, jobId: job.id };
  const [first, retry] = await Promise.all([vendorAction(staff, "save", firstA), vendorAction(staff, "save", firstA)]);
  assert.equal(first.bill.id, retry.bill.id);
  assert.deepEqual([first.bill.vendorName, first.bill.jobId, first.bill.jobTitle, first.bill.paid, first.bill.remaining],
    [contact.name, job.id, job.title, 0, inputA.total]);
  assert.equal(Object.hasOwn(first.bill, "phone"), false);
  const edit = { ...firstA, id: first.bill.id, requestId: crypto.randomUUID(), revision: first.bill.revision, total: 300000, title: "A점 행사 케이터링 대금" };
  const { bill: a } = await vendorAction(staff, "save", edit);
  assert.notEqual(a.revision, first.bill.revision);
  await vendorAction(staff, "save", { ...edit, requestId: crypto.randomUUID(), title: "오래된 수정" }, 409);
  const { bill: b } = await vendorAction(admin, "save", inputB);
  const { bill: c } = await vendorAction(admin, "save", inputC);

  env.MW_LAYOUT_WORKSPACES = `${workspace},${otherWorkspace}`;
  try {
    const foreignFin = expense("f_vendor_other_tenant", STORE_A, 60000);
    await expect("push", { ops: [{ kind: "store", id: STORE_A, data: { id: STORE_A, name: "다른 곳 A점", status: "운영중" } }, putFin(foreignFin)] }, outside);
    assert.deepEqual((await readVendorBills(outside)).bills, []);
    await vendorQuery(outside, "detail", { id: a.id }, 404);
    await vendorAction(outside, "link", { id: a.id, finId: foreignFin.id }, 404);
    assert.equal((await vendorQuery(admin, "expenses", { id: a.id, q: foreignFin.id })).expenses.length, 0);
  } finally {
    env.MW_LAYOUT_WORKSPACES = workspace;
  }

  const aLink = finId => ({ id: a.id, finId });
  const bLink = finId => ({ id: b.id, finId });
  const candidates = (await vendorQuery(staff, "expenses", { id: a.id })).expenses;
  for (const row of [direct, unassigned]) assert.ok(candidates.some(item => item.id === row.id));
  assert.deepEqual((await vendorQuery(staff, "expenses", { id: a.id, q: direct.memo })).expenses.map(item => item.id), [direct.id]);
  for (const row of [income, payroll, directB]) {
    assert.equal(candidates.some(item => item.id === row.id), false);
    const rejected = await request("os/vendor/link", aLink(row.id), staff);
    assert.ok([400, 404, 409].includes(rejected.status), JSON.stringify(rejected));
  }
  await vendorAction(admin, "link", aLink(large.id), 409);
  const duplicate = await Promise.all([vendorAction(staff, "link", aLink(direct.id)), vendorAction(staff, "link", aLink(direct.id))]);
  assert.deepEqual(duplicate.map(response => response.bill.paid), [60000, 60000]);
  assert.equal((await vendorAction(admin, "link", aLink(unassigned.id))).bill.paid, 100000);
  await vendorAction(admin, "link", bLink(unassigned.id), 409);
  await vendorAction(admin, "unlink", aLink(unassigned.id));
  assert.equal((await vendorAction(staff, "link", bLink(unassigned.id))).bill.paid, 40000);
  await vendorAction(staff, "unlink", bLink(unassigned.id));
  await vendorAction(staff, "link", aLink(unassigned.id));
  assert.equal((await vendorAction(staff, "link", bLink(directB.id))).bill.remaining, 0);

  const payment = (id, amount, memo) => ({ id, amount, date, memo, requestId: crypto.randomUUID() });
  const advance = payment(a.id, 80000, "샘플 업체대금 직접 기록");
  const added = await Promise.all([vendorAction(staff, "record", advance), vendorAction(staff, "record", advance)]);
  assert.deepEqual(added.map(response => response.bill.paid), [180000, 180000]);
  await vendorAction(staff, "record", { ...advance, amount: 1 }, 409);
  const race = await Promise.all(["동시 지급 검증 1", "동시 지급 검증 2"].map(memo => request("os/vendor/record", payment(a.id, 100000, memo), staff)));
  assert.deepEqual(race.map(response => response.status).sort(), [200, 409]);

  const { bill: settledA, payments } = await vendorQuery(staff, "detail", { id: a.id });
  assert.deepEqual([settledA.paid, settledA.remaining, payments.length], [280000, 20000, 4]);
  assert.ok(payments.every(row => row.valid));
  await vendorAction(staff, "save", { ...edit, requestId: crypto.randomUUID(), revision: settledA.revision, total: 100000 }, 409);
  const finances = (await expect("state", null, staff)).entities.fin;
  assert.equal(finances.find(row => row.id === unassigned.id).storeId || "", "");
  const createdExpenses = finances.filter(row => row.source === "vendor");
  assert.equal(createdExpenses.length, 2);
  assert.deepEqual(createdExpenses.map(row => row.amount).sort((x, y) => x - y), [80000, 100000]);
  assert.ok(createdExpenses.every(row => row.kind === "지출" && row.storeId === STORE_A && row.date === date));

  const cLink = { id: c.id, finId: invalidC.id };
  await vendorAction(admin, "link", cLink);
  await expect("push", { ops: [{ kind: "fin", id: invalidC.id, deleted: true }] }, admin);
  const broken = await vendorQuery(staff, "detail", { id: c.id });
  assert.deepEqual([broken.bill.issueCount, broken.bill.remaining, broken.payments[0].valid], [1, null, false]);
  await vendorAction(admin, "record", payment(c.id, 10000, "연결 문제 상태"), 409);
  const recovered = await vendorAction(admin, "unlink", cLink);
  assert.deepEqual([recovered.bill.issueCount, recovered.bill.paid, recovered.bill.remaining], [0, 0, 90000]);
  await expect("push", { ops: [putFin({ ...directB, amount: directB.amount + 1 })] }, staff);
  const changedPayment = await vendorQuery(staff, "detail", { id: b.id });
  assert.deepEqual([changedPayment.bill.issueCount, changedPayment.bill.remaining, changedPayment.payments[0].valid], [1, null, false]);
  await expect("push", { ops: [putFin(directB)] }, staff);
  const { bills } = await readVendorBills(staff);
  assert.deepEqual(new Map(bills.map(row => [row.storeId, [row.paid, row.remaining]])), new Map([
    [STORE_A, [280000, 20000]], [STORE_B, [150000, 0]], [STORE_C, [0, 90000]],
  ]));
  // 등록·수정 때 입금 계좌를 같이 저장하고, 계좌를 보내지 않는 수정은 저장된 계좌를 그대로 둬요
  const account = { bank: "가상은행", account: "000-00-000000", holder: "가상 예금주" };
  const current = (await vendorQuery(staff, "detail", { id: c.id })).bill;
  const same = bill => ({ ...inputC, id: bill.id, title: bill.title, total: bill.total, billDate: bill.billDate, dueDate: bill.dueDate, contactId: bill.contactId, jobId: bill.jobId, requestId: crypto.randomUUID(), revision: bill.revision });
  const { bill: withAccount } = await vendorAction(admin, "save", { ...same(current), ...account });
  assert.deepEqual([withAccount.bank, withAccount.account, withAccount.holder], [account.bank, account.account, account.holder]);
  const { bill: kept } = await vendorAction(admin, "save", same(withAccount));
  assert.deepEqual([kept.bank, kept.account, kept.holder], [account.bank, account.account, account.holder]);
  const { bill: cleared } = await vendorAction(admin, "save", { ...same(kept), bank: "", account: "", holder: "" });
  assert.deepEqual([cleared.bank, cleared.account, cleared.holder], ["", "", ""]);
  console.log("업체 대금 API 검증 통과: 거래·돈 출처, 지점과 권한, 중복 방지, 동시 지급과 연결 복구, 입금 계좌 저장");
  return { a: settledA, b, c, spareC };
}

async function openServer() {
  const assets = new Map([
    ["/app", ["app/index.html", "text/html; charset=utf-8"]],
    ["/app/", ["app/index.html", "text/html; charset=utf-8"]],
    ["/app/sw.js", ["app/sw.js", "application/javascript"]],
    ["/app/badge-96.png", ["app/badge-96.png", "image/png"]],
    ["/app/manifest.webmanifest", ["app/manifest.webmanifest", "application/manifest+json"]],
    ["/app/fonts/WantedSansVariable-v1.0.3.woff2", ["app/fonts/WantedSansVariable-v1.0.3.woff2", "font/woff2"]],
    ["/site/img/icon-192.png", ["site/img/icon-192.png", "image/png"]],
    ["/site/img/icon-512.png", ["site/img/icon-512.png", "image/png"]],
  ]);
  const server = createServer(async (incoming, outgoing) => {
    try {
      const url = new URL(incoming.url, `http://127.0.0.1:${server.address().port}`);
      const chunks = [];
      for await (const chunk of incoming) chunks.push(chunk);
      const method = incoming.method;
      const req = new Request(url, { method, headers: incoming.headers, body: method === "GET" || method === "HEAD" ? undefined : Buffer.concat(chunks) });
      const next = async () => {
        if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
        if (url.pathname === "/") return Response.redirect(new URL("/app/", url));
        const asset = assets.get(url.pathname);
        if (!asset) return new Response(null, { status: 404 });
        return new Response(method === "HEAD" ? null : await readFile(new URL(asset[0], ROOT)), { headers: { "content-type": asset[1] } });
      };
      const response = await onRequest({ request: req, env, next });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end(String(error));
    }
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
}

async function checkStagingHeaders(base) {
  for (const method of ["GET", "HEAD"]) {
    const response = await fetch(`${base}/app/`, { method });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    const csp = response.headers.get("content-security-policy");
    assert.ok(csp);
    assert.match(csp, /(?:^|; )connect-src 'self'(?:;|$)/);
    assert.match(csp, /(?:^|; )worker-src 'none'(?:;|$)/);
    assert.match(csp, /(?:^|; )frame-ancestors 'none'(?:;|$)/);
    const body = await response.text();
    if (method === "HEAD") assert.equal(body, "");
    else assert.match(body, /id="stage-app"/);
  }
  const status = await fetch(`${base}/api/status`);
  assert.equal(status.status, 200);
  assert.equal((await status.json()).staging, true);
  for (const path of ["/api/tick", "/api/sp/sync", "/api/msg/send", "/mcp"]) {
    const blocked = await fetch(`${base}${path}`);
    assert.equal(blocked.status, 403);
    assert.equal((await blocked.json()).error, "staging-integration-disabled");
  }
  console.log("스테이징 검증 통과: GET·HEAD 보안 헤더, 환경 표시, 외부 연동 차단");
}

async function serveLocalPreview() {
  const server = await openServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const stop = () => {
    server.close();
    server.closeAllConnections();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const closed = once(server, "close");
  try {
    await checkStagingHeaders(base);
    console.log(`미리보기 ${base}/app/#/store/${STORE_A}`);
    console.log(`테스트 관리자 layout-owner / ${PW}`);
    console.log(`테스트 직원 layout-staff / ${PW}`);
    await closed;
  } finally {
    stop();
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
  }
}

// 매장 모아보기는 전체 매장 화면에 합쳤어요
async function openStoreSummary(page, base) {
  await page.goto(`${base}/app/#/stores`);
  await page.waitForURL(url => url.hash === "#/stores");
  await page.locator("#view [data-store-summaries]").waitFor();
}

// 매장 화면 위 탭(매장 목록 · 예약·고객 · 물품 · 사람·돈)으로 '모든 매장' 화면을 열어요. sub가 있으면 세부 탭까지 눌러요
const STORES_TAB_FOR = {
  "전체 매장 알바·근무": ["people"],
  "전체 매장 업체 대금": ["people", "open-store-payables"],
  "전체 매장 재고·유통기한": ["stock"],
};
async function openStoresTab(page, group, sub, tap = false) {
  const press = locator => tap ? locator.tap() : locator.click();
  await press(page.locator(`#view .stores-hub [data-stores-tab="${group}"]`));
  if (sub) await page.evaluate(() => scrollTo(0, 0));   // 내려가 있으면 세부 탭은 위에 붙은 탭 뒤로 지나가 있어요
  if (sub) await press(page.locator(`#view .stores-hub .store-subnav [data-act="${sub}"]`));
}

// 매장 목록에서 매장을 연 뒤 원하는 탭으로 가요 (목록에는 매장별 바로가기가 없어요)
async function openStoreTabFromList(page, storeId, key) {
  await page.locator(`[data-store-directory] [data-store-id="${storeId}"] .store-card-link`).click();
  await page.locator(`[data-store-header="${storeId}"]`).waitFor();
  await (await showStoreTab(page, key)).click();
}

// 매장 탭은 5개 묶음(1단)과 세부 탭(2단)입니다 — 고를 탭이 다른 묶음에 있으면 그 묶음을 먼저 열어요
async function showStoreTab(page, key) {
  const tab = page.locator(`#view [data-store-page="${key}"]`);
  if (!(await tab.count())) {
    await page.locator(`#view .store-page-nav [data-store-group-keys~="${key}"]`).click();
    await tab.waitFor();
  }
  return tab;
}

async function followStoreRecord(page, row, { idAttribute, label, route, source }) {
  const id = await row.getAttribute(idAttribute);
  const link = row.getByRole("link", { name: label, exact: true });
  const hash = await link.getAttribute("href");
  const [path, query = ""] = hash.split("?");
  assert.equal(path, route);
  assert.ok([...new URLSearchParams(query).values()].includes(id));
  await link.press("Enter");
  await page.waitForURL(url => url.hash === hash);
  const focused = source.and(page.locator(".store-record-focus[data-store-record-focus]"));
  await focused.waitFor();
  assert.equal(await focused.getAttribute(idAttribute), id);
  return focused;
}

async function checkOrderBrowser({ admin, staff, mobile, base, actors, supplies }) {
  const storesPage = `${base}/app/#/stores`;
  const storeOrderRoute = storeId => `#/store/${storeId}/orders`;
  const row = (view, item) => view.locator("[data-order-id]").filter({ hasText: item });
  const group = (page, storeId) => page.locator(`[data-order-store="${storeId}"]`);
  const orderDialog = page => page.locator("[data-order-dialog]");

  async function openStoreOrders(page, storeId) {
    await page.goto(storesPage);
    await openStoreTabFromList(page, storeId, "orders");
    await page.waitForURL(url => url.hash === storeOrderRoute(storeId));
    await page.locator('#view [data-store-page="orders"][aria-current="page"]').waitFor();
  }

  async function submitOrder(page, stock, qty) {
    const supply = page.locator("[data-order-supply]");
    await supply.waitFor();
    assert.equal(await supply.inputValue(), stock.id);
    assert.deepEqual(await supply.locator('option[value]:not([value=""])').evaluateAll(options => options.map(option => option.value)), [stock.id]);
    await page.locator("[data-order-qty]").fill(String(qty));
    await page.locator("[data-order-note]").fill("브라우저 발주 시험");
    await page.locator("[data-order-save]").click();
    await page.waitForURL(url => url.hash === storeOrderRoute(stock.branch_id));
    await row(page, stock.name).getByText("발주 요청", { exact: true }).waitFor();
  }

  async function openInbound(page, tap = false) {
    await openStoreSummary(page, base);
    await openStoresTab(page, "stock", "open-store-inbound", tap);
    await page.waitForURL(url => url.hash === "#/stores/inbound");
    await page.locator('#store-page-data[aria-busy="false"]').waitFor();
  }

  async function openDetail(page, orderRow) {
    await orderRow.locator("[data-order-open]").click();
    await orderDialog(page).waitFor();
  }

  const stockA = supplies[STORE_A], stockB = supplies[STORE_B], stockC = supplies[STORE_C];
  await openStoreOrders(staff, STORE_A);
  await staff.locator("[data-order-new]").click();
  await submitOrder(staff, stockA, 5);
  await openInbound(admin);
  await group(admin, STORE_A).getByText("미입고 건이 없어요.", { exact: true }).waitFor();

  await openStoreOrders(admin, STORE_A);
  await openDetail(admin, row(admin, stockA.name));
  await admin.locator("[data-order-confirm]").click();
  await row(admin, stockA.name).getByText("주문 완료", { exact: true }).waitFor();
  await openStoreOrders(admin, STORE_B);
  assert.equal(await row(admin, stockA.name).count(), 0);
  await (await showStoreTab(admin, "inventory")).click();
  await admin.locator(`[data-sp-order="${stockB.id}"]`).click();
  await submitOrder(admin, stockB, 4);
  await openDetail(admin, row(admin, stockB.name));
  await admin.locator("[data-order-confirm]").click();
  await row(admin, stockB.name).getByText("주문 완료", { exact: true }).waitFor();

  await openStoreOrders(admin, STORE_C);
  await row(admin, stockC.name).getByText("입고 완료", { exact: true }).waitFor();
  assert.equal(await row(admin, stockA.name).count() + await row(admin, stockB.name).count(), 0);
  await openInbound(admin);
  const inboundA = row(group(admin, STORE_A), stockA.name);
  const inboundB = row(group(admin, STORE_B), stockB.name);
  await inboundA.waitFor();
  await inboundB.waitFor();
  await group(admin, STORE_C).getByText("미입고 건이 없어요.", { exact: true }).waitFor();

  await openDetail(admin, inboundA);
  await admin.locator("[data-order-receive-qty]").fill("2");
  const today = (await readStockAlerts(actors.admin)).today;
  const expiresOn = offsetDate(today, 3);
  await orderDialog(admin).getByLabel(/유통기한/).fill(expiresOn);
  await admin.locator("[data-order-receive]").click();
  await inboundA.getByText("부분 입고", { exact: true }).waitFor();
  await inboundA.locator("[data-order-remaining]").getByText("3 개", { exact: true }).waitFor();
  const partialStock = (await readStorePage(actors.admin, STORE_A, "inventory")).items.find(item => item.id === stockA.id);
  assert.equal(partialStock.qty, stockA.qty + 2);
  assert.equal(partialStock.expiry_on, expiresOn);
  const datedLots = await readStockLots(actors.admin, STORE_A, stockA.id);
  assert.deepEqual(datedLots.lots.map(lot => [lot.remainingQty, lot.expiresOn]), [[2, expiresOn]]);

  await openInbound(mobile, true);
  await row(group(mobile, STORE_A), stockA.name).getByText("부분 입고", { exact: true }).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await openDetail(admin, inboundA);
  const remainingInput = admin.locator("[data-order-receive-qty]");
  assert.equal(await remainingInput.getAttribute("max"), "3");
  await remainingInput.fill("3");
  await admin.locator("[data-order-receive]").click();
  await inboundA.waitFor({ state: "hidden" });
  await inboundB.getByText("주문 완료", { exact: true }).waitFor();
  const exactOrder = await followStoreRecord(admin, inboundB, {
    idAttribute: "data-order-id", label: "발주 원본", route: storeOrderRoute(STORE_B), source: row(admin, stockB.name),
  });
  await exactOrder.locator("[data-order-open]:focus").waitFor();
  await admin.keyboard.press("Enter");
  await orderDialog(admin).getByRole("heading", { name: stockB.name, exact: true }).waitFor();
  await orderDialog(admin).getByRole("button", { name: "취소", exact: true }).click();
  await admin.goBack();
  await admin.waitForURL(url => url.hash === "#/stores/inbound");
  await inboundB.getByRole("link", { name: "발주 원본", exact: true }).and(admin.locator(":focus")).waitFor();
  await openStoreOrders(admin, STORE_A);
  await row(admin, stockA.name).getByText("입고 완료", { exact: true }).waitFor();

  const inventory = (await expect("sp/data", null, actors.admin)).sup;
  assert.equal(inventory.find(item => item.id === stockA.id).qty, stockA.qty + 5);
  assert.equal(inventory.find(item => item.id === stockB.id).qty, stockB.qty);
  assert.equal(inventory.find(item => item.id === stockC.id).qty, stockC.qty + 10);
  console.log("발주 브라우저 검증: A·B 지점 요청과 확정, C 지점 격리, 부분·완료 입고, 모바일 전체 미입고와 재고 반영");
}

async function checkReservationBrowser({ admin, mobile, worker, base }) {
  const overview = "#/stores/reservations";
  const title = "전체 매장 예약·수납";
  const group = (page, storeId) => page.locator(`[data-booking-store="${storeId}"]`);
  const booking = (page, store) => group(page, store.id).locator("[data-booking-id]").filter({ hasText: store.customer });
  const paymentButton = (record, recorded = false) => record.getByRole("button", { name: recorded ? "수납 수정" : "수납 기록", exact: true });
  const dialog = page => page.getByRole("dialog", { name: "예약 수납" });
  const receivedDeposit = page => dialog(page).getByLabel("받은 예약금(원)", { exact: true });
  const receivedBalance = page => dialog(page).getByLabel("받은 잔금(원)", { exact: true });

  async function openOverview(page, tap = false) {
    await openStoreSummary(page, base);
    const link = page.locator('#view .stores-hub [data-stores-tab="cust"]');
    if (tap) await link.tap(); else await link.click();
    await page.waitForURL(url => url.hash.split("?")[0] === overview);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    await group(page, STORE_C).waitFor();
  }

  async function recordPayment(page, row, deposit, balance) {
    await paymentButton(row).click();
    await receivedDeposit(page).fill(String(deposit));
    await receivedBalance(page).fill(String(balance));
    await dialog(page).getByRole("button", { name: "수납 저장", exact: true }).click();
    await dialog(page).waitFor({ state: "hidden" });
    await paymentButton(row, true).waitFor();
  }

  const [a, b] = STORE_PAGE_FIXTURES;
  await openOverview(admin);
  const aRow = booking(admin, a), bRow = booking(admin, b);
  await aRow.getByText("수납 미기록", { exact: true }).waitFor();
  await bRow.getByText("수납 미기록", { exact: true }).waitFor();
  assert.equal(await group(admin, STORE_A).getByText(b.customer, { exact: true }).count(), 0);
  assert.equal(await group(admin, STORE_C).locator("[data-booking-id]").count(), 0);
  await recordPayment(admin, aRow, 50000, 10000);
  await recordPayment(admin, bRow, 25000, 100000);
  assert.match(await aRow.innerText(), /50,000\s*원/);
  assert.match(await aRow.innerText(), /10,000\s*원/);
  const totals = await admin.locator("#view").innerText();
  assert.match(totals, /받은 예약금\s*75,000\s*원/);
  assert.match(totals, /받은 잔금\s*110,000\s*원/);
  assert.match(totals, /확인된 남은 금액\s*115,000\s*원/);

  const previous = admin.getByRole("button", { name: "이전 달", exact: true });
  const previousMonth = await previous.getAttribute("data-month");
  await previous.click();
  await admin.waitForURL(url => url.hash === `${overview}?month=${previousMonth}`);
  await aRow.waitFor({ state: "hidden" });
  await group(admin, STORE_C).waitFor();
  await admin.getByRole("button", { name: "다음 달", exact: true }).click();
  await paymentButton(aRow, true).waitFor();
  const overviewHash = new URL(admin.url()).hash;
  const storeBooking = await followStoreRecord(admin, aRow, {
    idAttribute: "data-booking-id", label: "예약 원본", route: `#/store/${STORE_A}/reservations`,
    source: admin.locator("#store-page-data [data-booking-id]").filter({ hasText: a.customer }),
  });
  await admin.getByRole("heading", { name: a.name, exact: true, level: 1 }).waitFor();
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  assert.equal(new URLSearchParams(new URL(admin.url()).hash.split("?")[1]).get("day"), day);
  assert.equal(await admin.getByLabel("예약 이용일", { exact: true }).inputValue(), day);
  await storeBooking.locator("[data-store-reservation]:focus").waitFor();
  await admin.keyboard.press("Enter");
  await admin.locator("#m-box").getByText(a.customer, { exact: true }).waitFor();
  await admin.locator("#m-box").getByRole("button", { name: "닫기", exact: true }).click();
  await paymentButton(storeBooking, true).click();
  assert.equal((await receivedDeposit(admin).inputValue()).replaceAll(",", ""), "50000");
  assert.equal((await receivedBalance(admin).inputValue()).replaceAll(",", ""), "10000");
  await dialog(admin).getByRole("button", { name: "닫기", exact: true }).click();
  await admin.goBack();
  await admin.waitForURL(url => url.hash === overviewHash);
  await aRow.getByRole("link", { name: "예약 원본", exact: true }).and(admin.locator(":focus")).waitFor();

  await openOverview(mobile, true);
  await paymentButton(booking(mobile, b), true).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await worker.goto(`${base}/app/${overview}`);
  await worker.waitForFunction(() => location.hash.startsWith("#/space"));
  assert.equal(await worker.getByRole("heading", { name: title, exact: true }).count(), 0);
  assert.equal(await worker.getByText(a.customer, { exact: true }).count(), 0);
  console.log("예약·수납 브라우저 검증: 전체 매장과 지점별 동일 기록, 합계, 월 이동, 화면 폭 320px, 현장 권한");
}

async function checkLaborBrowser({ admin, staff, mobile, worker, base, labor, actors }) {
  const title = "전체 매장 알바·근무";
  const overview = "#/stores/staff";
  const group = (page, storeId) => page.locator(`[data-labor-store="${storeId}"]`);
  const shift = (panel, row) => panel.locator(`[data-labor-shift="${row.id}"]`);
  const pay = (panel, row) => panel.locator(`[data-labor-pay="${row.id}"]`);
  const { month, aPay, bPay, cPay, sharedPay, unassignedPay, shifts } = labor;

  await openStoreSummary(admin, base);
  await openStoresTab(admin, ...STORES_TAB_FOR[title]);
  await admin.waitForURL(url => url.hash.split("?")[0] === overview);
  await admin.getByRole("heading", { name: title, exact: true }).waitFor();
  await group(admin, STORE_C).waitFor();
  await shift(group(admin, STORE_A), shifts[0]).waitFor();
  await shift(group(admin, STORE_B), shifts[1]).waitFor();
  await shift(group(admin, STORE_C), shifts[2]).waitFor();
  assert.match(await shift(group(admin, STORE_A), shifts[0]).innerText(), /09:00.*14:00/s);
  assert.equal(await shift(group(admin, STORE_A), shifts[1]).count(), 0);
  assert.match(await pay(group(admin, STORE_A), aPay).innerText(), /지급 완료/);
  assert.match(await pay(group(admin, STORE_A), aPay).innerText(), /55,000\s*원/);
  assert.match(await pay(group(admin, STORE_B), bPay).innerText(), /미지급/);
  assert.match(await pay(group(admin, STORE_C), cPay).innerText(), /미확정/);
  assert.equal(await pay(admin, sharedPay).count(), 1);
  assert.equal(await pay(admin, unassignedPay).count(), 1);
  for (const storeId of [STORE_A, STORE_B, STORE_C]) {
    assert.equal(await pay(group(admin, storeId), sharedPay).count(), 0);
    assert.equal(await pay(group(admin, storeId), unassignedPay).count(), 0);
  }
  assert.match(await admin.locator("#view").innerText(), /100,000\s*원/);

  await admin.goto(`${base}/app/#/store/${STORE_B}/overview`);
  await (await showStoreTab(admin, "staff")).click();
  await admin.waitForURL(url => url.hash.split("?")[0] === `#/store/${STORE_B}/staff`);
  await shift(admin, shifts[1]).waitFor();
  assert.equal(await shift(admin, shifts[0]).count(), 0);
  assert.match(await pay(admin, bPay).innerText(), /72,000\s*원/);
  assert.equal(await pay(admin, aPay).count(), 0);

  await staff.goto(`${base}/app/${overview}?month=${month}`);
  await shift(group(staff, STORE_A), shifts[0]).waitFor();
  assert.equal(await staff.locator("[data-labor-pay]").count(), 0);
  assert.doesNotMatch(await staff.locator("#view").innerText(), /55,000|72,000|100,000/);
  await mobile.goto(`${base}/app/${overview}?month=${month}`);
  await shift(group(mobile, STORE_B), shifts[1]).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await worker.goto(`${base}/app/${overview}?month=${month}`);
  await worker.waitForFunction(() => location.hash.startsWith("#/space"));
  assert.equal(await worker.getByRole("heading", { name: title, exact: true }).count(), 0);
  assert.equal(await worker.locator("[data-labor-shift], [data-labor-pay]").count(), 0);

  await admin.getByRole("button", { name: "근무표 열기", exact: true }).click();
  await admin.waitForURL(url => url.hash === "#/people/sched");
  const workerId = shifts[6].staff_id;
  const cell = admin.locator(`[data-mp="cell"][data-s="${workerId}"][data-d^="${month}"]`)
    .filter({ hasNot: admin.locator('[data-mp="shift"]') }).first();
  await cell.waitFor();
  const date = await cell.getAttribute("data-d");
  await cell.click();
  const form = admin.locator("#m-box");
  await form.getByLabel("근무 매장", { exact: true }).selectOption(STORE_B);
  await form.getByLabel("시작", { exact: true }).fill("22:00");
  await form.getByLabel("끝", { exact: true }).fill("02:00");
  await form.getByLabel("다음 날 퇴근", { exact: true }).check();
  await form.getByRole("button", { name: "저장", exact: true }).click();
  await form.getByLabel("근무 매장", { exact: true }).waitFor({ state: "hidden" });
  const saved = (await readLaborOverview(actors.admin, month)).shifts.find(row => row.staff_id === workerId && row.date === date);
  assert.deepEqual([saved.store_id, saved.t_start, saved.t_end], [STORE_B, "22:00", "26:00"]);
  await admin.locator(`[data-mp="cell"][data-s="${workerId}"][data-d="${date}"] [data-mp="shift"]`).click();
  assert.equal(await form.getByLabel("근무 매장", { exact: true }).inputValue(), STORE_B);
  assert.equal(await form.getByLabel("다음 날 퇴근", { exact: true }).isChecked(), true);
  await form.getByRole("button", { name: "취소", exact: true }).click();
  await admin.goto(`${base}/app/${overview}?month=${month}`);
  await shift(group(admin, STORE_B), saved).waitFor();
  assert.match(await shift(group(admin, STORE_B), saved).innerText(), /22:00.*다음 날 02:00/s);
  console.log("알바·근무 브라우저 검증: 지점별 근무와 급여, 전체 미지급 합계, 화면 폭 320px, 역할 제한");
}

async function checkVendorBrowser({ admin, staff, mobile, worker, base, vendor }) {
  const title = "전체 매장 업체 대금";
  const overview = "#/stores/payables";
  const row = (page, bill) => page.locator(`[data-vendor-bill="${bill.id}"]`);
  const group = (page, storeId) => page.locator(`[data-vendor-store="${storeId}"]`);
  const { a, b, c, spareC } = vendor;

  await openStoreSummary(admin, base);
  await openStoresTab(admin, ...STORES_TAB_FOR[title]);
  await admin.waitForURL(url => url.hash.split("?")[0] === overview);
  await admin.getByRole("heading", { name: title, exact: true }).waitFor();
  for (const bill of [a, b, c]) {
    await row(group(admin, bill.storeId), bill).waitFor();
  }
  assert.match(await row(admin, a).innerText(), /280,000\s*원/);
  assert.match(await row(admin, a).innerText(), /20,000\s*원/);
  assert.match(await row(admin, b).innerText(), /150,000\s*원/);
  assert.match(await row(admin, c).innerText(), /90,000\s*원/);
  assert.match(await admin.locator("#view").innerText(), /430,000\s*원/);
  assert.match(await admin.locator("#view").innerText(), /110,000\s*원/);
  assert.equal(await row(admin, a).getByRole("link", { name: a.jobTitle, exact: true }).getAttribute("href"), `#/outsourcing/jobs/${a.jobId}`);
  await admin.getByRole("button", { name: "지급 남음", exact: true }).click();
  await row(admin, a).waitFor();
  assert.equal(await row(admin, b).count(), 0);
  await admin.getByRole("button", { name: "전체", exact: true }).click();
  await row(admin, b).waitFor();

  await admin.goto(`${base}/app/#/store/${STORE_B}/overview`);
  await (await showStoreTab(admin, "payables")).click();
  await admin.waitForURL(url => url.hash.split("?")[0] === `#/store/${STORE_B}/payables`);
  await row(admin, b).waitFor();
  for (const bill of [a, c]) assert.equal(await row(admin, bill).count(), 0);

  await staff.goto(`${base}/app/${overview}`);
  await row(staff, a).waitFor();
  await mobile.goto(`${base}/app/${overview}`);
  await row(mobile, c).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await worker.goto(`${base}/app/${overview}`);
  await worker.waitForFunction(() => location.hash.startsWith("#/space"));
  assert.equal(await worker.getByRole("heading", { name: title, exact: true }).count(), 0);
  assert.equal(await worker.locator("[data-vendor-bill]").count(), 0);

  await admin.goto(`${base}/app/#/store/${STORE_C}/payables`);
  const openDetail = () => row(admin, c).getByRole("button", { name: "상세", exact: true }).click();
  const detail = admin.getByRole("dialog", { name: "업체 대금 상세", exact: true });
  await openDetail();
  await detail.getByRole("button", { name: "기존 지출 연결", exact: true }).click();
  const attach = admin.getByRole("dialog", { name: "기존 지출 연결", exact: true });
  await attach.getByRole("combobox", { name: "연결할 지출", exact: true }).selectOption(spareC.id);
  await attach.getByRole("button", { name: "지출 연결", exact: true }).click();
  await attach.waitFor({ state: "hidden" });
  await admin.waitForFunction(id => document.querySelector(`[data-vendor-bill="${id}"]`)?.textContent.includes("75,000"), c.id);

  await openDetail();
  await detail.getByRole("button", { name: "지급 기록", exact: true }).click();
  const record = admin.getByRole("dialog", { name: "지급 기록", exact: true });
  await record.getByRole("spinbutton", { name: "실제 지급액(원)", exact: true }).fill("10000");
  const memo = "C점 브라우저 지급 검증";
  await record.getByRole("textbox", { name: "메모", exact: true }).fill(memo);
  await record.getByRole("button", { name: "지급 저장", exact: true }).click();
  await record.waitFor({ state: "hidden" });
  await admin.waitForFunction(id => document.querySelector(`[data-vendor-bill="${id}"]`)?.textContent.includes("65,000"), c.id);
  await openDetail();
  await detail.getByRole("listitem").filter({ hasText: memo }).getByRole("button", { name: "돈에서 보기", exact: true }).click();
  await admin.waitForURL(url => url.hash === "#/money");
  const entries = admin.locator(".fin-row").filter({ hasText: memo });
  await entries.waitFor();
  assert.equal(await entries.count(), 1);
  // PC: 화면 위쪽 주 버튼은 채팅·매장·프로젝트에서 높이와 둥글기가 같고, 채팅 목록과 대화 칸은 모서리 없이 이어져요
  const heads = [];
  for (const [route, button] of [["stores", ".page-head .btn-pri"], ["projects", ".page-head .btn-pri"], ["chat", ".workspace-chat-new-btn"]]) {
    await admin.goto(`${base}/app/#/${route}`);
    await admin.locator(`#view ${button}`).waitFor();
    heads.push(await admin.locator(`#view ${button}`).evaluate(el => { const c = getComputedStyle(el); return [el.offsetHeight, c.borderRadius, c.fontSize, c.fontWeight, c.backgroundColor].join("|"); }));
  }
  assert.equal(new Set(heads).size, 1, heads.join("\n"));
  assert.deepEqual(await admin.locator("#view .workspace-chat>*").evaluateAll(all => [...new Set(all.map(el => getComputedStyle(el).borderRadius))]), ["0px"]);
  // 업체 불러오기: 등록한 업체를 고르면 계좌가 채워지고, 계좌 없는 업체로 바꾸면 앞 업체의 계좌가 남지 않아요
  await admin.goto(`${base}/app/#/store/${STORE_A}/payables`);
  await admin.locator("[data-vendor-new]").first().waitFor();
  await admin.evaluate(() => DB.contacts.push(
    { id: "c_pick_a", kind: "거래처", company: "계좌 있는 업체", name: "계좌 있는 업체", bank: "가상은행", account: "111-22-333333", holder: "가상 예금주" },
    { id: "c_pick_b", kind: "거래처", company: "계좌 없는 업체", name: "담당자" }));
  await admin.locator("[data-vendor-new]").first().click();
  const picker = admin.locator("#vp-source"), picked = () => Promise.all(["name", "bank", "account", "holder"].map(id => admin.locator(`#vp-${id}`).inputValue()));
  await picker.click();
  await admin.getByRole("option", { name: /^계좌 있는 업체/ }).click();
  assert.deepEqual(await picked(), ["계좌 있는 업체", "가상은행", "111-22-333333", "가상 예금주"]);
  await picker.click();
  await admin.getByRole("option", { name: /^계좌 없는 업체/ }).click();
  assert.deepEqual(await picked(), ["계좌 없는 업체", "", "", ""]);
  await picker.click();
  await admin.keyboard.press("Escape");
  await admin.locator("#vp-source-pop").waitFor({ state: "hidden" });
  // 일반 드롭다운도 직접 그린 목록으로 열리고, 고르면 select 값이 바뀌어요
  const storeSelect = admin.locator("#vp-store"), list = admin.locator(".dd-pop");
  await storeSelect.click();
  await list.locator('.dd-opt[aria-selected="true"]').waitFor();
  await list.locator(".dd-opt").nth(await storeSelect.locator("option").evaluateAll((all, id) => all.findIndex(option => option.value === id), STORE_B)).click();
  assert.deepEqual([await storeSelect.inputValue(), await list.count()], [STORE_B, 0]);
  await storeSelect.press("ArrowDown");
  await admin.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "매", bubbles: true })));
  await admin.keyboard.press("Enter");
  assert.equal(await storeSelect.inputValue(), "");
  await storeSelect.click();
  await admin.keyboard.press("Escape");
  assert.deepEqual([await list.count(), await admin.locator(".vendor-pay-dialog").isVisible()], [0, true]);
  await admin.locator(".vendor-pay-dialog [data-g='modal-close']").click();
  await admin.evaluate(() => { DB.contacts = DB.contacts.filter(c => !c.id.startsWith("c_pick_")); });
  // 휴대폰 320px: 지금 보는 세부 탭이 화면 안에 있고, 업무보드 고르기 칸이 잘리지 않아요
  const inView = target => target.evaluate(element => { const box = element.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; });
  await mobile.goto(`${base}/app/#/store/${STORE_A}/my/fac`);
  const currentTab = mobile.locator('.store-subnav [aria-current="page"][data-store-sub="fac"]');
  await currentTab.waitFor();
  assert.equal(await inView(currentTab), true);
  await mobile.goto(`${base}/app/#/board`);
  await mobile.locator('[data-act="f-bd-assignee"]').waitFor();
  assert.equal(await inView(mobile.locator('[data-act="f-bd-assignee"]')), true);
  // 휴대폰: 두 칸 줄에서 글이 잘리면 한 칸씩 펴고, 짧은 줄은 두 칸을 지켜요. 옆으로 더 있는 탭은 끝을 표시해요
  await mobile.goto(`${base}/app/#/projects`);
  await mobile.locator('[data-act="new-project"]').first().waitFor();
  const helper = await mobile.evaluate(async () => {
    const wait = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const field = (label, control) => `<div><label>${label}</label>${control}</div>`;
    document.querySelector("#modal-root").classList.add("show");
    document.querySelector("#m-box").innerHTML = `<div class="m-grid2">${field("가", "<select><option>짧음</option><option>아주아주 길어서 반 칸에는 절대로 들어가지 않는 선택지</option></select>")}${field("나", "<input>")}${field("다", "<input>")}${field("라", "<input placeholder='짧게'>")}</div>
      <div class="seg">${Array.from({ length: 12 }, (_, i) => `<button class="${i === 11 ? "on" : ""}">세그먼트 ${i}</button>`).join("")}</div>`;
    await wait();
    const seg = document.querySelector("#m-box .seg"), on = seg.querySelector(".on").getBoundingClientRect(), more = seg.dataset.more;
    seg.scrollLeft = 0; seg.dispatchEvent(new Event("scroll")); await wait();
    const result = { wide: [...document.querySelectorAll("#m-box .m-grid2>div")].map(cell => cell.classList.contains("mg-wide")), onScreen: on.left >= 0 && on.right <= innerWidth, more, start: seg.dataset.more, lines: seg.offsetHeight };
    closeModal();
    return result;
  });
  assert.deepEqual([helper.wide, helper.onScreen, helper.more, helper.start], [[true, true, false, false], true, "l", "r"]);
  assert.ok(helper.lines < 60, `세그먼트가 한 줄이어야 해요 (${helper.lines}px)`);
  // 현장 근무자 휴대폰: 제목이 위쪽 아이콘과 겹치지 않고, 하단 탭은 오늘부터 시작해요
  await worker.goto(`${base}/app/#/space`);
  await worker.locator("#view .sp-sect").first().waitFor();
  const originalSize = worker.viewportSize();
  await worker.setViewportSize({ width: 360, height: 740 });
  const fieldBar = await worker.evaluate(async () => {
    const title = document.querySelector("#topbar .m-ttl"), clash = [];
    for (const name of ["오늘 할 일", "청소 체크리스트", "아주 길게 지은 매장 이름 건대입구역 1호점"]) {
      document.querySelector("#view h1").textContent = name;
      await new Promise(done => setTimeout(done, 100));
      const box = title.getBoundingClientRect();
      if (box.width < 60 || [...document.querySelectorAll("#topbar button, #topbar summary")].filter(icon => !icon.closest(".app-account-panel")).some(icon => { const other = icon.getBoundingClientRect(); return other.width && other.left < box.right && other.right > box.left; })) clash.push(name);
    }
    return { clash, first: document.querySelector("#tabbar [data-nav]").dataset.nav, icons: new Set([...document.querySelectorAll("#tabbar svg")].map(icon => icon.innerHTML)).size, tabs: document.querySelectorAll("#tabbar svg").length };
  });
  await worker.setViewportSize(originalSize);
  assert.deepEqual([fieldBar.clash, fieldBar.first, fieldBar.icons], [[], "space", fieldBar.tabs]);
  // 매장 목록 필터를 펼치면 브랜드·지역 칸이 서로 겹치거나 판 밖으로 나가지 않아요
  await mobile.goto(`${base}/app/#/stores`);
  const filterButton = mobile.locator("[data-store-list-filters]"), closedAt = await filterButton.boundingBox();
  await filterButton.tap();
  assert.deepEqual(await filterButton.boundingBox(), closedAt, "필터를 열어도 버튼은 제자리에 있어요");
  const filterBoxes = await mobile.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect(), panel = box(".store-filter-fields"), brand = box('[data-act="f-st-brand"]'), region = box('[data-act="f-st-region"]');
    return { apart: brand.right <= region.left || brand.bottom <= region.top, inside: brand.right <= panel.right && region.right <= panel.right, textSize: getComputedStyle(document.documentElement).webkitTextSizeAdjust };
  });
  assert.deepEqual(filterBoxes, { apart: true, inside: true, textSize: "100%" });
  await filterButton.tap();
  assert.deepEqual([await mobile.locator(".store-filter-fields").isVisible(), await filterButton.boundingBox()], [false, closedAt]);
  // 휴대폰 재고 줄: 발주·관리 버튼과 수량이 이름 아래 한 줄에 나란히 있어요
  const stockSize = mobile.viewportSize();
  await mobile.setViewportSize({ width: 360, height: 740 });
  await mobile.goto(`${base}/app/#/store/${STORE_A}/inventory`);
  await mobile.locator(".sup-row .su-num").first().waitFor();
  const stockRow = await mobile.locator(".sup-row").first().evaluate(row => {
    const box = selector => row.querySelector(selector).getBoundingClientRect(), name = box(".su-nm"), order = box("[data-sp-order]"), qty = box(".su-q");
    return { below: order.top >= name.bottom, level: Math.abs(order.top - qty.top) < 3, right: Math.abs(qty.right - row.getBoundingClientRect().right) < 2, page: document.documentElement.scrollWidth <= innerWidth };
  });
  assert.deepEqual(stockRow, { below: true, level: true, right: true, page: true });
  await mobile.setViewportSize(stockSize);
  // 검색 칸에는 모두 돋보기가 있고, 글자가 아이콘과 겹치지 않아요
  for (const [path, box] of [["/stores", "f-st-q"], ["/projects", "f-pj-q"]]) {
    await mobile.goto(`${base}/app/#${path}`);
    const searchBox = mobile.locator(`[data-act="${box}"]`);
    await searchBox.waitFor({ state: "attached" });
    assert.deepEqual(await searchBox.evaluate(input => { const style = getComputedStyle(input); return [style.backgroundImage.includes("svg"), style.paddingLeft]; }), [true, "38px"], path);
  }
  // 움직임: 체크·수량·버튼 로딩이 끝나면 글과 버튼이 원래대로 남아요. 동작 줄이기를 켜면 바로 바뀌어요
  // (수량은 따로 만든 품목으로 — 있던 품목을 줄이면 유통기한이 빠른 입고분이 먼저 빠져요)
  const motionSupply = await mobile.evaluate(async branch => (await api("sp/sup/save", { branch_id: branch, name: "움직임 품목", qty: 50, min_qty: 1, unit: "개" })).supply.id, STORE_A);
  for (const reducedMotion of ["no-preference", "reduce"]) {
    await mobile.emulateMedia({ reducedMotion });
    await mobile.goto(`${base}/app/#/plan`);
    await mobile.evaluate(() => { DB.plans = DB.plans.filter(plan => plan.id !== "mo_test"); DB.plans.push({ id: "mo_test", memberId: ME.id, scope: "d", key: todayStr(), type: "item", text: "움직임 시험", done: false, createdAt: new Date().toISOString() }); route(); });
    const checkSize = await mobile.locator('[data-act="pl-toggle"][data-id="mo_test"]').boundingBox();
    assert.ok(Math.abs(checkSize.width - checkSize.height) < .5 && checkSize.width >= 18, JSON.stringify(checkSize));   // 체크 칸은 정사각형
    await mobile.locator('[data-act="pl-toggle"][data-id="mo_test"]').tap();
    await mobile.waitForTimeout(600);
    assert.deepEqual(await mobile.evaluate(() => [DB.plans.find(plan => plan.id === "mo_test").done, document.querySelectorAll(".mo-strike,.mo-draw").length, document.querySelector('[data-act="pl-toggle"][data-id="mo_test"]').closest(".pl-item").querySelector(".tx").innerHTML]), [true, 0, "움직임 시험"]);
    await mobile.goto(`${base}/app/#/store/${STORE_A}/inventory`);
    const motionRow = mobile.locator(`[data-supply-id="${motionSupply}"]`);
    for (const [step, expected] of [["1", "51"], ["-1", "50"]]) {
      await motionRow.locator(`[data-sp-sq$="|${step}"]`).tap();
      await mobile.waitForFunction(([id, value]) => { const line = document.querySelector(`[data-supply-id="${id}"]`); return line?.querySelector(".su-num")?.firstChild.data === value && !line.querySelector(".mo-roll"); }, [motionSupply, expected]);
    }
  }
  await Promise.all([
    mobile.waitForResponse(response => response.url().endsWith("/api/push") && (response.request().postData() || "").includes("mo_test")),
    mobile.evaluate(() => { DB.plans = DB.plans.filter(plan => plan.id !== "mo_test"); saveDB(); }),
  ]);
  await mobile.evaluate(id => api("sp/sup/del", { id }), motionSupply);
  // 확인 창: 아니요는 쓰던 창을 남기고, 겹쳐 뜬 창과 닫힌 창의 흔적은 사라져요
  await mobile.emulateMedia({ reducedMotion: "no-preference" });
  await mobile.goto(`${base}/app/#/plan`);
  await mobile.locator(".pl-tabs .seg").waitFor();
  await mobile.evaluate(() => { projectFormModal(null); document.querySelector("#pf-name").value = "쓰던 이름"; window.asked = []; ask("이 기록을 지울까요? 되돌릴 수 없어요.").then(x => asked.push(x)); });
  const askBox = mobile.getByRole("alertdialog");
  assert.deepEqual([await askBox.locator(".ask-t").innerText(), await askBox.locator(".ask-m").innerText(), await askBox.locator("#cf-yes").innerText()], ["이 기록을 지울까요?", "되돌릴 수 없어요.", "지우기"]);
  await askBox.locator("#cf-no").tap();
  await mobile.waitForFunction(() => asked.length === 1 && !document.querySelector(".ask-root"));
  assert.deepEqual(await mobile.evaluate(() => [asked[0], document.querySelector("#pf-name").value]), [false, "쓰던 이름"]);
  await mobile.evaluate(() => { askText("새 이름").then(x => asked.push(x)); closeModal(); });
  await mobile.locator("#cf-in").fill("하루"); await mobile.keyboard.press("Enter");
  await mobile.waitForFunction(() => asked[1] === "하루" && !document.querySelector(".ask-root,.m-ghost"));
  // 맨 위 탭은 상단바 아래에 붙고, 세부 세그먼트는 원래 자리에서 가려지지 않아요
  for (const page of [mobile, admin]) {
    await page.goto(`${base}/app/#/store/${STORE_A}`);
    await page.locator("#view .st-host .store-page-nav").waitFor();
    await page.locator("#view .store-subnav button").first().waitFor();   // 세부 탭은 매장 자료를 받은 뒤에 그려져요
    const top = () => page.waitForFunction(() => { const nav = document.querySelector("#view .st-nav"), sub = document.querySelector("#view .store-subnav button"); if (!nav || !sub) return null; const r = sub.getBoundingClientRect(); return [Math.round(nav.getBoundingClientRect().top - document.querySelector("#topbar").getBoundingClientRect().bottom), sub.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))]; }).then(x => x.jsonValue());   // 자료를 받아 다시 그리는 순간은 건너뛰고 재요
    assert.equal((await top())[1], true);
    await page.evaluate(() => { document.querySelector("#view").style.minHeight = "2300px"; scrollTo(0, 500); });
    await page.waitForFunction(() => document.querySelector("#view .st-stuck"));
    assert.deepEqual(await top(), [0, false]);
    await page.evaluate(() => { document.querySelector("#view").style.minHeight = ""; scrollTo(0, 0); });
  }
  await admin.goto(`${base}/app/#/stores/stock`);
  assert.equal(await admin.locator("#view .stores-hub .store-subnav button").first().evaluate(sub => { const r = sub.getBoundingClientRect(); return sub.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), true);
  // 홈 '매장 한눈에': 긴 지역이 있어도 매장명은 한 줄이고 상태는 오른쪽 끝에 붙어요
  await mobile.goto(`${base}/app/#/dashboard`);
  await mobile.locator("#view .st-line").first().waitFor();
  const storeLine = await mobile.evaluate(() => { const row = document.querySelector("#view .st-line"), name = row.querySelector(".pj-nm"); name.textContent = "밍글 무인카페 건대화양점"; row.querySelector(".dash-row-note").textContent = "서울 광진구 건대입구역"; const r = row.getBoundingClientRect(); return [name.getBoundingClientRect().height < 30, r.right - row.querySelector(".pill").getBoundingClientRect().right < 6]; });
  assert.deepEqual(storeLine, [true, true]);
  // 달 이동: '이번 달'이 나타나도 꺾쇠는 제자리에 있고, '이번 달'은 꺾쇠 왼쪽(아주 좁으면 윗줄)에 있어 겹치지 않아요
  for (const page of [mobile, admin]) for (const path of ["stores/reservations", "stores/staff", "stores/cashflow", `store/${STORE_A}/staff`]) {
    await page.goto(`${base}/app/#/${path}`);
    const arrows = () => page.evaluate(() => ["이전 달", "다음 달"].map(name => { const r = document.querySelector(`#view [aria-label="${name}"]`).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY)]; }).join());
    await page.locator('#view [aria-label="이전 달"]').first().waitFor(); await page.waitForTimeout(400);
    const before = await arrows();
    await page.locator('#view [aria-label="이전 달"]').first().click();
    const current = page.locator("#view .store-page-head").getByText("이번 달", { exact: true });
    await current.waitFor(); await page.waitForTimeout(300);
    assert.equal(await arrows(), before, path);
    const now = await current.boundingBox(), prev = await page.locator('#view [aria-label="이전 달"]').first().boundingBox();
    assert.ok(now.x + now.width <= prev.x + 1 || now.y + now.height <= prev.y + 1, path);
  }
  // 플랜: 일일·주간·월간을 오가도 날짜와 화살표가 화면 가운데 같은 자리에 있어요
  await mobile.goto(`${base}/app/#/plan`);
  const planSize = mobile.viewportSize();
  for (const width of [320, 360, 390]) {
    await mobile.setViewportSize({ width, height: 740 });
    const spots = [];
    for (const mode of ["d", "w", "m"]) {
      await mobile.locator(`.pl-tabs [data-act="pl-mode"][data-v="${mode}"]`).tap();
      await mobile.locator(`.pl-tabs .pl-lbl-${mode}`).waitFor();
      spots.push(await mobile.evaluate(() => { const [prev, label, next, today] = [...document.querySelector(".pl-tabs .mon-nav").children].map(x => x.getBoundingClientRect()); return [prev.left, label.left, next.left, Math.round(label.left + label.right - innerWidth), next.right <= today.left + 3].join(); }));
    }
    assert.equal(new Set(spots).size, 1, `${width}: ${spots}`);
    assert.match(spots[0], /,0,true$/, `${width}: ${spots}`);
  }
  await mobile.setViewportSize(planSize);
  await mobile.locator('.pl-tabs [data-act="pl-mode"][data-v="d"]').tap();
  await mobile.goto(`${base}/app/#/dashboard`);
  await mobile.locator('#view .pj-line[data-act="open-project"]').first().waitFor();
  // 이름 뒤에 두 가지 이상 붙는 줄은 이름이 윗줄을 통째로 써요
  const stacked = await mobile.evaluate(() => { const row = document.querySelector('#view .pj-line[data-act="open-project"]'), name = row.querySelector(".pj-nm"), rest = row.querySelector(".pj-fr"); return [name.getBoundingClientRect().width > row.getBoundingClientRect().width * .9, rest.getBoundingClientRect().top >= name.getBoundingClientRect().bottom, row.getBoundingClientRect().right - rest.getBoundingClientRect().right < 6]; });
  assert.deepEqual(stacked, [true, true, true]);
  // 하단 탭은 화면 아래에서 떠 있고, 좁은 화면에서도 다섯 칸이 모두 들어가요
  const tabSize = mobile.viewportSize();
  for (const width of [320, 390]) {
    await mobile.setViewportSize({ width, height: 700 });
    await mobile.waitForFunction(() => { const bar = document.querySelector("#tabbar"); return !document.documentElement.matches(".tab-away,.no-tab") && bar.getAnimations().every(x => x.playState !== "running"); }).catch(async () => assert.fail(`${width} 하단 탭이 돌아오지 않아요: ${await mobile.evaluate(() => [document.documentElement.className, scrollY, document.documentElement.scrollHeight, location.hash].join())}`));
    const floating = await mobile.evaluate(() => { const bar = document.querySelector("#tabbar"), r = bar.getBoundingClientRect(); return [innerHeight - r.bottom >= 12, r.left >= 12 && innerWidth - r.right >= 12, bar.scrollWidth <= bar.clientWidth]; });
    assert.deepEqual(floating, [true, true, true], String(width));
  }
  await mobile.setViewportSize(tabSize);
  // 하단 탭은 아래로 내려가면 숨고, 위로 되돌리거나 맨 끝·다른 화면으로 가면 다시 나와요
  await mobile.goto(`${base}/app/#/stores`);
  await mobile.locator("#view .page-head .btn-pri").waitFor();
  await mobile.evaluate(() => { const pad = document.createElement("div"); pad.id = "scroll-pad"; pad.style.height = "2400px"; document.querySelector("#view").append(pad); });
  const barAway = () => mobile.evaluate(() => document.querySelector("#tabbar").getBoundingClientRect().top >= innerHeight), scrollBy = async steps => { await mobile.evaluate(() => { dispatchEvent(new WheelEvent("wheel")); }); for (const step of steps) { await mobile.evaluate(y => { scrollTo({ top: scrollY + y, behavior: "instant" }); }, step); await mobile.waitForTimeout(40); } await mobile.waitForTimeout(650); };
  assert.equal(await barAway(), false);
  await mobile.evaluate(() => { scrollTo({ top: 600, behavior: "instant" }); }); await mobile.waitForTimeout(500);
  assert.equal(await barAway(), false, "저절로 움직인 스크롤");
  await mobile.evaluate(() => { scrollTo({ top: 0, behavior: "instant" }); }); await mobile.waitForTimeout(60);
  await scrollBy([10, 10]); assert.equal(await barAway(), false);
  await scrollBy([120, 120, 120]); assert.equal(await barAway(), true);
  assert.ok(await mobile.locator("#view .page-head .btn-pri").evaluate(el => { const r = el.getBoundingClientRect(); return r.bottom <= innerHeight - 12 && innerHeight - r.bottom < 60; }));
  await scrollBy([-6]); assert.equal(await barAway(), true);
  await scrollBy([-30, -30]); assert.equal(await barAway(), false);
  await scrollBy([200, 200]); assert.equal(await barAway(), true);
  await scrollBy([9999]); assert.equal(await barAway(), false);
  await scrollBy([-300, 200]); assert.equal(await barAway(), true);
  await mobile.evaluate(() => { location.hash = "#/plan"; });
  await mobile.waitForTimeout(650);
  assert.equal(await barAway(), false);
  // 대화방·프로젝트 상세 같은 안쪽 화면은 탭 없이 화면을 다 쓰고, 뒤로 가기로 나오면 탭이 돌아와요
  const projectId = await mobile.evaluate(() => DB.projects[0].id);
  for (const [route, inner] of [[`project/${projectId}`, true], ["projects", false], [`store/${STORE_A}/chat`, true], ["chat/stores", true], ["chat", false], ["msg", true], ["msg/log", true], ["members", false], ["admin", true], ["data", true], ["ext", true], ["stores/accounts", true], ["stores/reservations", false], [`store/${STORE_A}/overview`, true], ["stores", false]]) {
    await mobile.evaluate(hash => { location.hash = "#/" + hash; }, route);
    await mobile.waitForTimeout(700);
    assert.equal(await barAway(), inner, route);
    if (inner) assert.equal(await mobile.locator("#topbar .tb-back").isVisible(), true, route);
  }
  // 매장 안에서 탭을 몇 번 옮겨도 위쪽 뒤로 가기 한 번이면 들어오기 전 화면으로, 거기서 한 번 더 누르면 그 앞 화면으로 가요
  for (const hash of ["plan", "stores", `store/${STORE_A}/inventory`, `store/${STORE_A}/orders`, `store/${STORE_A}/inventory`, `store/${STORE_A}/staff`]) { await mobile.evaluate(value => { location.hash = "#/" + value; }, hash); await mobile.waitForTimeout(250); }
  await mobile.locator("#topbar .tb-back").tap();
  await mobile.waitForFunction(() => location.hash === "#/stores");
  await mobile.waitForTimeout(300);
  await mobile.goBack();
  await mobile.waitForFunction(() => location.hash === "#/plan");
  // 하단 탭에 있는 메인 화면에는 뒤로 가기가 없고, 그 밖의 화면에는 있어요
  for (const [route, shown] of [["dashboard", false], ["plan", false], ["stores", false], ["stores/reservations", false], ["chat", false], ["menu", false], ["projects", true], ["money", true], ["board", true], ["members", true], ["space", true], ["data", true]]) {
    await mobile.evaluate(hash => { location.hash = "#/" + hash; }, route);
    await mobile.waitForTimeout(250);
    assert.equal(await mobile.locator("#topbar .tb-back").isVisible(), shown, route);
  }
  // 화면 모양: 설정에서 고르면 바로 바뀌고, 다시 열어도 남고, 일반으로 돌아와요
  const look = () => mobile.evaluate(() => { const glass = q => { const c = getComputedStyle(document.querySelector(q)); return (c.backdropFilter || "").includes("blur(3px)"); }; return [document.documentElement.dataset.look || "", glass("#tabbar"), glass("#topbar .tb-back"), glass("#topbar .app-search"), glass("#top-nt")]; });
  // 설정의 목록: 추가·이름 바꾸기(기존 기록도 함께)·순서·삭제가 바로 저장되고, 같은 이름은 막아요
  await mobile.goto(`${base}/app/#/plan`);
  await mobile.locator("#tabbar .tb-pill").waitFor();
  const settingsBefore = await mobile.evaluate(() => { const project = DB.projects[0]; return { brands: DB.brands.slice(), id: project.id, brand: project.brand }; });
  await mobile.evaluate(() => settingsModal());
  await mobile.locator("#m-box [data-set-go='brands']").tap();
  const brandNames = () => mobile.locator("#m-box .sg-edit>li").evaluateAll(items => items.map(item => item.dataset.name));
  for (const name of ["설정 시험", "설정 시험"]) { await mobile.locator("#set-add").fill(name); await mobile.locator("#m-box .sg-add button").tap(); }
  assert.deepEqual(await brandNames(), [...settingsBefore.brands, "설정 시험"]);
  await mobile.evaluate(id => { DB.projects.find(p => p.id === id).brand = "설정 시험"; }, settingsBefore.id);
  await mobile.locator('#m-box li[data-name="설정 시험"] [data-set-rename]').tap();
  await mobile.locator("#cf-in").fill("바꾼 이름"); await mobile.locator("#cf-yes").tap();
  await mobile.getByRole("alertdialog").getByRole("button", { name: "함께 바꾸기" }).tap();
  await mobile.locator('#m-box li[data-name="바꾼 이름"]').waitFor();
  assert.equal(await mobile.evaluate(id => DB.projects.find(p => p.id === id).brand, settingsBefore.id), "바꾼 이름");
  await mobile.locator('#m-box li[data-name="바꾼 이름"] .sg-drag').focus();
  await mobile.keyboard.press("ArrowUp");
  assert.deepEqual([await brandNames(), await mobile.evaluate(() => DB.brands)], Array(2).fill([...settingsBefore.brands.slice(0, -1), "바꾼 이름", ...settingsBefore.brands.slice(-1)]));
  await mobile.evaluate(({ id, brand }) => { DB.projects.find(p => p.id === id).brand = brand; }, settingsBefore);
  await mobile.locator('#m-box li[data-name="바꾼 이름"] [data-set-del]').tap();
  await Promise.all([mobile.waitForResponse(response => response.url().endsWith("/api/push")), mobile.locator("#cf-yes").tap()]);
  assert.deepEqual([await brandNames(), await mobile.evaluate(() => DB.brands)], [settingsBefore.brands, settingsBefore.brands]);
  await mobile.evaluate(() => closeModal());
  await mobile.goto(`${base}/app/#/plan`);
  assert.deepEqual(await look(), ["glass", true, true, true, true]);   // 기본은 리퀴드 글래스
  for (const [value, expected] of [["", ["", false, false, false, false]], ["glass", ["glass", true, true, true, true]]]) {
    await mobile.evaluate(() => settingsModal());
    await mobile.locator("#m-box [data-set-go='look']").tap();
    await mobile.locator(`#m-box [data-act="look"][data-v="${value}"]`).tap();
    assert.deepEqual(await look(), expected);
    await mobile.reload();
    await mobile.locator("#tabbar .tb-pill").waitFor();
    assert.deepEqual(await look(), expected);
  }
  // 설정의 모든 하위 화면에 뒤로 가기가 있고, 누르면 설정으로 돌아와요. 알림함에서 연 알림 설정은 알림함으로
  await mobile.evaluate(() => settingsModal());
  const setPage = key => mobile.locator(`#m-box .sg-page[data-set-page="${key}"]`), setRows = mobile.locator("#m-box .sg-row:not([data-start], [data-g='logout'])"), seenPages = [];
  await setPage("main").waitFor();
  for (let i = 0, count = await setRows.count(); i < count; i++) {
    await setRows.nth(i).tap();
    const back = mobile.locator("#m-box .sg-page:not([data-set-page='main']) .sg-back");
    await back.waitFor();
    seenPages.push(await mobile.locator("#m-box .sg-page").getAttribute("data-set-page"));
    await back.tap();
    await setPage("main").waitFor();
  }
  assert.deepEqual(seenPages, ["look", "home", "tabbar", "menu", "notify", "password", "name", "brands", "expense", "income", "plan", "help", "wipe"]);
  await mobile.evaluate(() => { closeModal(); return NT.open(); });
  await mobile.locator('#m-box [data-nt="set"]').first().tap();
  await mobile.locator("#nt-set").waitFor();
  assert.equal(await mobile.locator("#m-box .nt-sw").evaluateAll(all => all.every(x => getComputedStyle(x.querySelector("b")).fontWeight === "500" && x.querySelector("input").offsetWidth === 51)), true);
  await mobile.locator("#m-box .sg-back").tap();
  await mobile.locator("#nt-list").waitFor();
  await mobile.evaluate(() => closeModal());
  // 떠 있는 주 버튼은 화면이 달라도 높이·둥글기·테두리·그림자·글자와 자리가 같아요
  const fabs = [];
  for (const [route, button] of [["stores", ".page-head .btn-pri"], ["projects", ".page-head .btn-pri"], ["chat", ".workspace-chat-new-btn"]]) {
    await mobile.goto(`${base}/app/#/${route}`);
    await mobile.locator(`#view ${button}`).waitFor();
    fabs.push(await mobile.locator(`#view ${button}`).evaluate(el => { const c = getComputedStyle(el), r = el.getBoundingClientRect(); return [r.height, Math.round(innerWidth - r.right), Math.round(innerHeight - r.bottom), c.borderRadius, c.borderWidth, c.boxShadow, c.backgroundColor, c.fontSize, c.fontWeight, el.textContent.trim()[0]].join("|"); }));
  }
  assert.equal(new Set(fabs).size, 1, fabs.join("\n"));
  await mobile.goto(`${base}/app/#/plan`);
  await mobile.locator("#tabbar .tb-pill").waitFor();
  // 끝난 일은 위쪽 체크팝으로, 막힌 일은 아래 알림으로
  await mobile.evaluate(() => toast("저장했어요."));
  await mobile.locator(".snack.ok .ckpop").waitFor();
  await mobile.locator(".snack.ok").tap();
  await mobile.locator(".snack.ok").waitFor({ state: "detached" });
  await mobile.evaluate(() => toast("저장하지 못했어요."));
  assert.equal(await mobile.locator(".snack.ok").count(), 0);
  // 하단 탭의 회색 판이 고른 아이콘 뒤에 멈추고, 지나간 아이콘은 원래 크기로 돌아와요
  await mobile.locator('#tabbar [data-nav="plan"]').tap();
  await mobile.waitForFunction(() => { const pill = document.querySelector("#tabbar .tb-pill"), icon = document.querySelector("#tabbar button.on .n-ico"); if (!pill || !icon) return false; const a = pill.getBoundingClientRect(), b = icon.getBoundingClientRect(); const c = document.querySelector("#tabbar button.on").lastChild, range = document.createRange(); range.selectNodeContents(c); const t = range.getBoundingClientRect(); return Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 1 && a.top <= b.top && a.bottom >= t.bottom && a.left <= t.left && a.right >= t.right && ![...document.querySelectorAll("#tabbar .n-ico")].some(x => x.style.transform); });
  // 세그먼트의 흰 판이 고른 칸으로 미끄러지고, 끝나면 흔적 없이 고른 칸만 남아요
  await mobile.emulateMedia({ reducedMotion: "no-preference" });
  await mobile.goto(`${base}/app/#/plan`);
  await mobile.locator('.pl-tabs .seg button.on').waitFor();
  await mobile.evaluate(() => { window.pillSpots = []; const look = () => { const pill = document.querySelector(".pl-tabs .mo-pill"); if (pill) window.pillSpots.push(pill.getBoundingClientRect().left); requestAnimationFrame(look); }; look(); });
  const pillFrom = (await mobile.locator('.pl-tabs .seg button.on').boundingBox()).x;
  await mobile.locator('.pl-tabs .seg button').last().tap();
  await mobile.waitForFunction(() => window.pillSpots.length && !document.querySelector(".mo-pill,.mo-segs"));
  const pillTo = (await mobile.locator('.pl-tabs .seg button.on').boundingBox()).x, pillSpots = await mobile.evaluate(() => window.pillSpots);
  assert.ok(pillTo > pillFrom + 50 && pillSpots.every((x, i) => x >= pillFrom - 2 && x <= pillTo + 2 && (!i || x >= pillSpots[i - 1] - 1)), JSON.stringify([pillFrom, pillTo, pillSpots]));
  await mobile.locator('.pl-tabs .seg button').first().tap();
  await mobile.emulateMedia({ reducedMotion: null });
  // 휴대폰에서도 터치로 같은 목록이 열리고, 바깥을 누르면 목록만 닫혀요
  await mobile.goto(`${base}/app/#/store/${STORE_A}/payables`);
  await mobile.locator("[data-vendor-new]").first().tap();
  const touchSelect = mobile.locator("#vp-store"), touchList = mobile.locator(".dd-pop");
  const touchCenter = async target => { const box = await target.boundingBox(); await mobile.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); };
  await touchSelect.waitFor();
  await mobile.locator("#m-box").evaluate(box => Promise.all(box.getAnimations().map(animation => animation.finished)));   // 창이 다 올라온 뒤에 자리를 재요
  await touchCenter(touchSelect);
  await touchList.locator(".dd-opt").nth(await touchSelect.locator("option").evaluateAll((all, id) => all.findIndex(option => option.value === id), STORE_B)).tap();
  assert.deepEqual([await touchSelect.inputValue(), await touchList.count()], [STORE_B, 0]);
  await touchCenter(touchSelect);
  await touchList.waitFor();
  await touchCenter(mobile.locator("#vendor-dialog-title"));
  assert.deepEqual([await touchList.count(), await mobile.locator(".vendor-pay-dialog").isVisible()], [0, true]);
  await mobile.locator(".vendor-pay-dialog [data-g='modal-close']").tap();
  // 플랜: 할 일을 적고 엔터하면 입력칸에 머물러 이어서 적을 수 있어요
  await admin.goto(`${base}/app/#/plan`);
  await admin.locator("#pl-in").click();
  for (const text of ["이어 적기 하나", "이어 적기 둘", "이어 적기 셋"]) { await admin.keyboard.type(text); await admin.keyboard.press("Enter"); }
  assert.deepEqual(await admin.locator(".pl-item .tx").allInnerTexts(), ["이어 적기 하나", "이어 적기 둘", "이어 적기 셋"]);
  assert.deepEqual(await admin.evaluate(() => [document.activeElement.id, document.activeElement.value]), ["pl-in", ""]);
  // 한글 조합 중 엔터: 조합 중 신호에는 넣지 않고, 이어지는 엔터(없으면 키를 뗄 때)에 한 번만 넣어요
  const composed = await admin.evaluate(() => {
    const press = (type, isComposing) => document.querySelector("#pl-in").dispatchEvent(new KeyboardEvent(type, { key: "Enter", bubbles: true, isComposing }));
    const count = () => document.querySelectorAll(".pl-item").length, seen = [];
    for (const second of [true, false]) {
      document.querySelector("#pl-in").value = "조합 " + second;
      press("keydown", true); seen.push(count());
      if (second) press("keydown", false);
      press("keyup", false); seen.push(count());
    }
    return seen;
  });
  assert.deepEqual(composed, [3, 4, 4, 5]);
  for (let left = 5; left; left--) await admin.locator('[data-act="pl-del"]').first().click();
  // 주간·월간 달력: 일일에 저장되는 할 일을 날짜 칸에서 적고, 적던 노트는 날짜를 눌러도 남아요
  await admin.locator('[data-act="pl-mode"][data-v="w"]').click();
  assert.equal(await admin.locator(".pc-day").count(), 7);
  const planDay = await admin.evaluate(() => todayStr());
  await admin.locator(`.pc-add[data-v="${planDay}"]`).click();
  for (const text of ["달력 하나", "달력 둘"]) { await admin.keyboard.type(text); await admin.keyboard.press("Enter"); }
  assert.deepEqual(await admin.locator(`.pc-day[data-pl-date="${planDay}"] .pc-todo span`).allInnerTexts(), ["달력 하나", "달력 둘"]);
  await admin.keyboard.press("Escape");
  await admin.locator("#pl-day-in").waitFor({ state: "detached" });
  await admin.locator('[data-act="pl-mode"][data-v="m"]').click();
  assert.equal(await admin.locator(".pc-cell").count() % 7, 0);
  await admin.locator("#pl-note").fill("저장 전 노트");
  await admin.locator(`.pc-cell[data-v="${planDay.slice(0, 7)}-15"]`).click();
  await admin.locator(`.pc-cell[data-v="${planDay}"]`).click();
  assert.equal(await admin.locator("#pl-note").inputValue(), "저장 전 노트");
  assert.deepEqual(await admin.locator(".pc-side .pc-todo span").allInnerTexts(), ["달력 하나", "달력 둘"]);
  await admin.locator('.pc-side [data-act="pl-open-day"]').click();
  assert.deepEqual(await admin.locator(".pl-item .tx").allInnerTexts(), ["달력 하나", "달력 둘"]);
  // 할 일을 다른 날짜로 끌어 옮겨요. Esc로 그만두면 그대로예요
  await admin.locator('[data-act="pl-mode"][data-v="w"]').click();
  const otherDay = await admin.evaluate(() => { const today = todayStr(), monday = mondayOf(today); return today === monday ? addDaysStr(monday, 1) : monday; });
  const dragTodo = async () => {
    const from = await admin.locator(".pc-todo", { hasText: "달력 하나" }).boundingBox(), to = await admin.locator(`.pc-day[data-pl-date="${otherDay}"]`).boundingBox();
    await admin.mouse.move(from.x + 40, from.y + 10); await admin.mouse.down();
    await admin.mouse.move(from.x + 55, from.y + 18); await admin.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 4 });
    await admin.locator(".pc-drop").waitFor();
  };
  const movedTodo = admin.locator(`.pc-day[data-pl-date="${otherDay}"] .pc-todo`, { hasText: "달력 하나" });
  await dragTodo(); await admin.keyboard.press("Escape"); await admin.mouse.up();
  assert.equal(await movedTodo.count(), 0);
  await dragTodo(); await admin.mouse.up();
  await movedTodo.waitFor();
  assert.equal(await movedTodo.locator("input").isChecked(), false);
  for (let left = 2; left; left--) await admin.locator('.pc-todo [data-act="pl-del"]').first().click({ force: true });
  console.log("업체 대금 브라우저 검증 통과: 전체와 지점별 합계, 기존 지출 연결, 돈 내역 이동, 모바일과 권한");
}

async function checkExpiryBrowser({ admin, staff, mobile, worker, base, expiry, supplies }) {
  const title = "전체 매장 재고·유통기한";
  const overview = "#/stores/stock";
  const group = (page, storeId) => page.locator(`[data-stock-store="${storeId}"]`);
  const row = (page, supply) => page.locator(`[data-stock-item="${supply.id}"]`);
  const stockA = supplies[STORE_A], stockC = expiry.stock;

  await openStoreSummary(admin, base);
  await openStoresTab(admin, ...STORES_TAB_FOR[title]);
  await admin.waitForURL(url => url.hash.split("?")[0] === overview);
  await admin.getByRole("heading", { name: title, exact: true }).waitFor();
  for (const storeId of [STORE_A, STORE_B, STORE_C]) await group(admin, storeId).waitFor();
  await row(group(admin, STORE_A), stockA).waitFor();
  await row(group(admin, STORE_C), stockC).waitFor();
  assert.match(await row(admin, stockC).innerText(), /부족/);
  assert.match(await row(admin, stockA).innerText(), /임박/);
  assert.equal(await row(group(admin, STORE_A), stockC).count(), 0);
  assert.equal(await row(group(admin, STORE_C), stockA).count(), 0);

  await staff.goto(`${base}/app/${overview}`);
  await row(staff, stockA).waitFor();
  await mobile.goto(`${base}/app/${overview}`);
  await row(mobile, stockC).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await worker.goto(`${base}/app/${overview}`);
  await worker.waitForFunction(() => location.hash.startsWith("#/space"));
  assert.equal(await worker.locator("[data-stock-item]").count(), 0);

  await admin.goto(`${base}/app/#/store/${STORE_C}/inventory`);
  const inventory = admin.locator(".sup-row").filter({ hasText: stockC.name });
  await inventory.getByRole("button", { name: "유통기한 관리", exact: true }).click();
  const manage = admin.getByRole("dialog", { name: "유통기한 관리", exact: true });
  assert.match(await manage.innerText(), new RegExp(stockC.name));
  assert.match(await manage.innerText(), /기한 미등록 3\s*팩/);
  await manage.getByRole("button", { name: "기존 재고에 기한 등록", exact: true }).click();
  const create = admin.getByRole("dialog", { name: "유통기한 등록", exact: true });
  await create.getByLabel("기한을 등록할 수량", { exact: true }).fill("1");
  await create.getByLabel("유통기한", { exact: true }).fill(offsetDate(expiry.today, -2));
  await create.getByRole("button", { name: "유통기한 저장", exact: true }).click();
  await create.waitFor({ state: "hidden" });
  await admin.goto(`${base}/app/${overview}`);
  const expireFilter = admin.getByRole("button", { name: "기한 지남", exact: true });
  await expireFilter.click();
  await row(admin, stockC).waitFor();
  assert.match(await row(admin, stockC).innerText(), /가용 7\s*팩 · 보유 8\s*팩/);
  assert.equal(await row(admin, stockA).count(), 0);
  await row(admin, stockC).getByRole("button", { name: "유통기한 관리", exact: true }).click();
  const expiredLot = manage.locator("[data-stock-lot]").filter({ hasText: "기한 지남" });
  await expiredLot.getByRole("button", { name: "기한 수정", exact: true }).click();
  const correction = admin.getByRole("dialog", { name: "유통기한 수정", exact: true });
  await correction.getByLabel("유통기한", { exact: true }).fill(offsetDate(expiry.today, 14));
  await correction.getByRole("button", { name: "유통기한 저장", exact: true }).click();
  await correction.waitFor({ state: "hidden" });
  await expireFilter.click();
  await row(admin, stockC).waitFor({ state: "hidden" });
  console.log("유통기한 브라우저 검증 통과: 입고 기한 입력, 기존 재고 등록·수정, 매장별 부족·임박·기한 경과, 모바일과 권한");
}

async function checkChatBrowser({ admin, staff, mobile, worker, base, chat }) {
  const storesPage = `${base}/app/#/stores`;
  const chatPage = (id, channel) => `${base}/app/#/store/${id}/chat?channel=${channel}`;
  const overview = "#/stores/chat";
  const main = page => page.locator("#view");
  const card = (page, text) => main(page).locator("[data-chat-message]").filter({ hasText: text });
  const overviewList = page => main(page).locator("[data-chat-overview-list]");
  const overviewFilter = (page, value) => main(page).locator(`[data-chat-overview-filter="${value}"]`);
  const threadHash = (storeId, channel, message) => `#/store/${storeId}/chat?channel=${channel}&message=${message.id}`;
  const messageLink = (page, hash) => overviewList(page).locator(`a[href="${hash}"]`);
  const showThread = async (page, hash, root, reply) => {
    await page.waitForURL(url => url.hash === hash);
    const thread = main(page).locator("[data-chat-thread]");
    await thread.getByText(root.text, { exact: true }).waitFor();
    await thread.getByText(reply.text, { exact: true }).waitFor();
  };
  const composer = page => main(page).getByRole("textbox", { name: "메시지", exact: true });
  const replyBox = page => main(page).getByRole("textbox", { name: "댓글", exact: true });
  const text = "브라우저 발주 수량 확인 <em>텍스트</em>";

  await admin.goto(storesPage);
  // 매장 채팅은 탭 줄에 없고 머리의 '매장 채팅' 버튼(옆 패널)이나 채팅 주소로 열어요
  await admin.goto(chatPage(STORE_A, "orders"));
  await admin.waitForURL(url => url.hash.split("?")[0] === `#/store/${STORE_A}/chat`);
  await composer(admin).fill(text);
  await composer(admin).press("End");
  await composer(admin).press("Shift+Enter");
  assert.equal(await composer(admin).inputValue(), `${text}\n`);
  assert.equal(await card(admin, text).count(), 0);
  await composer(admin).press("Enter");
  await card(admin, text).getByText(text, { exact: true }).waitFor();
  assert.equal(await card(admin, text).locator("em").count(), 0);
  assert.equal(await main(admin).getByRole("button", { name: "이전 메시지", exact: true }).count(), 0);

  await staff.goto(chatPage(STORE_A, "orders"));
  await card(staff, text).getByRole("button", { name: "댓글", exact: true }).click();
  await replyBox(staff).fill("브라우저 댓글로 발주 확인");
  await replyBox(staff).press("Enter");
  await main(staff).getByText("브라우저 댓글로 발주 확인", { exact: true }).waitFor();
  assert.equal(await main(staff).getByRole("button", { name: "이전 댓글", exact: true }).count(), 0);
  const done = card(staff, text).getByRole("checkbox", { name: "처리 완료", exact: true });
  await done.check();
  await card(staff, text).locator(".store-chat-done").waitFor();
  await admin.bringToFront();
  await card(admin, text).locator("[data-chat-check]:checked").waitFor({ timeout: 15000 });
  assert.equal(await card(admin, text).getByRole("checkbox", { name: "처리 완료", exact: true }).isChecked(), true);
  await card(admin, text).getByRole("button", { name: /댓글.*1/ }).click();
  await main(admin).getByText("브라우저 댓글로 발주 확인", { exact: true }).waitFor();

  const retryText = "전송 응답 유실 뒤 방을 옮겼다가 다시 보내기";
  const postUrl = `${base}/api/store-chat/post`;
  const lostResponse = async route => {
    const saved = await route.fetch();
    assert.equal(saved.ok(), true);
    await route.abort("failed");
  };
  await admin.route(postUrl, lostResponse, { times: 1 });
  await composer(admin).fill(retryText);
  await composer(admin).press("Enter");
  await main(admin).getByText("연결 상태를 확인한 뒤 다시 시도하세요.", { exact: true }).waitFor();
  await admin.goto(chatPage(STORE_A, "reservations"));
  await main(admin).getByRole("heading", { name: "예약 채팅방", exact: true }).waitFor();
  await admin.goto(chatPage(STORE_A, "orders"));
  await main(admin).getByRole("heading", { name: "발주 채팅방", exact: true }).waitFor();
  assert.equal(await composer(admin).evaluate(input => input.readOnly), true);
  assert.equal(await composer(admin).isDisabled(), false);
  await composer(admin).press("Enter");
  await composer(admin).waitFor();
  await admin.waitForFunction(() => !document.querySelector("#store-chat-message").readOnly);
  await card(admin, retryText).waitFor();
  assert.equal(await card(admin, retryText).count(), 1);

  await mobile.goto(chatPage(STORE_B, "reservations"));
  await composer(mobile).waitFor();
  assert.equal(await card(mobile, text).count(), 0);
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await main(mobile).getByRole("button", { name: "이전 메시지", exact: true }).click();
  await card(mobile, chat.oldReservation.text).waitFor();

  await worker.goto(`${base}/app/#/store-chat`);
  await main(worker).getByRole("link", { name: `${STORE_PAGE_FIXTURES[0].name} 알바 채팅방`, exact: true }).click();
  await card(worker, chat.workerMessage.text).waitFor();
  assert.equal(await main(worker).getByRole("link", { name: "예약", exact: true }).count(), 0);
  assert.equal(await card(worker, text).count(), 0);
  console.log("매장 채팅 브라우저 검증 통과: 메시지·댓글·처리 표시, 주제 격리, 배정 근무자의 알바 방, 모바일");

  await admin.goto(`${base}/app/${overview}`);
  await admin.waitForURL(url => url.hash === overview);
  await overviewList(admin).getByText(chat.cRoot.text, { exact: true }).waitFor();
  await overviewList(admin).getByText(STORE_PAGE_FIXTURES[1].name, { exact: true }).first().waitFor();
  await overviewFilter(admin, "orders").click();
  await admin.waitForURL(url => url.hash === `${overview}?channel=orders`);
  await overviewList(admin).getByText(text, { exact: true }).waitFor();
  await overviewFilter(admin, "open").check();
  const openOrders = `${overview}?channel=orders&status=open`;
  await admin.waitForURL(url => url.hash === openOrders);
  await overviewList(admin).getByText(text, { exact: true }).waitFor({ state: "hidden" });
  const orderHash = threadHash(STORE_A, "orders", chat.root);
  const orderLink = messageLink(admin, orderHash);
  await orderLink.waitFor();
  assert.match(await orderLink.innerText(), /배치 A 지점.*발주/s);
  assert.match(await orderLink.innerText(), /댓글 1개/);
  assert.equal(await overviewList(admin).getByText(chat.cRoot.text, { exact: true }).count(), 0);
  await orderLink.click();
  await showThread(admin, orderHash, chat.root, chat.reply);
  await admin.reload();
  await showThread(admin, orderHash, chat.root, chat.reply);
  await admin.goBack();
  await admin.waitForURL(url => url.hash === openOrders);
  await orderLink.click();
  await showThread(admin, orderHash, chat.root, chat.reply);
  await main(admin).locator("[data-chat-close-thread]").click();
  await admin.waitForURL(url => url.hash === `#/store/${STORE_A}/chat?channel=orders`);
  await main(admin).locator("[data-chat-thread]").waitFor({ state: "hidden" });

  await mobile.goto(`${base}/app/${overview}?channel=reservations`);
  const oldHash = threadHash(STORE_B, "reservations", chat.oldReservation);
  const oldLink = messageLink(mobile, oldHash);
  const more = main(mobile).locator("[data-chat-overview-more]");
  await more.waitFor();
  assert.equal(await oldLink.count(), 0);
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await more.tap();
  await oldLink.waitFor();
  assert.match(await oldLink.innerText(), /처리 완료/);
  await oldLink.tap();
  await showThread(mobile, oldHash, chat.oldReservation, chat.oldReply);
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("통합 채팅 브라우저 검증 통과: 목록 진입, 주제와 미처리 필터, 댓글 바로 열기·새로고침·닫기, 모바일에서 이전 메시지 열기");
}

async function checkStoreDirectoryBrowser({ admin, mobile, base, storeA, storeB }) {
  const view = page => page.locator("[data-store-directory]");
  const row = (page, store) => view(page).locator(`[data-store-id="${store.id}"]`);
  const customer = (page, store) => page.locator("#store-page-data").getByText(store.customer, { exact: true });
  async function measure(page) {
    return row(page, storeA).evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return {
        stacked: getComputedStyle(element).display === "grid",
        contentWidth: document.querySelector("#view").getBoundingClientRect().width,
        left: bounds.left,
        right: innerWidth - bounds.right,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
  }

  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.goto(`${base}/app/#/dashboard`);
  const firstWork = mobile.locator("#dash-today-title");
  await firstWork.waitFor();
  const workBounds = await firstWork.boundingBox();
  assert.ok(workBounds && workBounds.y + workBounds.height <= 844, "390px 홈 첫 화면에서 오늘의 추진을 볼 수 없어요.");
  assert.equal(await mobile.locator(".dashboard-home .dash-summary").count(), 1);
  await mobile.setViewportSize({ width: 320, height: 800 });

  await admin.goto(`${base}/app/#/stores`);
  await row(admin, storeA).waitFor();
  assert.equal(await view(admin).locator('.store-list-row [data-act="open-store-inbound"]').count(), 0);
  assert.equal(await row(admin, storeA).locator("a,button").count(), 1);   // 행에는 매장 링크 하나만 둬요
  const search = view(admin).getByRole("searchbox", { name: "매장 검색", exact: true });
  await search.fill(storeB.name);
  await row(admin, storeB).waitFor();
  await row(admin, storeA).waitFor({ state: "hidden" });
  await search.fill("");
  await row(admin, storeA).waitFor();

  assert.equal(await view(admin).getByRole("link", { name: "매장 모아보기", exact: true }).count(), 0);
  assert.equal(await admin.locator("#workspace-nav").getByRole("link", { name: "매장 모아보기", exact: true }).count(), 0);
  assert.equal(await admin.locator("#workspace-nav").getByRole("link", { name: "마이스토어", exact: true }).count(), 0);
  // 매장 화면 위 탭은 매장 상세와 같은 묶음이에요
  const hub = view(admin).getByRole("navigation", { name: "매장 메뉴", exact: true });
  assert.deepEqual((await hub.getByRole("button").allInnerTexts()).map(text => text.replace(/\s*\d+\s*$/, "").trim()), ["매장 목록", "예약·고객", "물품", "사람·돈"]);
  assert.equal(await hub.locator('[data-stores-tab="list"][aria-current="page"]').count(), 1);
  await row(admin, storeA).waitFor();

  const title = row(admin, storeA).getByRole("link", { name: storeA.name, exact: true });
  await title.press("Enter");
  await admin.waitForURL(url => url.hash === `#/store/${storeA.id}`);
  const header = admin.locator("[data-store-header]");
  await header.getByRole("heading", { name: storeA.name, exact: true, level: 1 }).waitFor();
  // 마이스토어를 시작한 매장은 상세의 첫 화면이 그 매장 범위의 마이스토어예요
  await admin.locator('#view [data-store-page="my"][aria-current="page"]').waitFor();
  await admin.locator('#view .store-subnav [data-store-page="my"][data-store-sub="board"]').waitFor();
  assert.equal(await admin.locator("#store-my .sp-tabs").count(), 0);
  await (await showStoreTab(admin, "overview")).click();
  await admin.waitForURL(url => url.hash === `#/store/${storeA.id}/overview`);
  const details = admin.locator("#view > .store-detail-section[data-store-section]");
  await details.first().waitFor();
  assert.ok(await details.count() >= 4);
  const reply = admin.locator("#scmt-in + button");
  assert.equal(await reply.evaluate(button => getComputedStyle(button).whiteSpace), "nowrap");
  const metrics = admin.locator('[data-store-section="finance"] .store-detail-metrics');
  assert.equal(await metrics.locator("dd").count(), 4);
  assert.deepEqual((await header.locator(".store-page-nav > button").allInnerTexts()).map(text => text.split("\n")[0]), ["운영", "예약·고객", "물품", "사람·돈", "매장"]);
  for (const tab of ["my", "reservations", "orders", "inventory", "work"]) await header.locator(`.store-page-nav [data-store-group-keys~="${tab}"]`).waitFor();
  assert.equal(await header.locator('.store-page-nav [data-store-group-keys~="chat"]').count(), 0);
  await header.locator('[data-g="store-chat-panel"]').waitFor();
  await admin.goBack();
  await admin.waitForURL(url => url.hash === `#/store/${storeA.id}`);
  await admin.goBack();
  await title.and(admin.locator(":focus")).waitFor();

  const sizes = {};
  for (const width of [820, 821, 1024, 1280]) {
    await admin.setViewportSize({ width, height: 800 });
    sizes[width] = await measure(admin);
    assert.ok(sizes[width].overflow <= 0, `매장 목록이 ${width}px 화면을 넘었어요.`);
    if (width === 821) {
      await admin.locator("#sidebar").getByRole("button", { name: "전체 메뉴", exact: true }).press("Enter");
      const menu = admin.locator("#m-box");
      await menu.getByRole("button", { name: "설정", exact: true }).press("Enter");
      await menu.getByRole("button", { name: "닫기", exact: true }).click();
    }
  }
  assert.ok(sizes[821].contentWidth >= sizes[820].contentWidth - 80, JSON.stringify(sizes));
  assert.equal(sizes[821].stacked, sizes[820].stacked);
  assert.equal(sizes[1280].stacked, false);
  assert.equal(await view(admin).getByRole("columnheader").count(), 4);
  const statusPositions = await view(admin).locator(".store-list-row .store-list-status").evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().x));
  assert.ok(statusPositions.length >= 2 && Math.max(...statusPositions) - Math.min(...statusPositions) < 1);

  await mobile.goto(`${base}/app/#/stores`);
  const narrow = await measure(mobile);
  assert.equal(narrow.stacked, true);
  assert.ok(narrow.left >= 15 && narrow.right >= 15 && narrow.overflow <= 0, JSON.stringify(narrow));

  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const dayHash = store => `#/store/${store.id}/reservations?month=${month}&day=${today}`;
  await admin.goto(`${base}/app/${dayHash(storeA)}`);
  await admin.waitForURL(url => url.hash === dayHash(storeA));
  await customer(admin, storeA).waitFor();
  const switcher = header.locator('[data-act="switch-store-page"]');
  await switcher.selectOption(storeB.id);
  await admin.waitForURL(url => url.hash === dayHash(storeB));
  await customer(admin, storeB).waitFor();
  assert.equal(await customer(admin, storeA).count(), 0);
  await admin.reload();
  await customer(admin, storeB).waitFor();
  await admin.goBack();
  await admin.waitForURL(url => url.hash === dayHash(storeA));
  await customer(admin, storeA).waitFor();
  const tabletSizes = [820, 821].map(width => `${sizes[width].contentWidth}px`).join(" → ");
  console.log(`홈·매장 브라우저 검증 통과: 390px 홈 오늘의 추진, 넓은 화면 표 정렬, 320px 목록 여백 ${narrow.left}px·${narrow.right}px, 820→821px 본문 ${tabletSizes}, 섹션·키보드·예약 이동`);
}

async function checkWorkspaceShellBrowser({ admin, staff, mobile, base, storeA, storeB, chat, peopleChat, actors }) {
  const rail = page => page.locator("#nav-side");
  const nav = page => page.locator("#workspace-nav");
  const main = page => page.locator("#view");
  const header = page => main(page).locator("[data-store-header]");
  const panel = page => page.locator("#global-chat-panel");
  const globalTrigger = page => page.locator("#top-chat");
  const storeTrigger = page => header(page).locator('[data-g="store-chat-panel"]');
  const room = page => panel(page).locator("[data-global-store-chat-room]");
  const storeChoice = page => panel(page).locator("[data-global-chat-store]");
  const peopleRoom = (page, id) => panel(page).locator(`[data-chat-room="${id}"]`);
  const peopleHistory = page => panel(page).locator("[data-chat-history]");
  const close = page => panel(page).locator("[data-global-chat-close]");
  const storeLink = (page, store) => nav(page).getByRole("link", { name: store.name, exact: true });
  const projectLink = (page, project) => nav(page).getByRole("link", { name: project.name, exact: true });
  const topic = (page, name) => panel(page).locator(`[data-global-chat-topic="${name}"]`);
  const ordersA = `#/store/${storeA.id}/orders`;
  const reservationsA = `#/store/${storeA.id}/reservations`;
  const desktopLayout = page => page.evaluate(() => {
    const bounds = selector => document.querySelector(selector).getBoundingClientRect();
    const left = bounds("#nav-side");
    const sub = bounds("#workspace-nav");
    const work = bounds("#view");
    const overlay = document.querySelector("#global-chat-panel");
    const right = overlay.getBoundingClientRect();
    return {
      // 넓은 화면에서는 세부 메뉴가 사이드바 안(현재 메뉴 아래)에 들어가요
      railBeforeNav: sub.left >= left.left - 1 && sub.right <= left.right + 1,
      navBeforeMain: sub.right <= work.left + 1,
      mainWidth: work.width,
      chatFits: right.width > 0 && right.right <= innerWidth + 1,
      fixed: getComputedStyle(overlay).position === "fixed",
      bodyFits: document.documentElement.scrollWidth <= innerWidth + 1,
    };
  });
  const atHash = (page, hash) => page.waitForURL(url => url.hash === hash);

  await admin.goto(`${base}/app/#/stores`);
  const typography = await admin.locator("body").evaluate(async body => {
    const faces = await document.fonts.load('650 15px "Wanted Sans Variable"', "마이웍스 MyWorks 123");
    return {
      family: getComputedStyle(body).fontFamily,
      loaded: faces.some(face => face.status === "loaded"),
    };
  });
  assert.match(typography.family, /^"?Wanted Sans Variable"?,/);
  assert.equal(typography.loaded, true, "The local Korean and Latin font should load under staging CSP");
  const storeRail = rail(admin).getByRole("button", { name: "매장", exact: true });
  await storeRail.waitFor();
  assert.equal(await storeRail.getAttribute("aria-current"), "page");
  const railIcons = await rail(admin).locator("[data-nav]").evaluateAll(buttons => buttons.map(button => {
    const icon = button.querySelector('svg[aria-hidden="true"][stroke="currentColor"]');
    return icon?.innerHTML;
  }));
  assert.ok(railIcons.every(Boolean), "Each primary menu should use a decorative SVG");
  assert.equal(new Set(railIcons).size, railIcons.length, "Visible menu items should have distinct icons");
  const desktopMore = admin.getByRole("button", { name: "전체 메뉴", exact: true });
  await desktopMore.locator("svg").waitFor();
  await desktopMore.press("Enter");
  await admin.locator(".menu-grid").getByRole("button", { name: "매장", exact: true }).locator("svg").waitFor();
  await admin.locator("#modal-root .m-dim").click({ position: { x: 8, y: 8 } });
  await admin.locator(".menu-grid").waitFor({ state: "hidden" });
  await openStoreTabFromList(admin, storeA.id, "orders");
  await atHash(admin, ordersA);
  await storeTrigger(admin).waitFor();
  await panel(admin).waitFor({ state: "hidden" });
  const closedWidth = (await desktopLayout(admin)).mainWidth;
  await globalTrigger(admin).press("Enter");
  await panel(admin).waitFor();
  assert.deepEqual(await desktopLayout(admin), {
    railBeforeNav: true, navBeforeMain: true, mainWidth: closedWidth, chatFits: true, fixed: true, bodyFits: true,
  });
  assert.equal(await globalTrigger(admin).getAttribute("aria-expanded"), "true");
  assert.equal(await storeLink(admin, storeA).getAttribute("aria-current"), "page");
  // 사이드바 매장 링크는 탭 이동 직후 곧바로 따라 바뀌어요 — 바뀔 때까지 기다려요
  await nav(admin).locator(`a[href="#/store/${storeB.id}/orders"]`).filter({ hasText: storeB.name }).waitFor();
  await nav(admin).getByRole("link", { name: "전체 매장", exact: true }).waitFor();
  await rail(admin).getByRole("button", { name: "매장", exact: true }).waitFor();

  await panel(admin).locator('[data-global-chat-mode="people"]').click();
  await peopleRoom(admin, peopleChat.direct.id).click();
  await peopleHistory(admin).getByText(peopleChat.directText, { exact: true }).waitFor();
  await atHash(admin, ordersA);
  const directComposer = panel(admin).locator("#global-workspace-chat-message");
  const directText = "예약 화면으로 이동한 뒤 이어서 보낸 개인 대화";
  await directComposer.fill(directText);
  await (await showStoreTab(admin, "reservations")).click();
  await atHash(admin, reservationsA);
  await main(admin).getByText(storeA.customer, { exact: true }).waitFor();
  assert.equal(await directComposer.inputValue(), directText);
  await directComposer.press("Escape");
  await panel(admin).waitFor({ state: "hidden" });
  await globalTrigger(admin).and(admin.locator(":focus")).waitFor();
  await globalTrigger(admin).press("Enter");
  await directComposer.waitFor();
  assert.equal(await directComposer.inputValue(), directText);
  await directComposer.press("Enter");
  await peopleHistory(admin).getByText(directText, { exact: true }).waitFor();
  const directMessages = await expect(`chat/messages?${new URLSearchParams({ roomId: peopleChat.direct.id })}`, null, actors.admin);
  assert.ok(directMessages.messages.some(message => message.text === directText));
  await panel(admin).locator(".workspace-chat-back").click();
  await peopleRoom(admin, peopleChat.group.id).click();
  await peopleHistory(admin).getByText(peopleChat.groupText, { exact: true }).waitFor();
  await rail(admin).getByRole("button", { name: "프로젝트", exact: true }).click();
  await atHash(admin, "#/projects");
  await main(admin).getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
  await peopleHistory(admin).getByText(peopleChat.groupText, { exact: true }).waitFor();
  await rail(admin).getByRole("button", { name: "매장", exact: true }).click();
  await openStoreTabFromList(admin, storeA.id, "orders");
  await atHash(admin, ordersA);
  await peopleHistory(admin).getByText(peopleChat.groupText, { exact: true }).waitFor();

  await close(admin).click();
  await storeTrigger(admin).click();
  await room(admin).getByText(chat.root.text, { exact: true }).waitFor();
  assert.equal(await storeChoice(admin).inputValue(), storeA.id);
  const original = room(admin).locator(`[data-chat-message="${chat.root.id}"]`);
  await original.locator("[data-chat-replies]").click();
  await room(admin).locator("[data-chat-thread]").getByText(chat.reply.text, { exact: true }).waitFor();
  await atHash(admin, ordersA);
  await room(admin).locator("[data-chat-close-thread]").click();
  const text = "업무 화면을 유지한 채 오른쪽에서 보낸 발주 메시지";
  const composer = room(admin).getByRole("textbox", { name: "메시지", exact: true });
  await composer.fill(text);
  await composer.press("Enter");
  await room(admin).getByText(text, { exact: true }).waitFor();
  assert.ok((await chatQuery(actors.admin, "list", chat.orders)).messages.some(message => message.text === text));
  await atHash(admin, ordersA);

  await topic(admin, "staff").click();
  await room(admin).getByText(chat.workerMessage.text, { exact: true }).waitFor();
  await atHash(admin, ordersA);
  await (await showStoreTab(admin, "reservations")).click();
  await main(admin).getByText(storeA.customer, { exact: true }).waitFor();
  await room(admin).getByText(chat.workerMessage.text, { exact: true }).waitFor();
  assert.equal(await topic(admin, "staff").getAttribute("aria-pressed"), "true");
  const bookingId = await main(admin).locator("[data-booking-id]").filter({ hasText: storeA.customer }).getAttribute("data-booking-id");
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dayRoute = store => `#/store/${store.id}/reservations?month=${day.slice(0, 7)}&day=${day}`;
  await admin.evaluate(hash => { location.hash = hash; }, `${dayRoute(storeA)}&reservationId=${encodeURIComponent(bookingId)}`);
  await main(admin).locator("[data-store-record-focus]").waitFor();
  assert.equal(await storeLink(admin, storeB).getAttribute("href"), dayRoute(storeB));
  await storeLink(admin, storeB).click();
  await atHash(admin, dayRoute(storeB));
  await main(admin).getByText(storeB.customer, { exact: true }).waitFor();
  await room(admin).getByText(chat.workerMessage.text, { exact: true }).waitFor();
  assert.equal(await storeChoice(admin).inputValue(), storeA.id);
  assert.equal(await topic(admin, "staff").getAttribute("aria-pressed"), "true");
  await storeChoice(admin).selectOption(storeB.id);
  await topic(admin, "reservations").click();
  await room(admin).getByText(/^B점 예약 샘플/).first().waitFor();
  assert.equal(await topic(admin, "reservations").getAttribute("aria-pressed"), "true");
  assert.equal(await room(admin).getByText(chat.workerMessage.text, { exact: true }).count(), 0);
  assert.equal(await room(admin).getByText(text, { exact: true }).count(), 0);
  assert.equal(await storeLink(admin, storeB).getAttribute("aria-current"), "page");
  await atHash(admin, dayRoute(storeB));
  await close(admin).click();
  await panel(admin).waitFor({ state: "hidden" });
  await globalTrigger(admin).and(admin.locator(":focus")).waitFor();
  assert.equal(await globalTrigger(admin).getAttribute("aria-expanded"), "false");

  await rail(admin).getByRole("button", { name: "프로젝트", exact: true }).click();
  await projectLink(admin, PROJECT_SHARED).waitFor();
  await projectLink(admin, PROJECT_PRIVATE).waitFor();
  await panel(admin).waitFor({ state: "hidden" });
  await projectLink(admin, PROJECT_SHARED).click();
  await atHash(admin, `#/project/${PROJECT_SHARED.id}`);
  await main(admin).getByRole("heading", { name: PROJECT_SHARED.name, exact: true, level: 1 }).waitFor();
  await projectLink(admin, PROJECT_SHARED).and(nav(admin).locator('[aria-current="page"]')).waitFor();
  const work = main(admin).locator('.project-page-nav [data-project-tab="work"]');
  const activeWork = work.and(main(admin).locator('[aria-current="page"]'));
  await work.click();
  await atHash(admin, `#/project/${PROJECT_SHARED.id}?tab=work`);
  await main(admin).getByRole("heading", { name: PROJECT_SHARED.name, exact: true }).waitFor();
  await activeWork.waitFor();
  await projectLink(admin, PROJECT_PRIVATE).click();
  await atHash(admin, `#/project/${PROJECT_PRIVATE.id}?tab=work`);
  await main(admin).getByRole("heading", { name: PROJECT_PRIVATE.name, exact: true }).waitFor();
  await activeWork.waitFor();
  await admin.locator("#topbar").getByRole("button", { name: "빠른 입력과 찾기", exact: true }).waitFor();
  await staff.goto(`${base}/app/#/projects`);
  await projectLink(staff, PROJECT_SHARED).waitFor();
  assert.equal(await projectLink(staff, PROJECT_PRIVATE).count(), 0);

  await staff.setViewportSize({ width: 900, height: 800 });
  const compact = staff.locator('#topbar [data-g="workspace-nav"]');
  await compact.waitFor({ state: "visible" });
  // 화면 폭을 바꾼 직후에는 메뉴 자리 옮기기가 다음 프레임에 끝나므로 두 프레임 기다린 뒤 연다.
  await staff.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const sharedInNav = nav(staff).getByRole("link", { name: PROJECT_SHARED.name, exact: true });
  for (let i = 0; i < 3 && !(await sharedInNav.isVisible()); i++) {
    await compact.press("Enter");
    await sharedInNav.waitFor({ timeout: 3000 }).catch(() => {});
  }
  await sharedInNav.waitFor();
  await staff.keyboard.press("Escape");
  await nav(staff).waitFor({ state: "hidden" });
  await compact.and(staff.locator(":focus")).waitFor();
  await staff.setViewportSize({ width: 1280, height: 800 });

  await mobile.goto(`${base}/app/${ordersA}`);
  await header(mobile).locator('.store-subnav [data-store-page="orders"][aria-current="page"]').waitFor();
  await panel(mobile).waitFor({ state: "hidden" });
  await mobile.locator("#tabbar button").first().waitFor({ state: "hidden" });   // 매장 상세에는 하단 탭이 없어요
  await mobile.goto(`${base}/app/#/stores`);
  await mobile.locator("#tabbar button:visible").first().waitFor();
  assert.deepEqual((await mobile.locator("#tabbar button:visible").allInnerTexts()).map(text => text.replace(/[\d\s+]/g, "")), ["홈", "플랜", "매장", "채팅", "메뉴"]);
  const mobileMore = mobile.locator("#tabbar").getByRole("button", { name: "메뉴", exact: true });
  await mobileMore.locator("svg").tap();
  await mobile.locator(".menu-grid").getByRole("button", { name: "매장", exact: true }).locator("svg").waitFor();
  await mobileMore.locator("svg").tap();   // 메뉴는 한 페이지 — 다시 눌러도 메뉴에 머물러요
  await mobile.waitForTimeout(200);
  assert.equal(await mobile.evaluate(() => location.hash), "#/menu");
  await mobile.goBack();   // 뒤로 가기로 보던 화면으로
  await mobile.locator(".menu-grid").waitFor({ state: "hidden" });
  await mobile.evaluate(id => { location.hash = `#/store/${id}/orders`; }, storeB.id);   // 휴대폰은 매장 전환 목록 없이 목록·뒤로 가기로 이동
  await atHash(mobile, `#/store/${storeB.id}/orders`);
  await nav(mobile).waitFor({ state: "hidden" });
  await storeTrigger(mobile).tap();
  await room(mobile).getByRole("textbox", { name: "메시지", exact: true }).waitFor();
  await atHash(mobile, `#/store/${storeB.id}/orders`);
  assert.equal(await storeChoice(mobile).inputValue(), storeB.id);
  assert.ok(await panel(mobile).evaluate(element => element.getBoundingClientRect().right <= innerWidth));
  await close(mobile).tap();
  await panel(mobile).waitFor({ state: "hidden" });
  await storeTrigger(mobile).and(mobile.locator(":focus")).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("작업 화면 브라우저 검증 통과: 두 메뉴와 본문, 독립형 개인·단체·매장 채팅, 초안 보존, 모바일과 권한");
}

async function checkFilesBrowser({ admin, staff, base, storeB, actors }) {
  const projectFile = "시험 프로젝트 지침.png", storeFile = "시험 매장 운영표.png";
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+W6fkAAAAASUVORK5CYII=", "base64");
  const main = page => page.locator("#view");
  const fileName = (page, name) => main(page).getByText(name, { exact: true });
  const atHash = (page, hash) => page.waitForURL(url => url.hash === hash);
  const scopedFiles = (scope, targetId) => `#/files?${new URLSearchParams({ scope, targetId })}`;

  async function upload(trigger, name, scope, targetId) {
    await trigger.click();
    const form = admin.locator("#m-box [data-files-upload]");
    await form.locator('input[type="file"]').setInputFiles({ name, mimeType: "image/png", buffer: bytes });
    const response = admin.waitForResponse(result => {
      const url = new URL(result.url());
      return url.pathname === "/api/files/upload" && url.searchParams.get("scope") === scope && url.searchParams.get("targetId") === targetId;
    });
    await form.locator('[type="submit"]').click();
    const uploaded = await response;
    assert.equal(uploaded.ok(), true, await uploaded.text());
    const { file } = await uploaded.json();
    assert.deepEqual([file.name, file.scope, file.targetId, file.size], [name, scope, targetId, bytes.length]);
    await form.waitFor({ state: "hidden" });
    return file;
  }

  await admin.goto(`${base}/app/#/project/${PROJECT_PRIVATE.id}`);
  await main(admin).getByRole("heading", { name: PROJECT_PRIVATE.name, exact: true }).waitFor();
  const project = await upload(main(admin).locator("[data-files-open-upload]"), projectFile, "project", PROJECT_PRIVATE.id);
  await admin.goto(`${base}/app/#/store/${storeB.id}/overview`);
  const profile = main(admin).locator(".store-profile");
  await profile.locator("summary").click();
  const store = await upload(profile.locator("[data-files-open-upload]"), storeFile, "store", storeB.id);

  const filesNav = admin.locator('#nav-side [data-nav="files"]');
  await filesNav.click();
  await atHash(admin, "#/files");
  await fileName(admin, projectFile).waitFor();
  await fileName(admin, storeFile).waitFor();
  assert.equal(await fileName(admin, projectFile).count(), 1);
  assert.equal(await fileName(admin, storeFile).count(), 1);
  const linked = page => main(page).locator("[data-file-link]");
  const linkedProject = linked(admin).filter({ hasText: PROJECT_DOCUMENT.title });
  await linkedProject.waitFor();
  assert.equal(await linkedProject.count(), 1);
  assert.equal(await linkedProject.getByRole("link", { name: PROJECT_PRIVATE.name }).getAttribute("href"), `#/project/${PROJECT_PRIVATE.id}`);
  assert.equal(await linkedProject.getByRole("link", { name: /자료 열기/ }).getAttribute("href"), PROJECT_DOCUMENT.url);
  await linked(admin).filter({ hasText: STORE_DOCUMENT.title }).waitFor();
  const search = main(admin).locator("[data-files-search]");
  await search.fill("운영표");
  await search.press("Enter");
  await fileName(admin, projectFile).waitFor({ state: "hidden" });
  await fileName(admin, storeFile).waitFor();
  await search.fill("");
  await search.press("Enter");
  await fileName(admin, projectFile).waitFor();

  await main(admin).locator("[data-files-scope]").selectOption("store");
  await atHash(admin, "#/files?scope=store");
  await main(admin).locator("[data-files-target]").selectOption(storeB.id);
  await atHash(admin, scopedFiles("store", storeB.id));
  await fileName(admin, storeFile).waitFor();
  assert.equal(await fileName(admin, projectFile).count(), 0);
  assert.equal(await linkedProject.count(), 0);
  const storeRow = main(admin).locator(`[data-file-row="f:${store.id}"]`);
  const downloading = admin.waitForEvent("download");
  await storeRow.locator("[data-file-download]").click();
  const download = await downloading;
  assert.equal(download.suggestedFilename(), storeFile);
  assert.deepEqual(await readFile(await download.path()), bytes);
  await storeRow.locator(".file-col-source a").click();   // 출처 칸의 매장 이름 링크로 원래 화면에 가요
  await atHash(admin, `#/store/${storeB.id}`);
  const files = await expect("files/list", null, actors.admin);
  assert.deepEqual(new Set(files.files.map(file => file.id)), new Set([project.id, store.id]));
  await staff.goto(`${base}/app/#/files`);
  await fileName(staff, storeFile).waitFor();
  assert.equal(await fileName(staff, projectFile).count(), 0);
  await linked(staff).filter({ hasText: STORE_DOCUMENT.title }).waitFor();
  assert.equal(await linked(staff).filter({ hasText: PROJECT_DOCUMENT.title }).count(), 0);
  console.log("파일 브라우저 검증 통과: 프로젝트·매장 첨부, 실제 다운로드, 기존 자료 링크, 검색과 직원 열람 범위");
}

async function checkExtensionsBrowser({ admin, staff, mobile, base, actors }) {
  const url = `${base}/app/#/ext`;
  const view = page => page.locator("#view");
  const extension = (page, name) => view(page).locator(`[data-extension="${name}"]`);
  const commerce = page => extension(page, "commerce");
  const toggle = page => commerce(page).locator('[data-act="mod-toggle"]');
  const details = (page, name) => extension(page, name).locator("[data-extension-details]");
  const state = (page, name, label) => extension(page, name).locator("[data-extension-state]").and(view(page).getByText(label, { exact: true }));
  const openDetails = async (page, name) => {
    await details(page, name).locator("summary").press("Enter");
    await details(page, name).and(view(page).locator("[open]")).waitFor();
  };
  const moduleNav = admin.locator('#nav-side [data-nav="commerce"]');
  const enabledModules = async () => (await expect("state", null, actors.admin)).tier.modules;
  const original = await enabledModules();
  assert.ok(original.includes("space") && !original.includes("commerce"));
  try {
    await admin.goto(url);
    await state(admin, "commerce", "꺼짐").waitFor();
    await state(admin, "space", "사용 중").waitFor();
    await state(admin, "building", "준비 중").waitFor();
    assert.equal(await extension(admin, "building").locator('[data-act="mod-toggle"]').count(), 0);
    assert.equal(await toggle(admin).isChecked(), false);
    await openDetails(admin, "space");
    await openDetails(admin, "commerce");

    await toggle(admin).press("Space");
    await state(admin, "commerce", "사용 중").waitFor();
    await moduleNav.waitFor();
    await toggle(admin).and(admin.locator(":focus")).waitFor();
    assert.equal(await toggle(admin).isChecked(), true);
    for (const name of ["space", "commerce"]) assert.equal(await details(admin, name).evaluate(element => element.open), true);
    assert.deepEqual(new Set(await enabledModules()), new Set([...original, "commerce"]));
    await commerce(admin).locator('[data-nav="commerce"]').waitFor();

    await staff.goto(url);
    await staff.reload();
    await state(staff, "commerce", "사용 중").waitFor();
    assert.equal(await view(staff).locator('[data-act="mod-toggle"]').count(), 0);
    await commerce(staff).locator('[data-nav="commerce"]').waitFor();
    await expect("ws/modules", { modules: [] }, actors.staff, 403);
    await commerce(staff).locator('[data-nav="commerce"]').click();
    await staff.waitForURL(target => target.hash === "#/commerce");

    const chat = admin.locator("#global-chat-panel");
    await admin.locator("#top-chat").click();
    await chat.waitFor();
    const [toggleBounds, chatBounds] = await Promise.all([toggle(admin).boundingBox(), chat.boundingBox()]);
    assert.ok(toggleBounds.x + toggleBounds.width <= chatBounds.x);
    await toggle(admin).click();
    await state(admin, "commerce", "꺼짐").waitFor();
    await moduleNav.waitFor({ state: "hidden" });
    await toggle(admin).and(admin.locator(":focus")).waitFor();
    assert.equal(await toggle(admin).isChecked(), false);
    for (const name of ["space", "commerce"]) assert.equal(await details(admin, name).evaluate(element => element.open), true);
    assert.equal(await commerce(admin).locator('[data-nav="commerce"]').count(), 0);
    assert.deepEqual(await enabledModules(), original);
    await chat.locator("[data-global-chat-close]").click();
    await chat.waitFor({ state: "hidden" });

    await mobile.goto(url);
    await commerce(mobile).waitFor();
    const rows = view(mobile).locator("[data-extension]");
    const layout = await rows.evaluateAll(items => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      bounds: items.map(item => {
        const { left, right, top, bottom } = item.getBoundingClientRect();
        return { left, right, top, bottom };
      }),
    }));
    assert.ok(layout.bounds.length >= 7 && layout.overflow <= 0, JSON.stringify(layout));
    assert.ok(layout.bounds.every(({ left, right }, index, items) =>
      left >= 0 && right <= 320 && Math.abs(left - items[0].left) <= 1 && (!index || items[index].top >= items[index - 1].bottom - 1)),
    JSON.stringify(layout));
    await details(mobile, "commerce").locator("summary").tap();
    assert.equal(await details(mobile, "commerce").evaluate(element => element.open), true);
    const guide = view(mobile).locator("[data-extension-guide]");
    await guide.locator("summary").tap();
    assert.equal(await guide.evaluate(element => element.open), true);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await expect("ws/modules", { modules: original }, actors.admin);
  }
  console.log("확장판 브라우저 검증 통과: 관리자가 켜고 끄기, 왼쪽 메뉴 동기화, 직원 읽기, 초점과 접기 상태, 320px 목록");
}

async function checkTodayAttentionBrowser({ admin, mobile, worker, base, actors, supplies, expiry, memberIds }) {
  const [storeA] = STORE_PAGE_FIXTURES;
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const ownerState = await expect("state", null, actors.admin);
  const storeC = ownerState.entities.store.find(store => store.id === STORE_C);
  await expect("push", { ops: [{
    kind: "store", id: STORE_C, data: { ...storeC, managerId: memberIds.staff },
  }] }, actors.admin);
  const saveBooking = async (customer, options = {}) => (await expect("sp/res/save", {
    branch_id: STORE_A, res_date: today, amount: 100000, status: "확정", customer, ...options,
  }, actors.admin)).reservation;
  const record = (booking, deposit, balance) => saveReservationPayment(actors.admin, {
    storeId: STORE_A, id: booking.id, deposit, balance, revision: null,
  });
  const missing = await saveBooking("오늘 확인 · 수납 미기록 예약");
  const zero = await saveBooking("오늘 확인 · 0원 기록 예약");
  const oneKnown = await saveBooking("오늘 확인 · 한 항목 미기록 예약");
  const noAmount = await saveBooking("오늘 확인 · 총액 없는 예약", { amount: 0 });
  const paid = await saveBooking("오늘 확인에서 제외 · 수납 완료");
  const cancelled = await saveBooking("오늘 확인에서 제외 · 취소", { status: "취소" });
  const noShow = await saveBooking("오늘 확인에서 제외 · 노쇼", { status: "노쇼" });
  const tomorrow = await saveBooking("오늘 확인에서 제외 · 다음 날", { res_date: offsetDate(today, 1) });
  await record(zero, 0, 0);
  await record(oneKnown, 30000, null);
  await record(noAmount, 0, 0);
  await record(paid, 40000, 60000);

  const stock = supplies[STORE_A];
  const { order } = await expect("sp/order/request", {
    storeId: STORE_A, supplyId: stock.id, qty: 6, requestId: crypto.randomUUID(),
  }, actors.admin);
  const orderRef = { storeId: STORE_A, id: order.id };
  await expect("sp/order/confirm", orderRef, actors.admin);
  await expect("sp/order/receive", { ...orderRef, qty: 2, requestId: crypto.randomUUID() }, actors.admin);

  const summary = "#/stores";
  const panel = page => page.locator("#store-attention");
  const row = (page, type, name) => panel(page)
    .locator(`[data-store-attention-item][data-store-attention-type="${type}"]`)
    .filter({ has: page.getByText(name, { exact: true }) });
  const source = record => record.locator("a[data-store-original]");
  const atHash = (page, hash) => page.waitForURL(url => url.hash === hash);
  async function follow(record, path, params, originalId) {
    const link = source(record);
    const hash = await link.getAttribute("href");
    assert.equal(hash.split("?")[0], path);
    const search = new URLSearchParams(hash.split("?")[1]);
    for (const [key, value] of Object.entries(params)) assert.equal(search.get(key), value);
    const origin = new URL(admin.url()).hash;
    await link.press("Enter");
    await atHash(admin, hash);
    const original = admin.locator("#store-page-data [data-store-record-focus]");
    await original.waitFor();
    assert.equal(await original.getAttribute(originalId.attr), originalId.id);
    const back = admin.getByRole("link", { name: "← 오늘 확인할 일", exact: true });
    assert.equal(await back.getAttribute("href"), origin);
    await admin.goBack();
    await atHash(admin, origin);
    await link.and(admin.locator(":focus")).waitFor();
  }

  await admin.reload();
  await admin.waitForFunction(({ storeId, managerId }) => DB && storeById(storeId)?.managerId === managerId,
    { storeId: STORE_C, managerId: memberIds.staff });
  const todayRequest = admin.waitForRequest(req => new URL(req.url()).pathname === "/api/sp/res/overview");
  await openStoreSummary(admin, base);
  const requestParams = new URL((await todayRequest).url()).searchParams;
  assert.deepEqual([requestParams.get("month"), requestParams.get("day")], [month, today]);
  for (const [customer, state] of [
    [missing.customer, "수납 미기록"],
    [oneKnown.customer, "수납 일부 미기록"],
    [noAmount.customer, "예약 금액 미기록"],
  ]) await row(admin, "booking", customer).getByText(state, { exact: true }).waitFor();
  const zeroRow = row(admin, "booking", zero.customer);
  await zeroRow.waitFor();
  const zeroText = await zeroRow.innerText();
  assert.match(zeroText, /남은 금액/);
  assert.match(zeroText, /100,000\s*원/);
  const partiallyPaid = row(admin, "booking", storeA.customer);
  await partiallyPaid.waitFor();
  const partialText = await partiallyPaid.innerText();
  assert.match(partialText, /남은 금액/);
  assert.match(partialText, /90,000\s*원/);
  for (const skipped of [paid, cancelled, noShow, tomorrow]) {
    assert.equal(await row(admin, "booking", skipped.customer).count(), 0);
  }

  const inbound = row(admin, "inbound", stock.name);
  await inbound.waitFor();
  assert.match(await inbound.innerText(), /부분 입고/);
  assert.match(await inbound.innerText(), /(?:^|[^\d])4\s*개/);
  await follow(inbound, `#/store/${STORE_A}/orders`, { orderId: order.id }, { attr: "data-order-id", id: order.id });
  const lowStock = row(admin, "stock", expiry.stock.name);
  await lowStock.waitFor();
  assert.equal(await lowStock.count(), 1);
  assert.match(await lowStock.innerText(), /부족/);
  assert.match(await lowStock.innerText(), /임박/);
  await follow(lowStock, `#/store/${STORE_C}/inventory`, { supplyId: expiry.stock.id }, { attr: "data-supply-id", id: expiry.stock.id });

  const mine = panel(admin).locator('[data-store-attention-filter="mine"]');
  await mine.click();
  assert.equal(new URL(admin.url()).hash, summary);
  await lowStock.waitFor({ state: "hidden" });
  await row(admin, "booking", zero.customer).waitFor();
  await follow(zeroRow, `#/store/${STORE_A}/reservations`, { month, day: today, reservationId: zero.id }, { attr: "data-booking-id", id: zero.id });
  assert.equal(await mine.getAttribute("aria-pressed"), "true");
  assert.equal(await lowStock.count(), 0);

  await mobile.goto(`${base}/app/${summary}`);
  await row(mobile, "booking", zero.customer).waitFor();
  await row(mobile, "stock", expiry.stock.name).waitFor();
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const stockAlerts = url => url.pathname === "/api/sp/stock/alerts";
  const unavailable = route => route.fulfill({
    status: 503, json: { ok: false, error: "unavailable" },
  });
  await mobile.route(stockAlerts, unavailable);
  await mobile.reload();
  const retry = panel(mobile).locator("[data-store-attention-retry]");
  await retry.waitFor();
  await panel(mobile).getByText(/재고·유통기한 정보를 불러오지 못했어요/).waitFor();
  await row(mobile, "booking", zero.customer).waitFor();
  assert.equal(await row(mobile, "stock", expiry.stock.name).count(), 0);
  await mobile.unroute(stockAlerts, unavailable);
  await retry.tap();
  await row(mobile, "stock", expiry.stock.name).waitFor();
  await retry.waitFor({ state: "hidden" });
  await worker.goto(`${base}/app/#/stores/summary`);
  await worker.waitForFunction(() => location.hash.startsWith("#/space"));
  assert.equal(await panel(worker).count(), 0);
  console.log("오늘 확인할 일 브라우저 검증 통과: 오늘 범위, 수납 상태, 부분 입고, 재고 부족·기한, 원본과 뒤로 가기, 담당 범위, 320px, 일부 실패 재시도와 현장 권한");
}

async function checkBrowser({ actors, supplies, memberIds }, labor, vendor, expiry, chat) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  // 한글 파일 이름 다운로드를 확인하려면 브라우저가 UTF-8 로캘로 떠야 합니다(로캘이 없는 컨테이너에서는 이름이 "download"로 바뀜)
  const utf8 = { env: { ...process.env, LANG: process.env.LANG || "C.UTF-8", LC_ALL: process.env.LC_ALL || "C.UTF-8" } };
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, ...utf8 } : utf8);
  let server;
  const errors = [];
  try {
    server = await openServer();
    const base = `http://127.0.0.1:${server.address().port}`;
    await checkStagingHeaders(base);
    async function login(role, hash, mobile = false) {
      const context = await browser.newContext({
        serviceWorkers: "block",
        viewport: { width: mobile ? 320 : 1280, height: 800 },
        hasTouch: mobile,
        isMobile: mobile,
        timezoneId: "Asia/Seoul",
      });
      await context.route(url => url.origin !== base, route => route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${base}/app/#${hash}`);
      await page.locator("#screen-login .stage-label").waitFor();
      await page.locator("#li-id").fill(`layout-${role}`);
      await page.locator("#li-pw").fill(PW);
      await page.locator("#li-go").click();
      await page.locator("#app:not(.hidden)").waitFor();
      await page.locator("#stage-app:not(.hidden)").waitFor();
      if (role === "owner" || role === "staff") await page.waitForFunction(() => LAYOUT.enabled());
      return page;
    }
    const editor = page => page.locator(".layout-editor");
    const row = (page, key) => editor(page).locator(`[data-layout-item="${key}"]`);
    const section = (page, key) => page.locator(`#view [data-store-section="${key}"]`);
    const sectionOrder = page => page.locator("#view [data-store-section]:not(.hidden)").evaluateAll(cards => cards.map(card => card.dataset.storeSection));
    async function openAccountSettings(page, menu = true) {
      if (await page.locator("#topbar .app-account > summary").isVisible()) {
        await page.locator("#topbar .app-account > summary").click();
        await page.locator("#topbar [data-g='settings']").click();
      } else {   // 휴대폰: 하단 ‘전체’ → 내 정보 줄
        await page.locator("#tabbar #tb-more").click();
        await page.locator(".menu-me").click();
      }
      if (menu) await page.locator("#m-box [data-set-go='menu']").click();
    }
    const menuSettings = page => page.locator("#m-box #set-menu");
    const menuChoice = (page, key) => menuSettings(page).locator(`input[type="checkbox"][data-menu-item="${key}"]`);
    // 메뉴 표시는 설정에서 한 단계 들어간 화면 — 저장·취소하면 설정 목록으로 돌아오고, 거기서 닫아요
    const leaveSettings = async (page, button) => { await page.locator(button).click(); await page.locator('#m-box [data-set-page="main"] [data-g="modal-close"]').click(); };
    const saveSettings = page => leaveSettings(page, "#m-box [data-act='set-save']");
    const cancelSettings = page => leaveSettings(page, "#m-box .m-foot [data-set-go='main']");
    const storeTab = (page, tab) => page.locator(`#view [data-store-page="${tab}"]`);
    const storeRecord = (page, text) => page.locator("#view").getByText(text, { exact: true });
    const atStorePage = (page, store, tab) => page.waitForURL(url => url.hash.split("?")[0] === `#/store/${store.id}/${tab}`);
    async function saveLayout(page) {
      await editor(page).locator("[data-layout-save]").click();
      await editor(page).waitFor({ state: "hidden" });
    }

    const admin = await login("owner", `/store/${STORE_A}/overview`);
    // 매장 탭이 있으면 매장 정보에는 기본 정보·매출·비용·메모·의견만 둡니다(매장 업무는 운영 > 업무)
    const defaultOrder = ["info", "finance", "notes", "comments"];
    const projectsNav = admin.locator("#nav-side [data-nav='projects']");
    await projectsNav.waitFor();
    await section(admin, "notes").waitFor();
    assert.equal(await section(admin, "tasks").count(), 0);
    assert.equal(await section(admin, "checks").count(), 0);
    await admin.locator("#st-notes").fill("메뉴 설정 중 메모 작성");
    const sidebarKeys = await admin.locator("#nav-side [data-nav]").evaluateAll(items => items.map(item => item.dataset.nav).sort());
    await openAccountSettings(admin);
    await menuSettings(admin).waitFor();
    assert.deepEqual(await menuSettings(admin).locator("[data-menu-item]").evaluateAll(items => items.map(item => item.dataset.menuItem).sort()), sidebarKeys);
    await menuChoice(admin, "projects").uncheck();
    await cancelSettings(admin);
    await menuSettings(admin).waitFor({ state: "hidden" });
    await projectsNav.waitFor();
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, []);

    await openAccountSettings(admin);
    await menuChoice(admin, "projects").waitFor();
    assert.equal(await menuChoice(admin, "projects").isChecked(), true);
    await menuChoice(admin, "projects").uncheck();
    await saveSettings(admin);
    await menuSettings(admin).waitFor({ state: "hidden" });
    await projectsNav.waitFor({ state: "hidden" });
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, ["projects"]);
    assert.deepEqual((await readPrefs(actors.admin, STORE_A)).prefs, { order: [], hidden: [] });
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    assert.equal(await admin.locator("#st-notes").inputValue(), "메뉴 설정 중 메모 작성");
    await admin.goto(`${base}/app/#/projects`);
    await admin.locator("#view").getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await admin.reload();
    await admin.locator("#view").getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await admin.waitForFunction(() => LAYOUT.enabled());
    await projectsNav.waitFor({ state: "hidden" });
    assert.equal(await admin.locator("#workspace-nav a[data-workspace-project]").count(), 0);
    console.log("배치 브라우저 검증: 설정의 메뉴 목록, 취소와 저장, 매장 화면 유지, 기존 주소와 재접속");

    await admin.goto(`${base}/app/#/store/${STORE_A}/overview`);
    await section(admin, "notes").waitFor();
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    await admin.locator("#st-notes").fill("저장 전 메모 입력");
    await admin.locator(".store-profile summary").click();
    await admin.locator("[data-act='layout-store']").click();
    const moveUp = row(admin, "notes").locator("[data-layout-move='-1']");
    await moveUp.focus();
    await admin.keyboard.press("Enter");
    assert.equal(await moveUp.evaluate(button => button === document.activeElement), true);
    await row(admin, "comments").locator("[data-layout-drag]").dragTo(row(admin, "notes"));
    await row(admin, "finance").locator("input").click();
    await saveLayout(admin);
    await section(admin, "finance").waitFor({ state: "hidden" });
    assert.deepEqual(await sectionOrder(admin), ["info", "comments", "notes"]);
    assert.equal(await admin.locator("#st-notes").inputValue(), "저장 전 메모 입력");
    const savedStoreLayout = (await readPrefs(actors.admin, STORE_A)).prefs;
    assert.deepEqual(savedStoreLayout.hidden, ["finance"]);

    const [storeA, storeB] = STORE_PAGE_FIXTURES;
    await (await showStoreTab(admin, "work")).click();
    await atStorePage(admin, storeA, "work");
    await admin.locator("#view").getByRole("heading", { name: /매장 업무/ }).waitFor();
    await storeRecord(admin, storeA.task).waitFor();
    assert.equal(await storeRecord(admin, storeB.task).count(), 0);
    await (await showStoreTab(admin, "overview")).click();
    await atStorePage(admin, storeA, "overview");
    await section(admin, "finance").waitFor({ state: "hidden" });
    assert.deepEqual((await readPrefs(actors.admin, STORE_A)).prefs, savedStoreLayout);

    await admin.goto(`${base}/app/#/store/${STORE_B}/overview`);
    await admin.getByRole("heading", { name: "배치 B 지점", exact: true }).waitFor();
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    const staff = await login("staff", `/store/${STORE_A}/overview`);
    await section(staff, "finance").waitFor();
    assert.deepEqual(await sectionOrder(staff), defaultOrder);
    assert.equal(await staff.locator("#nav-side [data-nav='projects']").count(), 1);
    await openAccountSettings(staff);
    await menuChoice(staff, "projects").waitFor();
    assert.equal(await menuChoice(staff, "projects").isChecked(), true);
    await cancelSettings(staff);
    console.log("배치 브라우저 검증: 키보드와 드래그로 매장 섹션 이동, 숨김, 다른 지점·계정에 영향 없음");

    const mobile = await login("owner", `/store/${STORE_A}/overview`, true);
    const mobileMenu = mobile.locator("#tb-more");
    const mobileProjects = mobile.locator(".menu-grid [data-nav='projects']");
    const mobileSettings = mobile.locator(".menu-me[data-g='settings']");
    const resetMenu = menuSettings(mobile).locator("[data-act='set-menu-reset']");
    await section(mobile, "finance").waitFor({ state: "hidden" });
    await mobile.goto(`${base}/app/#/stores`);   // 매장 상세에는 하단 탭이 없어요
    await mobileMenu.tap();
    await mobileSettings.waitFor();
    assert.equal(await mobileProjects.count(), 0);
    await mobileSettings.tap();
    await mobile.locator("#m-box [data-set-go='menu']").tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), false);
    await resetMenu.tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), true);
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, ["projects"]);
    await cancelSettings(mobile);
    await mobileMenu.tap();
    await mobileSettings.waitFor();
    assert.equal(await mobileProjects.count(), 0);
    await mobileSettings.tap();
    await mobile.locator("#m-box [data-set-go='menu']").tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), false);
    await resetMenu.tap();
    await saveSettings(mobile);
    await menuSettings(mobile).waitFor({ state: "hidden" });
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, []);
    assert.deepEqual((await readPrefs(actors.admin, STORE_A)).prefs, savedStoreLayout);
    await section(mobile, "finance").waitFor({ state: "hidden" });
    await mobileMenu.tap();
    await mobileProjects.tap();
    await mobile.locator("#view").getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await mobile.goto(`${base}/app/#/store/${STORE_A}/overview`);
    await mobile.locator(".store-profile summary").tap();
    await mobile.locator("[data-act='layout-store']").tap();
    await editor(mobile).locator("[data-layout-reset]").tap();
    await editor(mobile).locator("[data-layout-save]").tap();
    await section(mobile, "finance").waitFor();
    assert.deepEqual(await sectionOrder(mobile), defaultOrder);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    await checkStoreDirectoryBrowser({ admin, mobile, base, storeA, storeB });
    const direct = (await expect("chat/create", { kind: "direct", memberId: memberIds.staff }, actors.admin)).room;
    const group = (await expect("chat/create", { kind: "group", name: "가상 점주 단체방", memberIds: [memberIds.staff, memberIds.worker], requestId: crypto.randomUUID() }, actors.admin)).room;
    const directText = "개인 채팅에서만 볼 수 있는 가상 메시지", groupText = "단체방에서만 볼 수 있는 가상 메시지";
    await expect("chat/post", { roomId: direct.id, text: directText, requestId: crypto.randomUUID() }, actors.admin);
    await expect("chat/post", { roomId: group.id, text: groupText, requestId: crypto.randomUUID() }, actors.admin);
    await checkWorkspaceShellBrowser({ admin, staff, mobile, base, storeA, storeB, chat, peopleChat: { direct, group, directText, groupText }, actors });
    await checkFilesBrowser({ admin, staff, base, storeB, actors });
    await checkExtensionsBrowser({ admin, staff, mobile, base, actors });
    for (const [tab, ownRecord, otherRecord] of [
      ["work", storeA.task, storeB.task],
      ["inventory", storeA.supply, storeB.supply],
    ]) {
      await admin.locator("#sidebar [data-nav='stores']").click();
      await admin.locator(`[data-store-id="${storeA.id}"] .store-card-link`).click();
      await (await showStoreTab(admin, tab)).click();
      await atStorePage(admin, storeA, tab);
      await storeRecord(admin, ownRecord).waitFor();
      assert.equal(await storeRecord(admin, otherRecord).count(), 0);
    }
    await (await showStoreTab(admin, "reservations")).click();
    await storeRecord(admin, storeA.customer).waitFor();
    const bookingDialog = admin.locator("#m-box");
    await admin.locator("[data-store-reservation]").filter({ hasText: storeA.customer }).click();
    await bookingDialog.getByText(storeA.customer, { exact: true }).waitFor();
    await bookingDialog.getByRole("button", { name: "닫기", exact: true }).click();
    await admin.locator("[data-store-res-add]").click();
    const bookingStore = bookingDialog.locator("#ra-b");
    await bookingStore.waitFor();
    assert.equal(await bookingStore.inputValue(), storeA.id);
    assert.deepEqual(await bookingStore.locator("option").evaluateAll(options => options.map(option => option.value)), [storeA.id]);
    await bookingDialog.getByRole("button", { name: "취소", exact: true }).click();
    await admin.locator("#view [data-act='switch-store-page']").selectOption(storeB.id);
    await atStorePage(admin, storeB, "reservations");
    await storeRecord(admin, storeB.customer).waitFor();
    assert.equal(await storeRecord(admin, storeA.customer).count(), 0);
    await admin.reload();
    await storeRecord(admin, storeB.customer).waitFor();
    await admin.goto(`${base}/app/#/store/${storeB.id}/unknown-tab`);
    // 없는 탭은 매장 첫 화면으로 돌려보내요
    await admin.waitForURL(url => url.hash.split("?")[0] === `#/store/${storeB.id}`);
    await admin.getByRole("heading", { name: storeB.name, exact: true }).waitFor();
    await admin.goto(`${base}/app/#/store/s_missing/inventory`);
    await admin.waitForURL(url => url.hash === "#/stores");
    await admin.locator("#view").getByRole("link", { name: storeA.name, exact: true }).click();
    // 매장 이름 링크는 매장 첫 화면(#/store/<id>)으로 가요
    await admin.waitForURL(url => [`#/store/${storeA.id}`, `#/store/${storeA.id}/overview`].includes(url.hash.split("?")[0]));
    await admin.getByRole("heading", { name: storeA.name, exact: true }).waitFor();

    await mobile.goto(`${base}/app/#/stores`);
    await mobile.locator(`[data-store-id="${storeB.id}"] .store-card-link`).tap();
    await (await showStoreTab(mobile, "inventory")).tap();
    await atStorePage(mobile, storeB, "inventory");
    await storeRecord(mobile, storeB.supply).waitFor();
    assert.equal(await storeRecord(mobile, storeA.supply).count(), 0);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.locator("#store-page-data #su-add").tap();
    const supplyDialog = mobile.locator("#m-box");
    const supplyStore = supplyDialog.getByRole("combobox", { name: "지점" });
    await supplyStore.waitFor();
    assert.equal(await supplyStore.inputValue(), storeB.id);
    assert.deepEqual(await supplyStore.locator("option").evaluateAll(options => options.map(option => option.value)), [storeB.id]);
    await supplyDialog.getByRole("button", { name: "취소", exact: true }).tap();
    await (await showStoreTab(mobile, "work")).tap();
    await atStorePage(mobile, storeB, "work");
    await storeRecord(mobile, storeB.task).waitFor();
    // 다른 묶음의 탭으로 옮겨도 뒤로 가기 한 번에 이전 탭으로 돌아가요
    await mobile.goBack();
    await atStorePage(mobile, storeB, "inventory");
    await storeRecord(mobile, storeB.supply).waitFor();

    const worker = await login("worker", `/store/${STORE_A}/reservations`, true);
    await worker.waitForFunction(() => location.hash.startsWith("#/space"));
    assert.equal(await worker.locator("[data-act='layout-store']").count(), 0);
    assert.equal(await storeTab(worker, "reservations").count(), 0);
    assert.equal(await storeRecord(worker, storeA.customer).count(), 0);
    assert.equal(await worker.locator("#workspace-nav a[data-workspace-store]").count(), 0);
    const workerPanel = worker.locator("#global-chat-panel");
    await workerPanel.waitFor({ state: "hidden" });
    await worker.locator("#top-chat").tap();
    await workerPanel.locator('[data-global-chat-mode="people"]').tap();
    const workerGroup = workerPanel.locator(`[data-chat-room="${group.id}"]`);
    await workerGroup.waitFor();
    assert.equal(await workerPanel.locator(`[data-chat-room="${direct.id}"]`).count(), 0);
    await workerGroup.tap();
    await workerPanel.locator("[data-chat-history]").getByText(groupText, { exact: true }).waitFor();
    await workerPanel.locator('[data-global-chat-mode="stores"]').tap();
    const workerStores = workerPanel.locator("[data-global-chat-store]");
    await workerStores.waitFor();
    await workerStores.locator(`option[value="${STORE_A}"]`).waitFor({ state: "attached" });
    assert.deepEqual((await workerStores.locator("option").evaluateAll(options => options.map(option => option.value))).filter(Boolean), [STORE_A]);
    assert.equal(await workerPanel.locator('[data-global-chat-topic="orders"]').count(), 0);
    await workerPanel.locator("[data-global-chat-close]").tap();
    await openAccountSettings(worker, false);   // 근무자에게는 메뉴 표시와 워크스페이스 항목이 없어요
    await worker.locator("#m-box [data-set-go='password']").waitFor();
    assert.equal(await worker.locator("#m-box :is([data-set-go='menu'], [data-set-go='brands'], [data-set-go='wipe'])").count(), 0);
    await worker.locator('#m-box .sg-x').tap();
    await worker.goto(`${base}/app/#/store/${STORE_A}/orders`);
    await worker.waitForFunction(() => location.hash.startsWith("#/space"));
    assert.equal(await storeTab(worker, "orders").count(), 0);
    await worker.goto(`${base}/app/#/stores/summary`);
    await worker.waitForFunction(() => location.hash.startsWith("#/space"));
    assert.equal(await worker.getByRole("heading", { name: "매장 모아보기", exact: true }).count(), 0);
    await checkOrderBrowser({ admin, staff, mobile, base, actors, supplies });
    await checkReservationBrowser({ admin, mobile, worker, base });
    await checkLaborBrowser({ admin, staff, mobile, worker, base, labor, actors });
    await checkVendorBrowser({ admin, staff, mobile, worker, base, vendor });
    await checkExpiryBrowser({ admin, staff, mobile, worker, base, expiry, supplies });
    await checkChatBrowser({ admin, staff, mobile, worker, base, chat });
    await checkTodayAttentionBrowser({ admin, mobile, worker, base, actors, supplies, expiry, memberIds });
    // 고객이 휴대폰(320px)으로 여는 견적서: 항목 이름은 줄 전체를 쓰고, 버튼 글자는 꺾이지 않아요
    const { job: linkJob } = await expect("os/job/save", { title: "링크 화면 시험", client_name: "가상 고객" }, actors.admin);
    const { quote: linkQuote } = await expect("os/quote/save", { job_id: linkJob.id, items: [{ title: "매장 메뉴판·리플렛·스티커 인쇄물 디자인", qty: 12, unit: 450000 }], vat: true, status: "sent" }, actors.admin);
    const { token: linkToken } = await expect("link/create", { kind: "quote", target: linkQuote.id, days: 30 }, actors.admin);
    await mobile.setViewportSize({ width: 320, height: 700 });
    await mobile.goto("about:blank");
    await mobile.goto(`${base}/app/#/link/${linkToken}`);
    await mobile.locator(".lk-items tbody td").first().waitFor();
    const quotePage = await mobile.evaluate(() => ({
      name: document.querySelector(".lk-items tbody td").offsetWidth / document.querySelector(".lk-items").offsetWidth,
      buttons: Math.max(...[...document.querySelectorAll(".lk-act .btn")].map(button => button.offsetHeight)),
      page: document.documentElement.scrollWidth,
    }));
    assert.ok(quotePage.name > 0.9 && quotePage.buttons < 50 && quotePage.page <= 320, JSON.stringify(quotePage));
    assert.deepEqual(errors, []);
    console.log("배치 브라우저 검증: 모바일 전체 메뉴와 설정, 초기화 후 취소·저장, 현장 근무자 화면");
    console.log("매장 페이지 브라우저 검증: 목록 바로가기, 지점 전환과 등록 양식 범위, 직접 주소와 새로고침, 모바일 뒤로 가기, 현장 권한");
  } finally {
    await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
}

try {
  await cp(new URL("functions/_middleware.js", ROOT), middleware);
  ({ onRequest } = await import(pathToFileURL(middleware).href));
  if (browserTest || servePreview) {
    DB.raw.exec(await readFile(new URL(".github/staging/initialize.sql", ROOT), "utf8"));
    env.MW_ENV = "staging";
  }
  const fixture = await seed();
  await checkApi(fixture);
  if (!servePreview || browserTest) await checkOrderApi(fixture);
  const reservation = !servePreview || browserTest ? await checkReservationApi(fixture) : null;
  if (reservation) await checkReservationImport(fixture.actors.admin);
  const labor = await checkLaborApi(fixture);
  const vendor = !servePreview || browserTest ? await checkVendorApi(fixture) : null;
  const expiry = !servePreview || browserTest ? await checkExpiryApi(fixture) : null;
  const chat = !servePreview || browserTest ? await checkStoreChatApi(fixture) : null;
  if (browserTest) await checkBrowser(fixture, labor, vendor, expiry, chat);
  if (!servePreview || browserTest) await checkCashflowApi(fixture);
  if (chat) await checkStoreChatEnhancementApi(fixture, chat);
  if (reservation && !servePreview) await checkReservationBackup(fixture.actors.admin, reservation, expiry, chat);
  if (servePreview) {
    await resetPrefs(fixture.actors.admin);
    await serveLocalPreview();
  }
} finally {
  DB.raw.close();
  await rm(dir, { recursive: true, force: true });
}
