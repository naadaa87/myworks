# 공개 홈페이지 생성기

`gen.js`가 저장소 루트의 홈페이지 HTML(`index.html`, `store.html` … `privacy.html`, `glossary.html`, `blog/*.html`), `site/site.css`, `site/site.js`, `link/index.html`, `_redirects`, `_headers`, 검색엔진용 파일(`robots.txt`, `sitemap.xml`, `rss.xml`, `llms.txt`, `llms-full.txt`, IndexNow 열쇠 파일)을 만든다.

```
node src/site/gen.js . README.md
```

- 첫 번째 인자: 출력 디렉터리(저장소 루트 `.`)
- 두 번째 인자: 가이드 페이지의 원본인 README.md 경로(pandoc 필요)

## 어디를 고치나

| 고칠 것 | 파일 |
|---|---|
| 서비스 소개·가격 | `gen.js` 위쪽의 `SVC`, `PRICING` |
| 블로그 글, 자주 묻는 질문 | `content.js`의 `ARTICLES`, `FAQ` |
| 확장판 페이지 맨 위 정의 문장·시작하는 법·이 페이지에 나오는 말 | `content.js`의 `SVC_SEO` |
| 확장판 페이지의 자주 묻는 질문 | `content.js`의 `SVC_FAQ` |
| 용어 사전(/glossary) | `content.js`의 `GLOSSARY` |
| 첫 화면 ‘마이웍스 한눈에’(llms.txt 맨 위에도 들어감) | `content.js`의 `HOME_FACTS` |
| 함께 일하기 — 첫 화면의 ‘일은 사람 사이에서 멈춥니다’·견적에서 입금까지·역할 카드·하는 일 탭·맡겨도 되는 이유·첫날 세 가지, `/collaboration`의 첫 문장 | `content.js`의 `COLLAB` |
| `/collaboration`의 역할 표·확인 링크 표·협업툴 비교 표 | `gen.js`의 `ROLE_TABLE`, `LINK_TABLE`, `CMP` |

화면 캡처는 저장소의 `site/img/`에 넣고 `gen.js`에서 파일 이름으로 참조한다. 첫 화면과 `/collaboration`의 화면(`today-*`, `invite`, `review-request`, `link-approve`, `share-progress`, `board`, `inbox`)은 예시 데이터(가상의 ‘하루 스튜디오’)로 로컬 시험 서버에서 찍은 것이다. 앱 화면이 바뀌면 같은 장면으로 다시 찍는다.

함께 일하기 문구는 앱에 있는 기능만 쓴다. 지금 없는 것: 채팅방, @멘션, 슬랙·웹훅 연동, 파일 첨부(납품물은 링크로 붙인다).

## 블로그 글 쓰는 규칙

- 글마다 `sum`(핵심 요약 세 줄)과 `qa`(자주 묻는 질문 두세 개)를 붙인다. 글 맨 위·맨 아래에 보이고, 구조화 데이터(FAQPage)와 llms-full.txt에도 들어간다. 답변형 검색과 AI 검색이 이 부분을 그대로 인용하기 쉽다.
- 제목은 사람들이 검색하는 말로 시작한다(예: “주휴수당 계산법 — …”). 설명(`desc`)은 120자 안팎.
- 세금·노무·법률 숫자는 공식 자료나 기사로 확인하고 `refs`에 출처를 남긴다. 가상의 예시는 “가상의 예시”라고 밝힌다.
- 글을 고치면 `updated`에 고친 날을 적는다(사이트맵 lastmod와 구조화 데이터 dateModified에 들어감).

## 공유 이미지

페이지마다 1200×630 공유 이미지(카카오톡·페이스북 미리보기, 검색 결과)를 `site/img/og/<열쇠>.png`로 만든다. 새 페이지나 글을 더했거나 제목을 바꿨다면:

```
node src/site/gen.js . README.md          # og-pages.json 갱신
node src/site/og.mjs <Pretendard woff2 폴더>  # 바뀐 것만 다시 그림 (Playwright 필요)
node src/site/gen.js . README.md          # 그린 이미지를 og:image 로 붙임
```

이미지가 없는 페이지는 공통 이미지(`site/img/og.png`)를 쓴다. Pretendard는 `npm pack pretendard@1.3.9`로 받은 패키지의 `dist/web/static/woff2` 폴더를 쓴다.

## 검색엔진·AI 검색

- `robots.txt` — 공개 페이지는 모든 검색엔진과 AI 검색·답변 크롤러(GPTBot, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, Yeti 등)에 연다. 앱·확인 링크·서버 주소만 막는다.
- `llms.txt` — AI가 마이웍스를 정확히 소개하도록 사실만 모은 요약(llmstxt.org 형식). `llms-full.txt`에는 확장판 설명, 자주 묻는 질문, 용어 사전, 블로그 글 전문이 들어간다. 두 파일은 검색 결과에 나오지 않게 `_headers`로 noindex를 붙인다.
- `sitemap.xml` — 공개 페이지와 이미지. `rss.xml` — 블로그 글 전문(네이버 서치어드바이저 제출용).
- IndexNow — `gen.js`의 `INDEXNOW_KEY`와 같은 이름의 열쇠 파일을 맨 위에 둔다. main에 HTML이 바뀐 커밋이 올라오면 `.github/workflows/indexnow.yml`이 배포를 기다렸다가 바뀐 주소를 보낸다(빙·네이버 등이 나눠 받음).
