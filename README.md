# AlbionGG

**AlbionGG**는 알비온 온라인(Albion Online) **캐릭터 인텔리전스 및 근거 기반 AI 빌드 코칭** 서비스입니다.

공개 캐릭터 스냅샷을 정규화하고, AI 호출 전에 **결정론적 규칙 기반 플레이스타일 분석**을 수행한 뒤, 실제 분석 결과·게임 지식 레코드(`GameKnowledgeRecord`)·확인된 사용자 선호(`PlayerPreferenceProfile`)를 바탕으로 스키마 검증된 빌드 추천과 **버전형 빌드 시트(`BuildSheet`)**를 생성합니다.

> **제품 범위 안내**: AlbionGG는 거래소 시세, 가격 변동, 무역, 제작/정제 수익, 운송 수익, 경매장 알림, 비공개 계정 정보(인벤토리·실버·계정 설정), 게임 클라이언트 데이터 추출 기능을 **포함하지 않습니다**.

---

## 주요 기능 (v1 Vertical Slice)

- **캐릭터 검색 및 픽스처 프로필**: 한국어 중심 UI에서 가상 픽스처 캐릭터(`KaelenVane`, Asia)를 검색하고 정규화된 프로필을 조회합니다.
- **공개 스냅샷 정규화 & 신선도 표시**: `source`, `sourceVersion`, `fetchedAt`, `region`, `freshnessState` 및 누락 필드를 투명하게 표시합니다.
- **결정론적 플레이스타일 분석**: LLM이 아닌 규칙 엔진으로 솔로/소규모/ZvZ/채집 비중, 주력 무기, 장비 패턴, 활동 신호, 분석 신뢰도, 데이터 부족 경고, 스냅샷 필드 근거 참조를 계산합니다.
- **근거 기반 AI 빌드 코치**: 가이드형 목표 입력과 대화를 통해 Zod 스키마 및 근거 ID 검증을 통과한 추천을 생성합니다(실패 시 최대 1회 복구 시도 후 타입 오류 반환).
- **버전형 빌드 시트 & 피드백**: 추천 결과를 `draft` / `active` / `superseded` / `archived` 상태와 `previousSheetId` 개정 연결이 있는 빌드 시트로 저장하고, 도움됨/아쉬움 피드백을 기록합니다.

---

## 기술 스택

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS (다크 게임 지향 UI, 한국어 우선 카피)
- **Database / ORM**: PostgreSQL 16 + Prisma 6
- **Validation**: Zod (API 입력 및 AI 구조화 출력 검증)
- **Testing**: Vitest (단위/서비스 테스트) + Playwright (E2E 테스트)

---

## 아키텍처 경계

### 1. Albion 데이터 제공자 경계 (`src/lib/albion/providers/`)
- [`AlbionDataProvider`](src/lib/albion/providers/types.ts) 인터페이스로 외부 데이터 소스를 추상화합니다.
- v1에서는 로컬 개발 및 테스트용 [`FixtureAlbionDataProvider`](src/lib/albion/providers/fixture-provider.ts)만 구현되어 있으며, 테스트 및 기본 페이지 렌더링 중 외부 네트워크 호출을 수행하지 않습니다.
- 가상 픽스처 캐릭터 `KaelenVane`은 실제 플레이어가 아닌 개발/검증용 데이터입니다.

### 2. AI 호출 전 결정론적 분석 (`src/lib/albion/analytics.ts`)
- `analyzeCharacterSnapshot()`이 정규화된 스냅샷을 `CharacterAnalysisResult`로 변환합니다.
- 모든 근거 항목(`evidenceRefs`)은 원본 스냅샷 필드 경로(`snapshot.*`)를 명시하며, 누락 필드는 `missingDataWarnings`와 보수적 `confidence` 산정에 반영됩니다.

### 3. AI 코치 제공자 경계 (`src/lib/ai/`)
- [`AiCoachProvider`](src/lib/ai/types.ts) 인터페이스를 통해 AI 제공자를 분리합니다.
- **Fake 모드 (`AI_COACH_PROVIDER=fake`)**: 로컬 개발 및 테스트에서 네트워크 없이 동작하는 결정론적 제공자([`FakeAiCoachProvider`](src/lib/ai/fake-provider.ts)).
- **DeepSeek 호환 어댑터 (`AI_COACH_PROVIDER=deepseek`)**: 서버 전용 환경 변수로 엔드포인트·API 키·고정 모델명을 주입받으며, 타임아웃·제한 재시도·429 레이트 리밋 처리·타입 오류(`AiProviderError`)를 제공합니다([`DeepSeekCompatibleCoachProvider`](src/lib/ai/deepseek-provider.ts)).
- **구조화 검증 및 단일 복구 (`src/lib/ai/orchestrator.ts`)**: 정규식으로 자연어를 파싱하지 않고 엄격한 JSON + Zod 스키마 + 근거 ID 등록부 검증을 수행합니다. 검증 실패 시 복구 요청은 최대 1회만 허용합니다.
- **출력 계약 전달 (`src/lib/ai/prompt-builder.ts`)**: 프롬프트에 출력 템플릿(`output_template`), 형식 규칙, 허용된 근거 ID 목록(`allowed_evidence_ref_ids`)을 함께 전달합니다. 템플릿은 Zod 스키마 타입으로 선언되어 있고 단위 테스트로도 스키마와 일치하는지 검증합니다.

### 4. 대화 감사 로그 vs 확인된 선호 프로필
- 원본 대화 메시지는 감사 추적용으로 `CoachingMessage`에 저장합니다.
- `PlayerPreferenceProfile`은 사용자가 명시적으로 확인한 입력(`confirmedPreferences`)과 빌드 시트 피드백 요약만 반영합니다. 피드백 요약(최근 10건)은 선호를 확인한 적이 없는 캐릭터에도 기록되며, 다음 코칭 요청의 프롬프트에 `prior_build_feedback_data`로 전달됩니다.
- AI 호출이 실패해 답변을 받지 못한 사용자 메시지는 감사 로그에는 남지만, 이후 요청의 대화 이력에서는 제외됩니다.

### 5. 빌드 시트 저장 무결성 (`src/lib/build-sheets/service.ts`)
- `POST /api/build-sheets`는 추천 본문을 받지 않습니다. 클라이언트는 `/api/coach` 응답의 `recommendationMessageId`만 보내고, 서버는 검증을 통과해 저장해 둔 어시스턴트 메시지에서 추천·캐릭터·데이터 버전을 읽어 시트를 만듭니다.
- 같은 캐릭터에 대한 저장은 캐릭터 행 잠금으로 직렬화되며, `(characterId, version)` 유니크 제약으로 버전 중복을 막고 `active` 시트는 항상 1개만 유지합니다.

---

## 환경 변수 (값 제외)

`.env.example`을 복사해 `.env`를 생성한 뒤 값을 설정하세요. 모든 AI/DB 변수는 **서버 전용**이며 브라우저 번들에 노출되지 않습니다.

| 변수명 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `ALBION_DATA_PROVIDER` | 알비온 데이터 제공자 (`fixture`) |
| `AI_COACH_PROVIDER` | AI 코치 제공자 (`fake` 또는 `deepseek`) |
| `DEEPSEEK_API_BASE_URL` | DeepSeek 호환 API 베이스 URL (`deepseek` 모드 필수) |
| `DEEPSEEK_API_KEY` | DeepSeek 호환 API 키 (`deepseek` 모드 필수, 절대 커밋 금지) |
| `DEEPSEEK_MODEL` | 고정 모델명 (`deepseek` 모드 필수, 유동 별칭 금지) |
| `AI_REQUEST_TIMEOUT_MS` | AI 요청 타임아웃(ms) |
| `AI_MAX_RETRIES` | AI 요청 최대 재시도 횟수 |
| `COACH_MAX_REQUEST_BYTES` | `/api/coach` 최대 요청 본문 크기(bytes) |
| `COACH_RATE_LIMIT_MAX_REQUESTS` | `/api/coach` 윈도우당 최대 요청 수 |
| `COACH_RATE_LIMIT_WINDOW_MS` | `/api/coach` 레이트 리밋 윈도우(ms) |
| `COACH_TRUSTED_PROXY_HOPS` | 앱 앞단에서 `X-Forwarded-For`를 덧붙이는 신뢰 가능한 프록시 수. 기본값 `0`이면 헤더를 무시하고 모든 요청이 하나의 한도를 공유합니다. |

---

## 로컬 실행 방법

### 1. 의존성 설치 및 PostgreSQL 실행

```bash
npm install
docker compose up -d postgres
```

### 2. 환경 변수 설정

`.env.example`을 참고해 로컬 `.env` 파일을 생성합니다. 로컬 검증에서는 `ALBION_DATA_PROVIDER=fixture`, `AI_COACH_PROVIDER=fake`를 사용합니다. Prisma CLI, Next.js, 시드 스크립트, 통합 테스트 모두 이 `.env`를 읽습니다(셸에 이미 설정된 값이 우선).

### 3. 마이그레이션 및 시드 실행

```bash
npx prisma migrate deploy
npm run db:seed
```

### 4. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:3000` 접속 후 가상 캐릭터 **`KaelenVane`**을 검색해 프로필 → AI 코칭 → 빌드 시트 저장 → 피드백 흐름을 확인할 수 있습니다.

---

## 검증 명령어

```bash
# 타입 체크
npm run typecheck

# ESLint
npm run lint

# Vitest 단위 테스트 (DB 불필요)
npm run test

# Vitest 통합 테스트 (마이그레이션된 PostgreSQL 필요)
npm run test:integration

# Next.js 프로덕션 빌드
npm run build

# Playwright E2E 테스트 (빌드 후 실행)
npm run test:e2e
```

---

## 현재 제한사항 (Known Limitations)

1. **외부 알비온 API 미연동**: 현재는 `FixtureAlbionDataProvider`만 구현되어 있으며, 실제 알비온 온라인 게임정보 API 연동은 다음 단계에서 `AlbionDataProvider` 구현체로 추가할 예정입니다.
2. **단일 가상 픽스처 캐릭터**: 로컬 검증용 가상 캐릭터 `KaelenVane`(Asia) 1종만 기본 제공됩니다.
3. **인메모리 레이트 리미터**: `/api/coach`의 요청 제한은 단일 인스턴스 메모리 기반입니다. 멀티 인스턴스 배포 시 Redis 등 분산 스토어로 교체해야 합니다. 프록시 뒤에 배포할 때는 `COACH_TRUSTED_PROXY_HOPS`를 실제 프록시 수에 맞춰야 클라이언트별 한도가 적용됩니다.
4. **인증 미포함**: v1은 공개 캐릭터 조회 및 로컬 코칭 워크플로우에 집중하며 사용자 로그인/권한 관리는 포함하지 않습니다.
