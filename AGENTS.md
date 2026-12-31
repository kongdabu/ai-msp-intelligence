# AI MSP Intelligence 개발 규칙

- AI 산업 동향을 수집·분석하는 플랫폼이다. 백엔드는 Java/Spring Boot, 프런트엔드는 React/TypeScript/Vite이다.
- 백엔드: `backend/src/main/java/com/aimsp/intelligence/`. UI: `frontend/src/`. 버전·명령은 Gradle과 package.json을 기준으로 확인한다.
- Java 21/Lombok, TypeScript strict를 유지한다. 공통 UI를 재사용하고 반응형을 유지한다.
- API 예외는 `GlobalExceptionHandler`에서 처리하고 기존 응답 계약을 유지한다.
- AI 호출 변경 시 `GeminiWorkCoordinator`의 동시 실행 제어와 Rate Limit·재시도·쿨다운을 보존한다.
- 원문 URL의 404/410 제외 정책을 유지한다.
- 백엔드 변경은 관련 Gradle 테스트, 프런트엔드 변경은 package.json의 관련 검사·빌드로 검증한다.
- `main` 푸시는 Render/Vercel 자동 배포를 유발한다. 배포 요청 없이 푸시하지 않는다.
- 배포 진단 시 `/actuator/health`와 `frontend/vercel.json`의 API 프록시를 확인한다.
- 도메인·스케줄·환경변수 설명은 `docs/agent-project-reference.md`의 관련 절만 읽고 실제 설정과 대조한다. 비밀값은 읽거나 출력하지 않는다.
