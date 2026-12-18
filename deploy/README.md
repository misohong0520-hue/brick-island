# 브릭 아일랜드 EC2 운영

현재 운영 버전은 8단계 `20261218-1455`이다. 2026-12-18 첫 배포 버전은 `20261218-1320`이다. 7단계 [토스 테스트 상점](../PAYMENTS.md)은 `20261218-1353`으로 배포했다. [게임](https://brick.hongsik.blog/)과 [DB 상태](https://brick.hongsik.blog/api/health)는 같은 HTTPS 도메인을 쓴다.

7단계 적용 직전에 API를 중지하고 `/etc/brick-island/rollback/pre-007-20261218-1353.tar.gz`로 DB를 백업했다. 같은 디렉터리의 `auth-pre-shop.env`와 `brick-pre-shop.conf`는 직전 환경 설정과 Nginx 설정이다. 이전 릴리스로 돌아갈 때는 우선 현재 데이터를 유지한다. 백업을 복원하면 백업 이후의 게임 저장과 주문 내역이 사라지므로 DB 복원 전에는 현재 데이터도 별도로 보관한다.

| 구성 | 위치와 역할 |
| --- | --- |
| Nginx | [게임 전용 설정](./brick.hongsik.blog.conf)을 `/etc/nginx/sites-available/brick.hongsik.blog.conf`에 설치한다. Next.js 정적 파일을 제공하고 `/api/` 요청을 127.0.0.1의 4171번 포트로 전달한다. |
| 릴리스 | `/opt/brick-island/current`가 `/opt/brick-island/releases/<버전>`을 가리킨다. 웹 루트는 `frontend/out`이다. |
| API | [brick-island.service](./brick-island.service)가 전용 계정으로 Express 한 개를 실행한다. 전용 Node.js 22.24.0은 `/opt/brick-island/node`에 있다. |
| 운영 DB | `/var/lib/brick-island/data`의 PGlite 데이터는 모든 릴리스가 공유한다. 로컬 개발 데이터와 분리한다. |
| 인증 | `/etc/brick-island/auth.env`는 root만 읽을 수 있다. Google·카카오 ID와 시크릿, 운영 전용 `BETTER_AUTH_SECRET`을 보관한다. [OAuth 콜백 주소](../SOCIAL-LOGIN.md)는 운영 도메인과 일치해야 한다. |
| 테스트 상점 | 같은 `auth.env`에 `TOSS_CLIENT_KEY`와 `TOSS_SECRET_KEY`를 둔다. [토스 테스트 키 설정과 검증](../PAYMENTS.md)을 따른다. |
| TLS | Certbot 갱신용 `/var/www/brick-island-acme` 경로와 기존 갱신 후 Nginx 재로드 설정을 유지한다. |

## 상태 확인

```bash
systemctl is-active brick-island nginx
systemctl is-enabled brick-island certbot.timer
curl -fsS https://brick.hongsik.blog/api/health
curl -fsS https://brick.hongsik.blog/api/auth/providers
curl -sS -o /dev/null -w '%{http_code}\n' https://brick.hongsik.blog/payment
curl -sS -o /dev/null -w '%{http_code}\n' https://brick.hongsik.blog/api/shop
df -h /
```

정상일 때 상태 API는 `{"ok":true}`를 반환한다. 제공자 API는 키의 설정 여부를 반환한다. 실제 로그인과 섬 복원은 게임에서 확인한다. 디스크는 기존 블로그와 공유한다.

7단계의 기대 응답은 `/payment`가 200, 로그인 쿠키가 없는 `/api/shop`이 401이다. 복귀 주소를 직접 열면 일치하는 주문이 없어 경고가 표시된다. 이 두 검사는 경로와 로그인 보호만 확인한다. 결제창과 승인 여부는 게임에 로그인해 별도로 확인한다.

## 7단계 교체 시 확인할 사항

1. 새 릴리스에 `frontend/out/payment.html`과 `backend/prisma/migrations/007_shop/migration.sql`이 있는지 확인한다. 게임 전용 Nginx 설정은 `/payment`에 이 HTML을 제공하고 결제 식별자가 담긴 요청의 접근 로그를 끈다. API 프록시는 승인과 조회가 이어질 때를 위해 응답 대기 시간을 135초로 둔다.
2. 기존 `/etc/brick-island/auth.env`와 게임 전용 Nginx 설정을 비공개로 백업한다. 로그인 관련 설정을 유지하면서 같은 상점의 API 개별 연동용 테스트 키 두 항목만 추가한다. 환경 파일은 root 소유, 권한 `0600`으로 유지한다. 서비스 재시작 시 반영된다.
3. API를 중지하고 DB 전체를 백업한 뒤 새 릴리스로 교체한다. 시작할 때 `007_shop`이 기존 사용자에 연결되는 주문 테이블과 인덱스를 만든다. 서비스를 두 개 띄워 같은 데이터 폴더를 열지 않는다.
4. 아래 배포 절차대로 설정을 적용한 뒤 상태, 소셜 로그인, 저장 복원, 상점의 **테스트 결제** 표시를 확인한다. 승인 시연은 별도 테스트 계정을 쓴다. 이전 버전으로 돌아가면 릴리스 링크와 설정 파일을 함께 복원한다. 새 주문과 저장 데이터가 있으면 백업으로 덮어쓰지 않는다.

## 8단계 배포와 검증

2026-12-18 14시 57분(한국 시간)에 기존 EC2에서 API를 교체했다. Nginx 설정과 DB 스키마는 유지했다. 운영 인증에는 EC2 인스턴스 역할과 기존 Google Cloud Workload Identity Federation을 사용한다. `/opt/brick-island/identity/aws-20261218-1455.json`은 IMDSv2를 사용하는 외부 계정 설정이다. 운영 환경 파일의 `GOOGLE_APPLICATION_CREDENTIALS`가 이 파일을 가리킨다. 이후 배포할 때도 이 경로를 유지한다.

교체 직전 백업은 `/etc/brick-island/rollback/pre-008-20261218-1455/`에 있다. `data.tar.gz`는 API를 정지한 상태에서 만든 DB 백업이다. `auth.env`와 `previous`는 각각 직전 설정과 릴리스 경로다. 7단계 복귀 시에는 현재 DB를 유지하고 이전 설정과 릴리스 링크를 복구한 뒤 API를 재시작한다. 장애 대응 중 DB 백업을 덮어쓰면 배포 후 저장 내역이 사라질 수 있다.

운영 HTTPS에서 배포 파일 일치, 로그인, 설계와 추천, 비용 계산, 확정 및 재접속 후 저장 복원, 모바일 화면에서 회전과 취소를 검증했다. 별도 테스트 계정에 카페 한 채를 저장했다. 실제 결제와 소셜 로그인 인증은 실행하지 않았다. 상점은 테스트 결제 모드로 유지했다.

## 8단계 재배포 시 확인할 사항

1. [Vertex AI 운영 인증 준비](../VERTEX-AI.md)를 확인한다. EC2가 읽는 ADC 설정과 Google Cloud 프로젝트 ID가 필요하다. PC의 로그인 인증 파일은 복사하지 않는다.
2. 백엔드 잠금 파일에 `@google/genai`가 포함되어 있는지 확인하고 새 릴리스 디렉터리에서 의존성을 설치한다. DB 스키마와 Nginx 경로는 7단계와 같다.
3. AI를 켜려면 서버 환경에 `VERTEX_AI_ENABLED=true`, `GOOGLE_CLOUD_PROJECT`와 운영 ADC 구성 경로를 지정한다. 별도 프로젝트 사용량 정책을 검토한다. 꺼진 상태에서도 기본 추천과 기존 게임은 작동한다.
4. 무인증 요청으로 세션 보호를 확인한다. 아래 명령의 기대값은 401이다. 모델 호출은 발생하지 않는다. 로그인 후 실제 추천 검증에서는 테스트 계정을 사용한다.

```bash
curl -sS -o /dev/null -w '%{http_code}\n' -H 'Origin: https://brick.hongsik.blog' -H 'Content-Type: application/json' -d '{}' https://brick.hongsik.blog/api/guide
curl -sS -o /dev/null -w '%{http_code}\n' -H 'Origin: https://brick.hongsik.blog' -H 'Content-Type: application/json' -d '{}' https://brick.hongsik.blog/api/guide/blueprint
```

## 다음 버전 빌드와 교체

의존성이 설치된 프로젝트 루트에서 아래 명령으로 빌드한다. 로컬 개발용 API 연결은 기본 설정에서 유지된다.

```powershell
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
$env:BRICK_STATIC_EXPORT = '1'
try {
  npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
} finally {
  Remove-Item Env:BRICK_STATIC_EXPORT -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path .local | Out-Null
tar.exe -czf .local/brick-release.tar.gz frontend/out backend/dist backend/prisma/migrations backend/package.json backend/package-lock.json deploy/brick-island.service deploy/brick.hongsik.blog.conf
```

1. 새 버전 디렉터리에만 빌드 결과를 배치한다. 로컬 DB, 환경 파일, 키, 로그, `node_modules`는 전송하지 않는다. 새 릴리스의 `backend`에서 전용 Node를 PATH 앞에 두고 `npm ci --omit=dev --ignore-scripts --no-audit --no-fund`를 실행한다. Prisma 클라이언트는 빌드에 포함된다. 시작 시 각 단계의 SQL 파일도 필요하다.
2. Nginx 사용자가 정적 파일을 읽을 수 있고 서비스 계정이 백엔드를 읽을 수 있는지 확인한다. 이전 링크 대상을 기록하고, 스키마 변경 전에는 서비스를 중지해 운영 DB를 별도로 백업한다. 같은 DB에 두 프로세스를 실행하지 않는다.
3. `current` 링크를 새 릴리스로 교체하고 `sudo systemctl restart brick-island`를 실행한다. 서비스 정의를 바꾸면 먼저 `sudo systemctl daemon-reload`를 실행한다. Nginx 변경 시 해당 사이트 설정을 백업하고 `sudo nginx -t && sudo systemctl reload nginx`로 적용한다.
4. 상태 확인 후 게임 초기 화면, 로그인, 저장 복원을 점검한다. 실패하면 DB 호환성을 확인하고 링크를 이전 릴리스로 되돌려 API를 재시작한다. DB 복원 전에 새 저장 기록이 있는지 확인한다.

첫 배포 전 HTTPS 준비 화면의 Nginx 설정은 `/etc/brick-island/rollback/https-ready.conf`에 보관한다. 이 설정을 복원하면 게임과 API의 외부 접속이 중단된다. 운영 DB와 인증 파일은 유지한다.
