# AlbionGG

[운영 배포 및 접속 확인](DEPLOY.md)

AlbionGG는 알비온 온라인의 공개 전적과 길드 전투를 분석하는 한국어 서비스입니다.

## 주요 기능

- 캐릭터 프로필에서 관측한 교전 규모, 무기와 활동일을 확인하고 AI 플레이 성향 분석을 요청할 수 있습니다. 캐릭터명과 길드명을 제외한 집계값과 누락 항목만 모델에 전달합니다. 결과는 최대 24시간 재사용합니다. AI가 응답하지 않으면 공개 기록 요약을 제공합니다.
- 빌드 추천과 빌더는 별도 메뉴입니다. 이전 코칭 주소는 프로필 분석으로 연결되며 기존 빌드 시트와 피드백은 유지됩니다.
- 서버별 길드 전투를 5분마다 수집하고 최근 7일간 보관합니다. 페이지를 넘기며 여러 전투를 선택할 수 있습니다. 수집 공백과 일부 조회 실패는 화면에서 확인하세요.
- 제작·제련과 골드 손익 계산, 월드맵과 아발론 공유 지도, 몬스터 도감, 서버별 일일 보너스와 이벤트 유형을 제공합니다.

## 기술 스택

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS (다크 게임 지향 UI, 한국어 우선 카피)
- **Database / ORM**: PostgreSQL 16 + Prisma 6
- **Validation**: Zod (API 입력 및 AI 구조화 출력 검증)
- **Testing**: Vitest (단위/서비스 테스트) + Playwright (E2E 테스트)

---

## 환경 변수 (값 제외)

`.env.example`을 복사해 `.env`를 생성한 뒤 값을 설정하세요. 모든 AI/DB 변수는 **서버 전용**이며 브라우저 번들에 노출되지 않습니다.

| 변수명 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `ALBION_DATA_PROVIDER` | 알비온 데이터 제공자 (`fixture`) |
| `AI_COACH_PROVIDER` | 캐릭터 분석 제공자 (`fake` 또는 `deepseek`) |
| `DEEPSEEK_API_BASE_URL` | DeepSeek 호환 API 베이스 URL (`deepseek` 모드 필수) |
| `DEEPSEEK_API_KEY` | DeepSeek 호환 API 키 (`deepseek` 모드 필수, 절대 커밋 금지) |
| `DEEPSEEK_MODEL` | 고정 모델명 (`deepseek` 모드 필수, 유동 별칭 금지) |
| `AI_REQUEST_TIMEOUT_MS` | AI 요청 타임아웃(ms) |
| `AI_MAX_RETRIES` | AI 요청 최대 재시도 횟수 |
| `COACH_MAX_REQUEST_BYTES` | `/api/characters/ai-analyze` 최대 요청 본문 크기(bytes) |
| `COACH_RATE_LIMIT_MAX_REQUESTS` | `/api/characters/ai-analyze` 윈도우당 최대 요청 수 |
| `COACH_RATE_LIMIT_WINDOW_MS` | `/api/characters/ai-analyze` 레이트 리밋 윈도우(ms) |

---

## 로컬 실행 방법

### 1. 의존성 설치 및 PostgreSQL 실행

```bash
npm install
docker compose up -d postgres
```

### 2. 환경 변수 설정

`.env.example`을 참고해 로컬 `.env` 파일을 생성합니다. 로컬 검증에서는 `ALBION_DATA_PROVIDER=fixture`, `AI_COACH_PROVIDER=fake`를 사용합니다.

### 3. 마이그레이션 및 시드 실행

```bash
npx prisma migrate deploy
npm run db:seed
```

### 4. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:3000` 접속 후 가상 캐릭터 **`KaelenVane`**을 검색해 프로필 → 예시 플레이 성향 → 분석 근거 흐름을 확인할 수 있습니다.

---

## 검증 명령어

```bash
# 타입 체크
npm run typecheck

# ESLint
npm run lint

# Vitest 단위/서비스 테스트
npm run test

# Next.js 프로덕션 빌드
npm run build

# Playwright E2E 테스트 (빌드 후 실행)
npm run test:e2e
```

---

## 데이터 범위와 검증

실제 전적은 서버에서 Albion Gameinfo에 접근할 수 있어야 합니다. 공개 킬·데스 표본은 전체 플레이 기록을 대표하지 않습니다. 역할과 성향은 관측 기록으로 추정합니다. 한국어 장비 이름은 [게임 데이터](https://github.com/ao-data/ao-bin-dumps/blob/master/formatted/items.json)와 대조합니다.

공유 지도 링크를 가진 사람은 편집할 수 있습니다. 마지막 저장 30일 후 만료되며 동시 수정이 충돌하면 별도 지도로 저장할 수 있습니다. 골드 거래 장부는 현재 브라우저에 서버별로 저장됩니다.

최근 전적이 있는 아시아 캐릭터를 `TEST_CHARACTER`로 지정하면 키보드 탐색도 검사합니다. 공유 지도 동시 저장 테스트는 격리된 로컬 서버에서 실행하세요.

### 길드 맞대결

길드 전투 메뉴에서 서버와 숫자 전투 ID를 입력합니다. 캐릭터 전적에서 진입하면 당시 소속 길드를, 직접 조회하면 가장 큰 길드를 기준으로 비교합니다. 맞대결 수치는 두 길드 사이의 처치만 집계하며 제3 길드에 대한 킬과 데스는 길드 전체 전과에만 포함됩니다. 장비가 빠진 참가자도 명단과 역할 비중의 분모에 포함합니다. 캐릭터와 전투를 저장하면 현재 브라우저에 조회 경로만 보관하며 홈에서 해제할 수 있습니다.
