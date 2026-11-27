// 바뀐 공개 페이지 주소를 IndexNow로 보낸다 — .github/workflows/indexnow.yml 이 부른다.
// 열쇠 파일(/<열쇠>.txt)은 src/site/gen.js 가 만든다. 보낼 주소는 sitemap.xml 에 있는 것만 고른다.
import fs from "node:fs";
import { execSync } from "node:child_process";

const SITE = "https://myworks.ai.kr";
const HOST = "myworks.ai.kr";
const KEY = (fs.readFileSync("src/site/gen.js", "utf8").match(/INDEXNOW_KEY = "([0-9a-zA-Z-]{8,128})"/) || [])[1];
if (!KEY) { console.log("열쇠를 찾지 못했습니다"); process.exit(1); }

const sitemap = fs.readFileSync("sitemap.xml", "utf8");
const inMap = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
const urlOf = (f) => f === "index.html" ? SITE + "/" : f.endsWith("/index.html") ? `${SITE}/${f.slice(0, -"index.html".length)}` : `${SITE}/${f.replace(/\.html$/, "")}`;

let urls;
const before = process.env.BEFORE || "";
if (process.env.ALL === "true" || !before || /^0+$/.test(before)) urls = [...inMap];
else {
  let files = [];
  try { files = execSync(`git diff --name-only ${before} HEAD`, { encoding: "utf8" }).split("\n").filter(Boolean); }
  catch (e) { console.log("바뀐 파일을 읽지 못해 전체를 보냅니다"); urls = [...inMap]; }
  if (!urls) {
    urls = files.filter((f) => f.endsWith(".html")).map(urlOf).filter((u) => inMap.has(u));
    // 사이트맵·llms.txt 만 바뀌었어도 첫 화면은 알린다
    if (!urls.length && files.some((f) => f === "sitemap.xml" || f === "llms.txt")) urls = [SITE + "/"];
  }
}
urls = [...new Set(urls)].slice(0, 10000);
if (!urls.length) { console.log("보낼 주소가 없습니다"); process.exit(0); }
console.log(`보낼 주소 ${urls.length}개`);
if (process.env.DRY) { console.log(urls.join("\n")); process.exit(0); }   // 시험용 — 보내지 않고 목록만

// Cloudflare Pages 배포가 끝나 열쇠 파일과 새 사이트맵이 보일 때까지 기다린다(최대 10분)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const head = (await import("node:child_process")).execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
for (let i = 0; i < 40; i++) {
  try {
    const k = await fetch(`${SITE}/${KEY}.txt`, { cache: "no-store" });
    const m = await fetch(`${SITE}/sitemap.xml`, { cache: "no-store" });
    const live = m.ok ? await m.text() : "";
    if (k.ok && (await k.text()).trim() === KEY && urls.every((u) => live.includes(`<loc>${u}</loc>`))) break;
  } catch (e) {}
  if (i === 39) console.log("배포 확인 시간이 지나 그대로 보냅니다");
  await sleep(15000);
}

const body = JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls });
for (const ep of ["https://api.indexnow.org/indexnow", "https://searchadvisor.naver.com/indexnow"]) {
  try {
    const r = await fetch(ep, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body });
    console.log(`${ep} → ${r.status} (${head})`);
  } catch (e) { console.log(`${ep} → 보내지 못함: ${e.message}`); }
}
