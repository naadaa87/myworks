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
const browserTest = process.argv.includes("--browser");
const servePreview = process.argv.includes("--serve");
const DB = makeD1();
const env = { DB };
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

async function seed() {
  const owner = await expect("owner-setup", { loginId: "layout-owner", pw: PW, name: "관리자", workspace: "지점 배치 시험" });
  const ownerState = await expect("state", null, owner.token);
  const ids = {};
  const actors = { admin: owner.token };
  for (const [role, name] of [["staff", "직원"], ["worker", "현장 근무자"], ["facility", "시설 담당자"], ["partner", "협력사"]]) {
    const loginId = `layout-${role}`;
    const created = await expect("member/create", { loginId, pw: PW, name, role }, owner.token);
    ids[role] = created.member.id;
    actors[role] = (await expect("login", { loginId, pw: PW })).token;
  }
  const now = new Date().toISOString();
  await expect("push", { ops: [
    { kind: "store", id: STORE_A, data: { id: STORE_A, name: "배치 A 지점", brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [ids.partner], status: "운영중", monthlyTarget: 1000000, checkCycleDays: 7, createdAt: now, updatedAt: now, checks: [], notes: "A 지점 메모" } },
    { kind: "store", id: STORE_B, data: { id: STORE_B, name: "배치 B 지점", brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [], status: "운영중", checkCycleDays: 7, createdAt: now, updatedAt: now, checks: [], notes: "B 지점 메모" } },
    { kind: "store", id: STORE_C, data: { id: STORE_C, name: "배치 C 지점", brand: "테스트", region: "건대", managerId: ownerState.me, memberIds: [ids.facility], status: "준비중", checkCycleDays: 14, createdAt: now, updatedAt: now, checks: [], notes: "C 지점 메모" } },
    { kind: "task", id: "t_layout_a", data: { id: "t_layout_a", storeId: STORE_A, title: "A 지점 업무 보존", status: "대기", assigneeId: ids.staff, createdAt: now, updatedAt: now } },
  ] }, owner.token);
  await expect("admin/settings", { op: "save", settings: { signup: "open" } }, owner.token);
  await expect("signup", { mode: "new", workspace: "별도 워크스페이스", name: "별도 관리자", loginId: "layout-outside", pw: PW, contact: "outside@example.invalid", agree: true });
  actors.outside = (await expect("login", { loginId: "layout-outside", pw: PW })).token;
  return { actors, workspace: ownerState.ws.id, otherWorkspace: (await expect("state", null, actors.outside)).ws.id };
}

async function checkApi({ actors, workspace, otherWorkspace }) {
  const { admin, staff, worker, facility, partner, outside } = actors;
  const menuDefaults = { hidden: [] };
  const storeDefaults = { order: [], hidden: [] };

  await readPrefs(undefined, undefined, 401);
  assert.equal((await readPrefs(admin)).enabled, false);
  assert.deepEqual((await readPrefs(admin, STORE_A)).prefs, storeDefaults);
  await savePrefs(admin, { hidden: ["projects"] }, undefined, 403);

  env.MW_LAYOUT_WORKSPACES = workspace;
  assert.equal((await readPrefs(admin)).enabled, true);
  assert.deepEqual((await readPrefs(admin)).prefs, menuDefaults);
  assert.deepEqual((await readPrefs(staff, STORE_A)).prefs, storeDefaults);
  for (const token of [worker, facility, partner, outside]) {
    assert.equal((await readPrefs(token)).enabled, false);
    await savePrefs(token, { hidden: ["projects"] }, undefined, 403);
    await savePrefs(token, { hidden: ["tasks"] }, STORE_A, 403);
  }

  await savePrefs(admin, { hidden: ["projects", "projects", "unknown-nav"] });
  assert.deepEqual((await readPrefs(admin)).prefs.hidden, ["projects"]);
  assert.deepEqual((await readPrefs(staff)).prefs, menuDefaults);
  await savePrefs(staff, { hidden: ["plan"] });
  assert.deepEqual((await readPrefs(staff)).prefs.hidden, ["plan"]);
  assert.deepEqual((await readPrefs(admin)).prefs.hidden, ["projects"]);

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
}

async function openServer() {
  const assets = new Map([
    ["/app", ["app/index.html", "text/html; charset=utf-8"]],
    ["/app/", ["app/index.html", "text/html; charset=utf-8"]],
    ["/app/sw.js", ["app/sw.js", "application/javascript"]],
    ["/app/badge-96.png", ["app/badge-96.png", "image/png"]],
    ["/app/manifest.webmanifest", ["app/manifest.webmanifest", "application/manifest+json"]],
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

async function checkBrowser({ actors }) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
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
    const sidebarSettings = page => page.locator("#sidebar [data-g='settings']");
    const menuSettings = page => page.locator("#m-box #set-menu");
    const menuChoice = (page, key) => menuSettings(page).locator(`input[type="checkbox"][data-menu-item="${key}"]`);
    const saveSettings = page => page.locator("#m-box [data-act='set-save']");
    const cancelSettings = page => page.locator("#m-box .m-foot [data-g='modal-close']");
    async function saveLayout(page) {
      await editor(page).locator("[data-layout-save]").click();
      await editor(page).waitFor({ state: "hidden" });
    }

    const admin = await login("owner", `/store/${STORE_A}`);
    const defaultOrder = ["operations", "checks", "finance", "tasks", "notes", "comments"];
    const projectsNav = admin.locator("#nav-side [data-nav='projects']");
    await projectsNav.waitFor();
    await section(admin, "tasks").waitFor();
    await admin.locator("#sta-title").fill("메뉴 설정 중 업무 작성");
    const sidebarKeys = await admin.locator("#nav-side [data-nav]").evaluateAll(items => items.map(item => item.dataset.nav).sort());
    await sidebarSettings(admin).click();
    await menuSettings(admin).waitFor();
    assert.deepEqual(await menuSettings(admin).locator("[data-menu-item]").evaluateAll(items => items.map(item => item.dataset.menuItem).sort()), sidebarKeys);
    await menuChoice(admin, "projects").uncheck();
    await cancelSettings(admin).click();
    await menuSettings(admin).waitFor({ state: "hidden" });
    await projectsNav.waitFor();
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, []);

    await sidebarSettings(admin).click();
    await menuChoice(admin, "projects").waitFor();
    assert.equal(await menuChoice(admin, "projects").isChecked(), true);
    await menuChoice(admin, "projects").uncheck();
    await saveSettings(admin).click();
    await menuSettings(admin).waitFor({ state: "hidden" });
    await projectsNav.waitFor({ state: "hidden" });
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, ["projects"]);
    assert.deepEqual((await readPrefs(actors.admin, STORE_A)).prefs, { order: [], hidden: [] });
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    assert.equal(await admin.locator("#sta-title").inputValue(), "메뉴 설정 중 업무 작성");
    await admin.goto(`${base}/app/#/projects`);
    await admin.getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await admin.reload();
    await admin.getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await admin.waitForFunction(() => LAYOUT.enabled());
    await projectsNav.waitFor({ state: "hidden" });
    console.log("배치 브라우저 검증: 설정의 메뉴 목록, 취소와 저장, 매장 화면 유지, 기존 주소와 재접속");

    await admin.goto(`${base}/app/#/store/${STORE_A}`);
    await section(admin, "tasks").waitFor();
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    await admin.locator("#sta-title").fill("저장 전 업무 입력");
    await admin.locator("#st-notes").fill("저장 전 메모 입력");
    await admin.locator("[data-act='layout-store']").click();
    const moveUp = row(admin, "tasks").locator("[data-layout-move='-1']");
    await moveUp.focus();
    await admin.keyboard.press("Enter");
    assert.equal(await moveUp.evaluate(button => button === document.activeElement), true);
    await row(admin, "comments").locator("[data-layout-drag]").dragTo(row(admin, "notes"));
    await row(admin, "checks").locator("input").click();
    await saveLayout(admin);
    await section(admin, "checks").waitFor({ state: "hidden" });
    assert.deepEqual(await sectionOrder(admin), ["operations", "tasks", "finance", "comments", "notes"]);
    await section(admin, "tasks").getByText("A 지점 업무 보존", { exact: true }).waitFor();
    assert.equal(await admin.locator("#sta-title").inputValue(), "저장 전 업무 입력");
    assert.equal(await admin.locator("#st-notes").inputValue(), "저장 전 메모 입력");
    const savedStoreLayout = (await readPrefs(actors.admin, STORE_A)).prefs;
    assert.deepEqual(savedStoreLayout.hidden, ["checks"]);

    await admin.goto(`${base}/app/#/store/${STORE_B}`);
    await admin.getByRole("heading", { name: "배치 B 지점", exact: true }).waitFor();
    assert.deepEqual(await sectionOrder(admin), defaultOrder);
    const staff = await login("staff", `/store/${STORE_A}`);
    await section(staff, "checks").waitFor();
    assert.deepEqual(await sectionOrder(staff), defaultOrder);
    assert.equal(await staff.locator("#nav-side [data-nav='projects']").count(), 1);
    await sidebarSettings(staff).click();
    await menuChoice(staff, "projects").waitFor();
    assert.equal(await menuChoice(staff, "projects").isChecked(), true);
    await cancelSettings(staff).click();
    console.log("배치 브라우저 검증: 키보드와 드래그로 매장 섹션 이동, 숨김, 다른 지점·계정에 영향 없음");

    const mobile = await login("owner", `/store/${STORE_A}`, true);
    const mobileMenu = mobile.locator("#tb-more");
    const mobileProjects = mobile.locator(".menu-grid [data-nav='projects']");
    const mobileSettings = mobile.locator(".menu-foot [data-g='settings']");
    const resetMenu = menuSettings(mobile).locator("[data-act='set-menu-reset']");
    await section(mobile, "checks").waitFor({ state: "hidden" });
    await mobileMenu.tap();
    await mobileSettings.waitFor();
    assert.equal(await mobileProjects.count(), 0);
    await mobileSettings.tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), false);
    await resetMenu.tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), true);
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, ["projects"]);
    await cancelSettings(mobile).tap();
    await mobileMenu.tap();
    await mobileSettings.waitFor();
    assert.equal(await mobileProjects.count(), 0);
    await mobileSettings.tap();
    assert.equal(await menuChoice(mobile, "projects").isChecked(), false);
    await resetMenu.tap();
    await saveSettings(mobile).tap();
    await menuSettings(mobile).waitFor({ state: "hidden" });
    assert.deepEqual((await readPrefs(actors.admin)).prefs.hidden, []);
    assert.deepEqual((await readPrefs(actors.admin, STORE_A)).prefs, savedStoreLayout);
    await section(mobile, "checks").waitFor({ state: "hidden" });
    await mobileMenu.tap();
    await mobileProjects.tap();
    await mobile.getByRole("heading", { name: "프로젝트", exact: true }).waitFor();
    await mobile.goto(`${base}/app/#/store/${STORE_A}`);
    await mobile.locator("[data-act='layout-store']").tap();
    await editor(mobile).locator("[data-layout-reset]").tap();
    await editor(mobile).locator("[data-layout-save]").tap();
    await section(mobile, "checks").waitFor();
    assert.deepEqual(await sectionOrder(mobile), defaultOrder);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const worker = await login("worker", `/store/${STORE_A}`, true);
    await worker.waitForFunction(() => location.hash.startsWith("#/space"));
    assert.equal(await worker.locator("[data-act='layout-store']").count(), 0);
    await worker.locator("#topbar [data-g='settings']").tap();
    await saveSettings(worker).waitFor();
    assert.equal(await menuSettings(worker).count(), 0);
    assert.deepEqual(errors, []);
    console.log("배치 브라우저 검증: 모바일 전체 메뉴와 설정, 초기화 후 취소·저장, 현장 근무자 화면");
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
  if (browserTest) await checkBrowser(fixture);
  if (servePreview) {
    await resetPrefs(fixture.actors.admin);
    await serveLocalPreview();
  }
} finally {
  DB.raw.close();
  await rm(dir, { recursive: true, force: true });
}
