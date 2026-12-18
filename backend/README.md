# 브릭 아일랜드 인증·저장·상점·AI 가이드 서버

5단계까지는 같은 서버에서 마지막으로 저장한 한 사람의 기록만 남았다. 6단계에서는 [Better Auth](https://better-auth.com/docs/integrations/express)로 가입하고 로그인한 플레이어마다 탐험·채집·건축·모험·항해 기록을 따로 저장한다. 다른 기기에서 같은 계정으로 로그인하면 이어서 플레이할 수 있다. 게스트는 서버 저장소를 이용할 수 없다.

7단계에서는 [토스 테스트 결제](../PAYMENTS.md)를 추가했다. 탐험복 주문과 착용 상태는 로그인한 계정에 귀속된다. 게임을 처음부터 시작해도 구매 내역은 유지된다.

8단계는 [루미의 AI 건축 설계와 탐험 가이드](../VERTEX-AI.md)를 추가한다. Vertex AI는 설계 초안을 만들거나 현재 가능한 활동을 추천한다. 서버가 응답을 검사하고 게임에서 지형·충돌·재료를 확인한다. 플레이어가 확정한 건물은 기존 섬 저장 API로 기록한다. 추가 DB 마이그레이션은 없다.

## 실행

Node.js 22.12 이상 22.x와 npm 기준이다. 프로젝트의 `brick-island` 폴더에서 아래 명령으로 백엔드만 실행할 수 있다.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix backend run dev
```

설치할 때 Prisma 클라이언트를 생성한다. 첫 실행은 PostgreSQL 파일을 초기화하므로 몇 초 걸릴 수 있다. 터미널에 `Brick Island API listening`이 표시되면 [상태 확인](http://127.0.0.1:4171/api/health)에서 `{"ok":true}`를 확인한다. 종료하려면 Ctrl+C를 누른다.

## 환경 설정

기본 로컬 설정으로 실행할 때는 별도 설정이 필요 없다. `backend/.env`가 없을 때만 `backend/.env.example`을 복사해 만든다. 파일이 있으면 기존 로그인 설정을 유지하고 필요한 항목만 편집한다. 프로세스에 이미 설정한 환경 변수가 우선한다.

| 환경 변수 | 기본값과 용도 |
| --- | --- |
| `PORT` | Express가 `127.0.0.1`에서 사용하는 포트. 기본값은 `4171` |
| `BETTER_AUTH_URL` | 브라우저로 접속하는 프런트 주소. 기본값은 `http://127.0.0.1:3171`. 소셜 로그인 시 주소가 정확히 일치해야 한다. 운영 주소는 `https://brick.hongsik.blog` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google 웹 애플리케이션 OAuth 클라이언트 ID와 시크릿 |
| `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` | 카카오 REST API 키와 해당 키의 카카오 로그인용 시크릿 |
| `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY` | 같은 상점의 API 개별 연동용 테스트 키 한 쌍. 둘 중 하나라도 없거나 형식이 다르면 새 주문과 승인 요청이 비활성화된다. |
| `VERTEX_AI_ENABLED`, `GOOGLE_CLOUD_PROJECT` | `true`와 Google Cloud 프로젝트 ID를 함께 지정하면 AI 추천 기능을 켠다. 기본값은 꺼짐이다. 서버는 ADC로 인증한다. |
| `BETTER_AUTH_SECRET` | 최소 32자의 무작위 서버 비밀키. 개발에서 생략하면 `backend/.auth-secret`에 자동 생성하고 재시작할 때 재사용 |
| `BRICK_DATA_DIR` | 기본값은 `backend/.data`. 테스트용 `memory://`는 종료 시 데이터가 사라지고 비밀키를 지정하지 않으면 메모리에서만 생성 |

`NODE_ENV=production`에서는 HTTPS 프런트 주소와 비밀키를 모두 명시해야 서버가 시작된다. 배포 시 같은 도메인의 HTTPS 프록시에서 `/api/*`를 Express로 전달한다. `.env`, `.auth-secret`, 데이터 폴더는 비공개로 관리한다. 비밀키를 바꾸면 이전 쿠키로 로그인 상태를 유지할 수 없다.

## 저장 방식

- Express 5와 Prisma ORM 7을 사용한다. [PGlite](https://pglite.dev/docs/filesystems)로 로컬 프로세스 안에서 PostgreSQL을 구동하고 `pglite-prisma-adapter`로 연결한다. Docker와 별도 DB 계정은 필요 없다.
- 실제 저장 데이터는 `backend/.data/`에 남는다. API를 재시작해도 유지된다. `DATABASE_URL`은 사용하지 않는다.
- [Better Auth의 Prisma 어댑터](https://better-auth.com/docs/adapters/prisma)로 계정과 세션을 같은 DB에 둔다. 서버가 세션을 조회하므로 로그아웃하거나 만료된 뒤에는 이전 쿠키로 저장할 수 없다. 이메일·비밀번호 방식의 이메일 소유 확인이나 비밀번호 재설정은 지원하지 않는다.
- [Google·카카오 설정](../SOCIAL-LOGIN.md)에서 서비스별 키 두 개를 입력하면 해당 서비스가 활성화된다. Google은 인증된 이메일을 요구한다. 카카오는 닉네임만 요청하고 앱의 회원번호로 계정을 식별한다. 소셜 제공자의 액세스·리프레시·ID 토큰은 DB에 남기지 않는다.
- 카카오가 이메일을 보내지 않으면 [Better Auth의 내부 주소 방식](https://better-auth.com/docs/concepts/oauth#handling-providers-without-email)을 사용한다. 가입 시 회원번호에서 파생한 `@kakao.brick-island.invalid` 주소를 미인증 상태로 저장한다. 이 도메인으로 이메일 회원가입과 로그인을 할 수 없다. 계정을 직접 연결할 때만 Better Auth가 로그인 세션에서 기록한 주소를 사용하며 원래 이메일과 인증 상태를 유지한다. 카카오가 기존 동의에 따라 실제 이메일을 제공하면 인증 여부를 검사하고 연결 시 같은 이메일만 허용한다. 자동 연결은 사용하지 않는다.
- Prisma 모델은 `prisma/schema.prisma`에 있다. 서버가 시작할 때 `prisma/migrations` 아래의 `001_checkpoint`부터 `007_shop`까지 순서대로 적용한다. 1~5단계에서 사용한 공용 `local` 행은 소유자를 확인할 수 없어 그대로 보존한다. 첫 가입자에게 할당하거나 API로 공개하지 않는다.
- [007_shop](./prisma/migrations/007_shop/migration.sql)은 `ShopOrder` 테이블과 인덱스를 만든다. 계정·상품별로 대기, 승인 확인 또는 지급 완료 상태인 행을 최대 한 건으로 제한한다. 주문번호와 결제 식별자도 각각 고유하다. 지급 완료된 주문만 착용 상태를 켤 수 있다.
- 같은 데이터 폴더는 한 프로세스에서만 연다. 버전 업데이트 전 서버를 종료하고 데이터 폴더를 백업한다. 의존성을 다시 설치한 뒤 `npm.cmd --prefix backend run build`로 Prisma 클라이언트와 서버를 빌드한다.

## 요청과 응답

| 요청 | 동작 |
| --- | --- |
| `GET /api/health` | Prisma로 저장 테이블에 질의하고 성공 시 `{"ok":true}` 반환 |
| `POST /api/auth/sign-up/email` | `name`(앞뒤 공백 제거 후 1~24자), `email`, `password`(8~128자)로 가입하고 로그인 |
| `POST /api/auth/sign-in/email` | `email`, `password`로 로그인 |
| `GET /api/auth/providers` | Google, 카카오 설정 여부만 반환 |
| `POST /api/auth/sign-in/social` | `provider`에 `google` 또는 `kakao`를 지정하면 인증을 시작할 주소를 반환 |
| `GET /api/auth/callback/google`, `GET /api/auth/callback/kakao` | 인증 결과와 상태를 검증하고 게임으로 복귀 |
| `GET /api/auth/linked` | 로그인한 사용자의 서비스별 연결 여부만 반환 |
| `POST /api/auth/link-social` | 로그인한 계정에 카카오 또는 같은 이메일의 Google 계정 연결 시작 |
| `GET /api/auth/get-session` | 현재 세션과 사용자 정보 또는 `null` 반환 |
| `POST /api/auth/sign-out` | 빈 JSON 객체를 보내 현재 세션 종료 |
| `GET /api/checkpoint` | 세션에 연결된 계정의 저장 기록과 버전 조회 |
| `PUT /api/checkpoint` | 세션에 연결된 계정의 기록만 저장하고 GET과 같은 형식으로 반환 |

브라우저에서는 프런트와 같은 출처의 `/api`로 요청한다. POST·PUT은 허용한 프런트의 `Origin`이 필요하다. 가입과 로그인에 성공하면 브라우저가 HttpOnly 세션 쿠키를 받는다. 쿠키를 직접 읽거나 토큰을 로컬 저장소에 복사할 필요가 없다.

### AI 가이드 API

로그인된 브라우저에서 `POST /api/guide`에 JSON을 보낸다. 신뢰하는 Origin과 세션 사용자에 일치하는 `X-Player-Id`가 필요하다. 엔드포인트는 게임 상태를 변경하지 않는다.

```json
{
  "goal": "voyage", "zone": "home", "level": 1, "health": 100, "hunger": 100,
  "options": ["tree", "discover", "chest", "rock", "gold"],
  "supplies": {"wood":0, "stone":0, "leaf":0, "gold":0, "gems":0, "food":2, "blade":false, "armor":false, "boat":false}
}
```

목표는 `next`, `build`, `battle`, `voyage` 중 하나이고 장소는 `home`, `sea`, `island`, `cave` 중 하나다. 레벨은 1~20, 체력은 1~100, 포만감은 0~100이다. 재료와 장비 요약은 선택 항목이다. 후보는 [허용 목록](./src/guide.ts) 중 서로 다른 3~5개다. 서버가 응답의 한국어 설명 `advice`와 서로 다른 후보 3개 `picks`를 검사한다. 검증에 실패한 응답은 저장하지 않는다.

잘못된 입력은 400, 미인증은 401, 다른 사용자나 외부 출처는 403, 횟수 초과는 429 및 `Retry-After`로 구분한다. 503의 `guide_disabled`는 비활성 상태, `guide_unavailable`은 모델 호출 또는 결과 검증 실패다. 두 경우 모두 브라우저에서 기본 추천을 유지한다.

### AI 건축 설계 API

`POST /api/guide/blueprint`는 가이드와 같은 인증, 출처 검사, 호출 한도를 적용한다. JSON 본문은 2 KiB 이하이며 다음 형식만 허용한다.

```json
{
  "prompt": "돌 두 개 위에 황금 램프를 올린 바닷가 등대",
  "inventory": {"wood":0,"stone":2,"leaf":0,"gold":1},
  "stock": {"stone":0,"plank":0,"window":0,"roof":0,"lamp":0,"cabin":0}
}
```

요청은 앞뒤 공백을 제외한 1~160자이며 수량은 0~9999의 정수다. 모델은 최대 16개 기둥을 설계하고 서버는 층별 부품으로 변환한다. 아래는 검사를 통과한 응답의 예다.

```json
{
  "title":"해안 등대",
  "site":"coast",
  "parts":[
    {"kind":"stone","x":0,"z":0,"level":0,"turn":0},
    {"kind":"stone","x":0,"z":0,"level":1,"turn":0},
    {"kind":"lamp","x":0,"z":0,"level":2,"turn":0}
  ]
}
```

`site`는 `nearby`, `palm`, `coast` 중 하나다. `parts`는 1~32개이며 각 부품은 6×6×6 격자 내의 상대 좌표와 90도 단위의 방향(0~3)을 사용한다. [설계도 검증](./src/blueprint.ts)에서 부품이 겹치거나 지지대가 없거나 오두막 입구를 막으면 503을 반환한다. 브라우저는 실제 지형, 기존 건물, 캐릭터, 보유 재료를 대조한다. 승인한 결과만 기존 `PUT /api/checkpoint`로 저장한다. 요청 문장과 미확정 설계는 저장 데이터에 포함되지 않는다.

### 상점 API

모든 요청에 로그인 세션이 필요하다. POST와 PUT은 `X-Player-Id`에 현재 사용자 ID를 보내고 JSON 본문을 4KiB 이내로 제한한다. [주문 처리 코드](./src/shop.ts)는 현재 세션에 속한 주문만 조회하고 수정한다.

| 요청 | 본문 | 동작 |
| --- | --- | --- |
| `GET /api/shop` | 없음 | `enabled`, `product`, `owned`, `equipped`, 최근 주문 최대 10건인 `orders` 반환 |
| `POST /api/shop/orders` | `{"productId":"aurora"}` | 201 응답으로 주문번호, 상품명, 서버가 정한 금액, SDK용 클라이언트 키와 구매자 식별자 반환 |
| `POST /api/shop/confirm` | `orderId`, `paymentKey`, 숫자 `amount` | [토스 승인 결과](./src/toss.ts)를 검증해 지급하고 자동 착용 |
| `POST /api/shop/retry` | `orderId` | 승인 확인 중인 주문의 저장된 결제 식별자로 재확인 |
| `POST /api/shop/cancel` | `orderId` | `PENDING` 상태인 게임 주문만 취소. 토스 환불 요청은 보내지 않음 |
| `PUT /api/shop/outfit` | `{"equipped":true}` 또는 `{"equipped":false}` | 보유한 탐험복 착용 또는 해제 |

세션이 없으면 401, 계정이 바뀌었거나 미보유 의상을 착용하면 403, 해당 계정에 없는 주문은 404를 반환한다. 새 주문이 기존 주문과 충돌하면 409를 반환한다. `payment_pending`이 포함된 409 또는 502 응답은 승인 결과가 정해지지 않은 상태다. 주문 내역을 먼저 조회하고 `CONFIRMING`인 경우 같은 주문으로 재확인한다. 테스트 키가 설정되지 않으면 주문·승인·재확인은 503을 반환한다.

### 섬 저장 API

처음 조회한 계정의 응답 예시

```json
{ "userId": "player-id", "checkpoint": null, "revision": 0, "savedAt": null }
```

PUT에는 조회한 `userId`를 `X-Player-Id` 헤더에, `revision`을 `X-Save-Revision` 헤더에 넣는다. 서버는 세션에서 소유자를 결정하고, 헤더로 다른 탭에서 계정이 바뀌었는지 확인한다. 저장할 때마다 `revision`이 1씩 증가하며 `savedAt`에 UTC 시각이 ISO 8601 문자열로 기록된다. 같은 버전으로 여러 탭이 동시에 저장하면 한 건만 반영된다.

| 저장 오류 | 대응 |
| --- | --- |
| 400 | 요청 본문과 버전 형식 확인 |
| 401 | 세션이 없거나 만료된 상태이므로 다시 로그인 |
| 403 | 다른 탭에서 전환한 계정인지 확인하고 프런트 주소 점검 |
| 409 | 다른 저장이 먼저 반영된 상태이므로 최신 저장을 다시 불러오기 |
| 413 | JSON 본문을 32KiB 이내로 축소 |
| 503 | DB 연결을 확인한 뒤 저장 상태를 다시 조회 |

PUT 본문 예시

```json
{
  "x": 2.25,
  "z": -3,
  "yaw": 0.5,
  "visited": ["dock", "camp"],
  "inventory": { "wood": 2, "stone": 0, "leaf": 4, "gold": 1 },
  "depleted": { "tree-1": 1800000000000, "cache-2": 1800000025000 },
  "selected": 3,
  "stock": { "stone": 2, "plank": 1, "window": 0, "roof": 0, "lamp": 0, "cabin": 0 },
  "builds": [
    { "kind": "stone", "x": 1, "z": 3, "level": 0, "turn": 0 },
    { "kind": "lamp", "x": 1, "z": 3, "level": 1, "turn": 1 }
  ],
  "adventure": {
    "elapsed": 130,
    "health": 80,
    "hunger": 70,
    "food": 1,
    "gems": 2,
    "blade": true,
    "armor": false,
    "xp": 55,
    "kills": 1,
    "opened": ["dock"],
    "claimed": ["discover"],
    "respawns": [0, 145, 0]
  },
  "voyage": {
    "car": true,
    "boat": true,
    "discovered": true,
    "cleared": false,
    "relics": 1,
    "bladeRank": 1,
    "armorRank": 0,
    "veins": [175, 0, 0],
    "bossReady": 0
  }
}
```

플레이어의 저장 좌표 `x`와 `z`는 각각 -100부터 100까지, 방향은 -1000부터 1000까지 유한한 값이다. `visited`에는 `dock`, `lighthouse`, `camp`를 중복 없이 넣는다.

| 2단계 필드 | 허용하는 값 | 최초 기본값 |
| --- | --- | --- |
| `inventory` | `wood`, `stone`, `leaf`, `gold` 각각 0~9999의 정수 | 모두 0 |
| `depleted` | `tree-`, `rock-`, `cache-` 뒤에 숫자 1~2개가 붙는 자원 ID별 재생 시각. 유닉스 시간 밀리초 단위의 양의 정수 | `{}` |
| `selected` | 0~5의 정수 | 0 |

| 3단계 필드 | 허용하는 값 | 최초 기본값 |
| --- | --- | --- |
| `stock` | `stone`, `plank`, `window`, `roof`, `lamp`, `cabin` 각각 0~9999의 정수 | 모두 0 |
| `builds` | 섬에 설치한 부품 목록, 최대 240개 | `[]` |

각 배치의 `kind`에는 `stock`의 키 중 하나를 넣는다. 격자 기준점 `x`와 `z`는 각각 -21~21, 높이 `level`은 0~5, 90도 단위 회전 `turn`은 0~3의 정수다. 같은 `x`, `z`, `level` 조합을 두 번 저장할 수 없다. 지형, 지지대, 물리적 충돌은 게임에서 검사한다.

| 4단계 `adventure` 내부 필드 | 허용하는 값 | 최초 기본값 |
| --- | --- | --- |
| `elapsed` | 게임 경과 시간(초), 0~2147483647의 정수 | 0 |
| `health` | 1~100의 정수 | 100 |
| `hunger` | 0~100의 정수 | 100 |
| `food`, `gems` | 각각 0~9999의 정수 | 각각 2, 0 |
| `blade`, `armor` | 참 또는 거짓 | 모두 `false` |
| `xp`, `kills` | 각각 0~2147483647의 정수 | 모두 0 |
| `opened` | 보물 상자를 연 장소 목록. `camp`, `dock`, `lighthouse` 중복 불가 | `[]` |
| `claimed` | 보상을 수령한 임무 목록. `discover`, `treasure`, `forge`, `hunt`, `home` 중복 불가 | `[]` |
| `respawns` | 적이 다시 나타나는 시각 3개. 게임 경과 초를 기준으로 각각 0~2147483647의 정수 | `[0,0,0]` |

| 5단계 `voyage` 내부 필드 | 허용하는 값 | 최초 기본값 |
| --- | --- | --- |
| `car`, `boat` | 차량·배 보유 여부 | 모두 `false` |
| `discovered`, `cleared` | 새 섬 발견 여부와 던전 클리어 여부 | 모두 `false` |
| `relics` | 희귀 브릭 수량, 0~9999의 정수 | 0 |
| `bladeRank`, `armorRank` | 검·갑옷 강화 단계, 각각 0~3의 정수 | 모두 0 |
| `veins` | 광맥이 다시 나타나는 시각 3개. 각각 0~2147483647의 정수 | `[0,0,0]` |
| `bossReady` | 보스가 다시 나타나는 시각. 0~2147483647의 정수 | 0 |

`veins`와 `bossReady`는 게임 경과 시간(`adventure.elapsed`, 초)을 기준으로 기록한다. 7단계 클라이언트는 위치·방향, 방문 기록, 위 네 표의 필드를 모두 전송한다. `voyage`를 전송하면 `adventure`도 필수다. 어느 쪽도 내부 필드를 일부만 갱신할 수 없다.

1~4단계 형식의 본문도 로그인과 저장 헤더가 필요하다. 각 단계까지의 필드를 모두 보내면 이후 단계의 기록은 그대로 유지된다. 저장된 값이 있으면 응답에는 전체 필드가 포함된다. 처음부터 시작하려면 시작 위치, 빈 방문 목록, 네 표의 기본값을 모두 명시한다.

## 검증

```powershell
npm.cmd --prefix backend run typecheck
npm.cmd --prefix backend run build
npm.cmd --prefix backend test
```

테스트는 임시 DB와 임의의 로컬 포트에서 회원가입, 로그인 실패, 계정 분리, 로그아웃과 만료, 동시 저장 충돌, 재시작 후 복원, 1~5단계 공용 저장 보존을 확인한다. 자원과 건축물 저장, 240개 배치 제한, 모험·항해 기록, 원거리 좌표, 비정상 요청 거부와 초기화도 검사한다. 실제 게임 데이터는 바꾸지 않는다.

[상점 테스트](./test/shop.test.ts)는 토스 API 응답을 모의한다. 잘못된 키 형식, 금액 변조, 타인 주문 접근, 동시 구매, 중복 승인, 통신 지연 후 재확인과 착용 상태 유지를 검사한다. 테스트 결제창을 직접 이용하는 절차는 [결제 안내](../PAYMENTS.md)를 참조한다.
