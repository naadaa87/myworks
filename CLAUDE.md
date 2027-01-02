@AGENTS.md

<!-- 공통 지침은 AGENTS.md 한 곳에서 관리합니다. 이 파일에는 Claude 전용 사항만 적습니다. -->

## Claude 전용 메모
- 클라우드 세션(웹·모바일 앱)은 세션이 정한 브랜치(`claude/…`)에만 Push할 수 있고, 다른 브랜치 삭제·`main` 직접 Push는 권한상 막혀 있습니다. 필요하면 사용자에게 GitHub 화면에서 직접 하도록 안내합니다.
- 클라우드 컨테이너에는 Node 22와 Playwright·Chromium이 있어 `tests/*.test.mjs`와 `tests/*.e2e.mjs`를 실행할 수 있습니다. `pandoc`은 없을 수 있으니 홈페이지 생성 전에 확인합니다.
- 사용자에게는 한국어로 답합니다.
