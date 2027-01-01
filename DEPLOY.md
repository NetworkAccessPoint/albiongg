# AlbionGG 운영 배포

Linux 서버에 Docker Engine, Compose v2, OpenSSL이 필요합니다. 저장소 루트에서 실행합니다. 개발용 `docker-compose.yml`과 운영용 `compose.prod.yml`은 별개입니다.

## 기존 Cloudflare Tunnel 사용

1. 새 설치라면 로컬 포트 3108과 Compose 프로젝트 이름 `albiongg-uk`가 다른 서비스에서 사용되지 않는지 확인합니다.
2. 아래 명령으로 앱을 빌드하고 PostgreSQL 마이그레이션과 초기 데이터 적용 후 응답을 확인합니다.

   ```sh
   sh deploy.sh local
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3108/
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3108/battles
   ```

3. 두 요청이 200을 반환하면 같은 서버의 호스트 네트워크에서 실행 중인 cloudflared 터널을 선택합니다. 별도 브리지 네트워크의 컨테이너에서는 루프백이 해당 컨테이너를 가리킵니다.
4. 기존 경로와 DNS에 충돌이 없는지 확인하고 **경로 추가 → 게시된 애플리케이션**에서 루트 도메인을 선택합니다. 서브도메인과 경로는 비워 두고 서비스 URL에 `http://127.0.0.1:3108`을 입력합니다. 저장 후 터널용 DNS 레코드 생성을 확인합니다.

이 방식에서는 서버의 인바운드 포트를 추가로 열 필요가 없습니다. 다른 리버스 프록시를 사용할 때도 같은 로컬 주소로 전달합니다.

## 전용 서버에서 Caddy 사용

터널 없이 직접 HTTPS를 제공할 때만 사용합니다. 먼저 `Caddyfile`의 도메인을 본인이 관리하는 도메인으로 바꾸고 DNS를 서버에 연결합니다. TCP 80과 443을 Caddy가 독점할 수 있고 외부에서 접근할 수 있어야 합니다. 앱과 DB 포트는 외부에 열지 않습니다.

```sh
sh deploy.sh https
```

## 배포 후 확인

- HTTPS로 홈페이지와 길드 전투 페이지를 엽니다.
- 캐릭터 검색에서 서버와 정확한 이름을 입력하고 공개 전적과 장비가 표시되는지 확인합니다.
- 전적에서 전투를 열고 같은 서버와 전투 ID로 길드 전투 메뉴에서 직접 조회합니다. 기본 선택 길드는 다를 수 있으므로 같은 길드의 참가 인원, 킬과 데스를 비교합니다.

## 재배포와 데이터 보호

첫 실행에서 생성한 `.env.production.local`은 같은 디렉터리에 유지하고 별도로 안전하게 백업합니다. 이 파일을 잃어버리면 새로 생성한 암호로 기존 DB에 연결할 수 없습니다. 재배포 전에 PostgreSQL도 백업하고 기존 프로젝트 이름과 볼륨을 유지합니다. 배포 스크립트는 실행할 때마다 마이그레이션과 시드를 적용합니다.

```sh
docker compose --env-file .env.production.local -f compose.prod.yml --profile https ps
```

## 캐릭터 플레이 성향 분석 API 연결

기본값은 외부 API 키 없이 동작하는 `AI_COACH_PROVIDER=fake` 모드입니다. 실제 LLM(OpenGateway, DeepSeek 등 OpenAI 호환 `/chat/completions` API)을 연결하려면 서버의 `.env.production.local`에 아래 항목을 추가한 뒤 `sh deploy.sh local`(또는 `https`)을 다시 실행합니다. API 키는 절대 Git에 커밋하거나 클라이언트에 노출하지 마세요.

```sh
AI_COACH_PROVIDER=deepseek
DEEPSEEK_API_BASE_URL=https://apis.opengateway.ai/v1
DEEPSEEK_API_KEY=<서버 전용 API 키>
DEEPSEEK_MODEL=openai/gpt-5-mini
```

- OpenGateway를 사용할 때는 `DEEPSEEK_MODEL`에 `openai/gpt-5-mini`, `deepseek/deepseek-chat` 같은 제작사 접두사 포함 모델 ID를 지정하세요.
- 분석 요청은 공개 전적의 요약 통계와 누락 항목만 외부 모델에 전달합니다. 모델 연결 실패 시 공개 기록 요약을 제공합니다.



## Rolling battle summaries

Apply migrations before switching to the new app. Run the following inside the
app image with its production database connection. Use a one-off Compose run
for initial seeding before switching the web container.

- `node_modules/.bin/tsx scripts/collect-battles.ts` refreshes the latest page in each region first.
- Install both files from `ops/` in `/etc/systemd/system/` after adjusting the
  service account and working directory for the host. Reload systemd and
  enable `albiongg-battles.timer` with `--now`. Check the journal for
  `albiongg-battles.service`. The timer runs every five minutes.
- Every five minutes, rotate the starting region and space requests at least
  20 seconds apart. Stop issuing requests after 190 seconds per run. Each
  50-row page and its recovery cursor are committed together. Recovery pages
  overlap by five rows and continue until reaching the previous feed. The
  battle-check timestamp indicates the last successful first page only.
- On HTTP 429 all regions share the longer of Retry-After and a 60–300 second
  exponential delay. A successful page resets the consecutive failure count.
  The database keeps this deadline across restarts. During
  the following hour, space requests 40 seconds apart, skip optional history
  scans and reduce meta refreshes
  to one page. Interrupted recent ranges still have priority after cooldown.
- Check pending offsets without reading individual battle data using
  `SELECT key, payload->>'next' FROM "ApiCache" WHERE category='battle-recovery';`
  A zero means there is no outstanding recent range. Rotating history scans
  recheck older gaps within the 10,000-record API ceiling. Stored summaries
  expire after seven days. A gap alone does not prove missing battles.

### Visitor estimates

Set VISITOR_HASH_SECRET to a random 32-byte hex string in .env.production.local.
Keep the origin private behind Cloudflare Tunnel so CF-Connecting-IP is trustworthy.
Without the secret or Cloudflare address, activity recording is disabled.
The counter merges activity by IP or signed cookie for one Korean calendar day.
A trusted interaction or 15 uninterrupted seconds in a visible browser tab
qualifies a visit. Idle tabs do not keep refreshing their activity timestamps.
The five-minute service check atomically replaces expired daily HMAC rows
with an anonymous total (ApiCache category visitors:daily, payload.total).
Totals expire 30 days after the KST day ends. Days without records are absent.
Do not sum different dates to estimate rolling unique visitors.

## 상태 점검과 복구

- 앱 상태 검사는 `GET /api/health`에서 PostgreSQL 연결을 확인합니다. 외부 데이터 수집은 별도로 확인합니다.
- 기존 5분 전투 타이머가 내부 페이지 한 곳씩 순환 검사합니다. 각 화면은 45분 간격으로 확인합니다. 브라우저 방문자 집계에는 포함되지 않습니다.
- `journalctl -u albiongg-battles.service`에서 최근 실행을 확인합니다. 15분 동안 갱신되지 않은 서버가 있거나, 화면 확인 실패 또는 앱 파일시스템 여유 10% 미만이면 작업 실패로 기록합니다. 정기 점검 오류율과 평균 시간은 실제 방문자의 요청 전체가 아닌 합성 요청 기준입니다.
- `"ApiCache"`의 `category='ops'` 행에는 한국 날짜와 화면별 점검 횟수·오류율·응답 시간, DB 바이트 수 및 앱 파일시스템 여유가 31일간 보관됩니다. 요청자의 IP나 검색어는 저장하지 않습니다.
- 배포할 때 새 앱이 150초 안에 정상화되지 않으면 `ops/activate-app.sh`가 기존 실행 이미지를 다시 사용합니다. 복구에 성공해도 배포 명령은 실패 상태를 반환합니다. DB 스키마와 외부 프록시는 자동 복구 범위에서 제외되므로 마이그레이션은 이전 앱과 호환되도록 설계하세요.
- 캐릭터 전적은 변경된 경우에만 기록합니다. 90일을 넘긴 실시간 전적은 캐릭터별 최신 관측을 남기고 한 번에 최대 100건 정리합니다.

## 공식 소식 자동 등록
앱 배포와 Prisma 마이그레이션 후 서버에서 다음을 실행합니다. 앱과 동일한 모델 설정을 사용하며 전투 수집과 독립적으로 실행됩니다.

```sh
sudo install -m 644 ops/albiongg-news.service ops/albiongg-news.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now albiongg-news.timer
sudo systemctl start albiongg-news.service
journalctl -u albiongg-news.service -n 20 --no-pager
```

Steam 앱 761890의 공식 공지 피드 최근 80건을 15분마다 확인합니다. 2026-12-31 KST부터의 새 공지와 첫 기준 패치인 Dragonfire 5를 처리합니다. Steam에 발행되지 않은 글은 포함되지 않습니다. 본문 숫자·한국어·링크 검사를 통과한 번역만 OfficialPost에 원문 ID별로 저장합니다. 한 번에 최대 4건을 처리하며 변경·실패한 글은 다음 실행에서 다시 확인합니다. 같은 구간이 연속 실패하면 1시간부터 최대 12시간까지 재시도를 늦춥니다. 성공한 부분 번역은 48시간 동안 캐시합니다. 피드에서 글이 사라져도 기존 게시물을 자동 삭제하지 않습니다. 수집 중지는 `sudo systemctl disable --now albiongg-news.timer`로 가능합니다.

### 공식 홈페이지·포럼 보완 수집
기존 뉴스 타이머가 15분마다 한국어·영문 공식 런처의 추천 뉴스와 공식 Steam 공지에서 직접 인용한 포럼 스레드를 확인합니다. 런처 응답에 발행일·본문이 없으므로 원문 링크로 표시합니다. 포럼 링크의 주제는 소개한 발표의 문단 제목입니다. 이미 번역된 Steam 글과 직접 편집한 글은 공식 링크 목록에서 중복을 숨깁니다.

검색에 공개된 홈페이지·포럼의 공식 작성자 본문을 직접 확인한 경우에만 보완 요약을 추가합니다. 서비스 내부에서 JSON 배열을 표준 입력으로 받아 공식 도메인과 경로, 날짜, 한국어 제목과 요약을 검증합니다. 글마다 url, english(원제), title, date(YYYY-MM-DD), summary를 사용합니다. 외부 HTTP 쓰기 경로는 없습니다. 1회 최대 12개, 1년 보관하며 동일한 URL·스레드 번호로 다시 입력하면 갱신합니다. 검증만 할 때는 --preview를 사용합니다.

```sh
docker compose --env-file .env.production.local -f compose.prod.yml exec -T app node_modules/.bin/tsx scripts/add-notices.ts --preview < verified-notices.json
```
