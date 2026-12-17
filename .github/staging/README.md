# 마이웍스 비공개 테스트 환경

> **2026-12 이후 사용 중지**: 테스트 서버(staging)는 더 이상 따로 관리하지 않습니다. 개발한 내용은 `main`에 바로 병합해 운영(myworks.ai.kr)에 배포합니다.
> 매장 운영·채팅 기능 스위치(`MW_LAYOUT_WORKSPACES`, `MW_COLLAB_WORKSPACES`)는 값이 비어 있거나 `*`이면 모든 워크스페이스에서 켜집니다. 워크스페이스 ID 목록을 넣으면 그곳만 켜지고, `off`면 모두 꺼집니다.

운영은 `naadaa87/myworks`의 `main`과 Cloudflare Pages `myworkspro`입니다. 아래 테스트 환경은 별도 프로젝트와 별도 D1을 사용합니다. 이 문서나 예제 설정을 소스에 추가하는 것만으로는 테스트 환경이 생성되지 않습니다.

| 항목 | 테스트 환경 |
| --- | --- |
| Cloudflare 계정 | `myworkspro`와 `myworks.ai.kr`을 관리하는 계정 |
| Pages 프로젝트 | `myworks-staging` |
| Git 브랜치 | `staging`, 별도 Pages 프로젝트에서 사용할 브랜치 |
| 접속 주소 | `https://staging.myworks.ai.kr`, Cloudflare Access 적용 |
| D1 | 새 데이터베이스 `myworks-staging`, 애플리케이션 바인딩명 `DB` |
| Pages 변수 | `MW_ENV=staging`, `MW_LAYOUT_WORKSPACES`에 테스트 워크스페이스 ID, 필요한 경우에만 독립 테스트 값 `MW_STAGING_ADMIN_KEY` |

## 현재 배포 방식

별도 Pages 프로젝트는 GitHub 저장소에 연결되어 있고 운영 브랜치 이름은 `staging`입니다. 현재 Git 자동 배포와 미리보기는 꺼져 있습니다. 기존 `myworkspro`가 모든 브랜치를 미리보기 대상으로 삼고 있으므로, 2026-12-10 첫 배포는 검증한 커밋 `2cc8a89`의 파일만 묶어 `myworks-staging`에 Wrangler로 올렸습니다. Pages의 Git 연동 프로젝트에서도 이 방법을 사용할 수 있습니다. [Pages 업로드 방법](https://developers.cloudflare.com/pages/get-started/direct-upload/#upload-methods)

인증 전에는 테스트 도메인의 앱과 API가 Cloudflare Access로 이동하며, 기본 Pages 주소와 배포별 주소는 앱 서버가 거절합니다. 테스트 도메인에는 가상 매장 세 곳과 별도 테스트 계정이 있습니다. 가입 허용 범위를 늘릴 때는 테스트 앱의 Access 정책에서 해당 계정을 추가합니다.

## 호스팅 환경 준비

1. Cloudflare에서 `myworkspro`가 보이는 계정을 선택합니다. 기존 계정의 인증으로 Pages와 D1 생성, DNS와 Access 설정 권한을 확인합니다. CLI를 쓸 때는 그 계정에 권한이 있는 사용자로 `wrangler login`을 승인하고 `wrangler pages project list`에 `myworkspro`가 보이는지 확인합니다. [Cloudflare 계정 멤버 설정](https://developers.cloudflare.com/fundamentals/manage-members/manage/) · [Pages 생성 권한](https://developers.cloudflare.com/api/pages/methods/create/) · [D1 생성 권한](https://developers.cloudflare.com/api/d1/methods/create/)
2. 별도 `myworks-staging` 프로젝트를 만듭니다. Git 방식이면 자동 운영·미리보기 배포를 끈 상태로 생성하고 해당 프로젝트의 운영 브랜치를 `staging`으로 설정합니다. 최초 배포 전에도 설정을 잠글 수 있는 생성 경로를 사용합니다. 화면에서 프로젝트 생성과 즉시 배포가 묶여 있으면 `Save and Deploy`로 먼저 공개하지 않습니다. Cloudflare Pages 프로젝트 생성 API는 `source.config.production_deployments_enabled=false`와 `preview_deployment_setting=none`를 지원합니다. 최초 생성에서 Git 배포를 안전하게 보류할 수 없다면, 배포 전 Access를 설정할 수 있는 별도 Direct Upload 프로젝트를 검토합니다. Direct Upload 프로젝트는 나중에 Git 연동 프로젝트로 전환할 수 없습니다. [Pages 생성 옵션](https://developers.cloudflare.com/api/pages/methods/create/) · [브랜치 배포 제어](https://developers.cloudflare.com/pages/configuration/branch-build-controls/) · [직접 업로드](https://developers.cloudflare.com/pages/get-started/direct-upload/)
3. `staging.myworks.ai.kr`을 새 프로젝트의 Custom domains에 등록하고 TLS를 활성화합니다. Zero Trust → Access에 정확한 테스트 호스트를 대상으로 승인된 테스트 팀만 허용하는 정책을 추가합니다. 기본 `myworks-staging.pages.dev`와 하위 미리보기 호스트에는 접근 제한을 각각 적용합니다. 미리보기 전용 Access만으로 커스텀 주소나 기본 주소가 보호되지는 않습니다. 인증서 문제가 있으면 Cloudflare 문서대로 검증 경로를 확인하고, Access 적용을 건너뛰지 않습니다. [커스텀 도메인](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [기본·커스텀 주소의 Access 설정](https://developers.cloudflare.com/pages/platform/known-issues/#enable-access-on-your-pagesdev-domain)
4. D1에서 새 `myworks-staging` 데이터베이스를 생성합니다. 대시보드에서 운영 프로젝트 `DB`의 ID와 새 D1의 ID가 다른 것을 확인하고, **새 D1을 선택한 상태에서만** [initialize.sql](initialize.sql)을 한 번 실행합니다. 새 프로젝트의 `DB`에 그 ID를 선택하고 `MW_ENV=staging`을 설정합니다. 새 프로젝트 설정의 `Production`은 이 테스트 프로젝트의 배포 구분입니다. 이미 사용 중인 `myworkspro`의 `Production` 설정을 수정하지 않습니다. 미리보기는 끄거나 별도 테스트 D1만 사용합니다. [Pages D1 바인딩](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases)
5. 운영의 `HOSTDB`, `SPACEDB`, 운영 보안 키, 솔라피·팝빌·광고 계정과 푸시 구독을 복제하지 않습니다. 운영 데이터, 세션, AI 토큰 및 자동 작업 대기열을 가져오지 않고 가상 업체·사용자·예약으로 시작합니다. `/api/tick`을 호출하는 기존 GitHub 워크플로와 `indexnow`를 테스트에 수동 실행하지 않습니다. [운영 tick](../workflows/tick.yml) · [운영 IndexNow](../workflows/indexnow.yml)

## 첫 배포 전 확인과 운영 반영

- 익명 브라우저로 테스트 호스트의 `/`, `/app/`, `/api/status`와 기본 Pages 주소·활성 미리보기 주소에 접근합니다. 앱 HTML이나 API 응답이 공개되면 배포를 시작하지 않습니다. 인증하지 않은 앱 응답이 차단돼도 DNS, TLS 또는 일반 오류를 Access 정책 적용으로 간주하지 않습니다.
- `myworkspro`의 Preview에서 운영 D1이 연결되어 있는지 확인하기 전에는 이 개발 브랜치의 Cloudflare 미리보기를 만들거나 사용하지 않습니다. 원격 브랜치 푸시는 기존 Git 연동에서도 미리보기를 만들 수 있습니다. Git에 연결한 별도 환경의 설정과 접근 정책을 확인한 후 `staging`의 자동 배포만 켜고 검토한 커밋을 올립니다. [미리보기 기본 동작](https://developers.cloudflare.com/pages/configuration/preview-deployments/) · [개별 Git 빌드 생략](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message)
- 배포 후 허용된 사용자로 Access를 통과하고 `/api/status`에서 `ok: true`, `staging: true`가 보이는지 확인합니다. 앱에서 테스트 표시와 별도 계정으로 로그인합니다. 새 DB는 첫 테스트 운영자 설정 전 `initialized: false`입니다. 앱 서버는 `MW_ENV=staging`과 D1의 `mw_staging_environment` 표식이 함께 있어야 요청을 처리합니다. 기본·미리보기 staging Pages 주소는 애플리케이션에서도 거절합니다. 이 호스트 검사는 Access 가입·인증 확인을 대체하지 않습니다.
- 테스트 워크스페이스를 만든 뒤 로그인한 앱의 `GET /api/state` 응답에 있는 `ws.id`를 확인합니다. 이 ID를 테스트 Pages의 `MW_LAYOUT_WORKSPACES`에 지정하고 배포를 갱신합니다. 여러 팀이 시범 사용하면 승인한 ID만 쉼표로 연결합니다. `GET /api/ui/prefs`와 앱의 화면 설정에서 활성화 여부를 확인합니다.
- 운영 적용은 검증한 커밋을 `main`에 PR로 병합한 뒤, 해당 커밋의 Cloudflare Pages 배포 상태와 운영 접속을 확인하는 절차입니다. 새 기능은 파일럿 범위를 정해 켭니다. 운영 장애 시 파일럿을 먼저 끄고 필요하면 이전 성공 운영 배포로 되돌립니다. D1 데이터 복구는 별도로 검토합니다. [Pages 롤백](https://developers.cloudflare.com/pages/configuration/rollbacks/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

## 로컬 검증

`node tests/layout-prefs.test.mjs --serve`로 가상 매장 세 곳과 테스트 계정이 든 일회용 미리보기를 열 수 있습니다. 터미널에 출력된 주소와 계정으로 접속합니다. 서버와 인메모리 DB는 이 기기에서만 동작하며 서버를 끄면 입력한 기록도 정리됩니다.

`node --test tests/staging.test.mjs`로 Cloudflare 로그인 없이 격리 검사를 실행할 수 있습니다. Wrangler로 앱 전체를 시험할 때는 `functions/`, `app/`, 정적 파일과 `.github/staging/`을 포함한 로컬 시험용 소스 사본을 별도로 준비합니다. [wrangler.local.jsonc.example](wrangler.local.jsonc.example)을 그 사본 루트의 `wrangler.jsonc`로 복사하고, `database_id`에 `uuidgen`으로 새로 만든 로컬 전용 UUID를 입력합니다. Pages의 로컬 개발 명령은 그 위치의 설정을 읽습니다. 원본 저장소의 예제 파일은 빈 ID를 유지합니다.

```sh
npx wrangler d1 execute DB --local --file .github/staging/initialize.sql
npx wrangler pages dev --ip 127.0.0.1
```

두 명령은 같은 시험용 소스 사본의 루트에서 실행합니다. 원격 프로젝트는 Cloudflare 대시보드의 테스트 설정으로 관리합니다. [Wrangler Pages 로컬 개발](https://developers.cloudflare.com/pages/functions/local-development/)
