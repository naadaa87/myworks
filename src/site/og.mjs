// 페이지마다 공유 이미지(1200×630)를 만든다 — 카카오톡·페이스북·검색 결과의 미리보기에 쓰인다.
// 1) node src/site/gen.js . README.md   (src/site/og-pages.json 이 만들어진다)
// 2) node src/site/og.mjs [Pretendard woff2 폴더]   (site/img/og/<열쇠>.png 를 만든다. Playwright 필요)
// 3) node src/site/gen.js . README.md   (만든 이미지를 og:image 로 붙인다)
// 이미 있는 이미지는 제목이 바뀌었을 때만 다시 만든다(src/site/og-memo.json 에 기억).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "..", "..");
const list = JSON.parse(fs.readFileSync(path.join(here, "og-pages.json"), "utf8"));
const outDir = path.join(root, "site", "img", "og");
fs.mkdirSync(outDir, { recursive: true });
const memoFile = path.join(here, "og-memo.json");   // 공개하지 않는 작업 파일
const memo = fs.existsSync(memoFile) ? JSON.parse(fs.readFileSync(memoFile, "utf8")) : {};
const fontDir = process.argv[2] || "";
const face = (w, f) => fontDir ? `@font-face{font-family:P;font-weight:${w};src:url("file://${path.resolve(fontDir, f)}") format("woff2")}` : "";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const html = (p) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
${face(500, "Pretendard-Medium.woff2")}${face(700, "Pretendard-Bold.woff2")}${face(800, "Pretendard-ExtraBold.woff2")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#FFFFFF;font-family:P,Pretendard,"Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;color:#1C1B19;word-break:keep-all;overflow:hidden}
.card{position:absolute;inset:0;padding:64px 80px 56px 88px;display:flex;flex-direction:column}
.edge{position:absolute;left:0;top:0;bottom:0;width:16px;background:${p.color}}
.paper{position:absolute;right:0;top:0;width:250px;height:630px;background:#F8F7F4}
.paper:after{content:"";position:absolute;right:50px;bottom:110px;width:150px;height:150px;border-radius:50%;background:${p.color};opacity:.10}
.logo{position:relative;display:flex;align-items:center;gap:14px;font-weight:800;font-size:34px;letter-spacing:-.02em}
.mark{width:34px;height:26px;background:linear-gradient(#FF4712,#FF4712) top left/34px 9px no-repeat,linear-gradient(#FF4712,#FF4712) bottom left/22px 9px no-repeat}
.kicker{position:relative;margin-top:54px;display:flex;align-items:center;gap:12px;font-weight:700;font-size:26px;color:${p.color}}
.kicker i{width:14px;height:14px;border-radius:50%;background:${p.color}}
h1{position:relative;margin-top:20px;font-weight:800;font-size:64px;line-height:1.24;letter-spacing:-.025em;max-width:830px}
.sub{position:relative;margin-top:22px;font-weight:500;font-size:26px;line-height:1.5;color:#6B6861;max-width:830px}
.foot{position:relative;margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-weight:700;font-size:24px;color:#3A3835}
.foot span{color:#6B6861;font-weight:500}
</style></head><body><div class="card"><div class="paper"></div><div class="edge"></div>
<div class="logo"><span class="mark"></span>마이웍스</div>
<div class="kicker"><i></i>${esc(p.kicker)}</div>
<h1 id="t">${esc(p.title)}</h1>
${p.sub ? `<p class="sub" id="s">${esc(p.sub)}</p>` : ""}
<div class="foot"><b>myworks.ai.kr</b><span>업무관리 플랫폼</span></div>
</div><script>
// 제목이 길면 세 줄 안에 들어올 때까지 글자를 줄이고, 그래도 넘치면 부제를 뺀다
const t=document.getElementById("t"),s=document.getElementById("s");let f=64;
const lines=()=>Math.round(t.getBoundingClientRect().height/(f*1.24));
while(lines()>3&&f>40){f-=2;t.style.fontSize=f+"px";}
if(s&&lines()>=3)s.remove();
</script></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
let made = 0;
for (const p of list) {
  const sig = JSON.stringify([p.title, p.kicker, p.color, p.sub, 4]);
  const file = path.join(outDir, p.key + ".png");
  if (memo[p.key] === sig && fs.existsSync(file)) continue;
  await page.setContent(html(p), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, type: "png" });
  memo[p.key] = sig; made++;
}
await browser.close();
fs.writeFileSync(memoFile, JSON.stringify(memo, null, 1));
console.log(`공유 이미지 ${made}장 새로 만듦 (전체 ${list.length})`);
