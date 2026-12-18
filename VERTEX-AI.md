# 루미의 AI 건축 설계와 탐험 가이드

[게임 실행](http://127.0.0.1:3171/) · [PC 화면](./guide.png) · [모바일 화면](./guide-mobile.png) · [서버 API](./backend/README.md)

## 무엇을 할 수 있나요?

본섬에서 **G → AI 건축 설계** 또는 **B → AI 건축 설계**로 [설계실](./design-request.png)을 엽니다. 로그인한 상태에서 “야자수 옆에 창문과 테라스가 있는 작은 카페를 지어 줘”처럼 입력하면, 루미가 게임 부품을 조합해 [3D 미리보기](./design-preview.png)를 만듭니다. 요청마다 모델은 부품 종류, 쌓는 순서, 방향과 상대 위치를 정합니다. 게임은 모델에게 실제 섬을 변경할 권한을 주지 않습니다.

1. **설계도 만들기**를 누르면 서버가 최대 160자의 요청과 보유 재료 및 부품 수량을 모델에 전송합니다. 개인정보를 요청에 쓰지 마세요.
2. [서버](./backend/src/blueprint.ts)가 기둥별 설계를 부품으로 변환하고 [게임](./frontend/src/game/blueprint.ts)이 다시 검사합니다. 설계는 한 변이 6칸인 격자, 최대 6단, 부품 32개, 완성형 오두막 1개 이내입니다. 겹치거나 지지대가 없거나 입구를 막는 부품은 거부합니다.
3. 캐릭터 주변에서 평지와 빈 공간을 찾습니다. 야자수 근처나 해변은 주변에 여유 공간이 있을 때 우선 선택합니다. 화면을 눌러 위치를 조정하고 **R**로 회전합니다. 배치가 불가능하면 이유가 표시됩니다.
4. 미리보기에서 재료가 모자라면 [빨간 재료](./design-mobile.png)를 눌러 지도에서 찾으세요. 설계실에서 **미리보기 다시 열기**를 누르면 이전 설계를 AI 호출 없이 새 위치에서 확인할 수 있습니다. 설계도 한 장만 탭 메모리에 유지합니다. 새로고침 또는 계정 전환 시 사라지며 확정한 건물은 게임 기록에 남습니다.
5. **건축 확정**을 누르면 그 시점의 지형, 건축 가능 거리, 240개 부품 한도, 보관함과 재료를 다시 확인합니다. 보관 부품을 먼저 사용하고 부족한 부품만 제작합니다. 하나라도 놓을 수 없으면 전체 설치가 취소되고 재료도 그대로 유지됩니다.

**G** 또는 **AI 가이드**로 열고 모험, 건축, 전투, 원정 중 하나를 고릅니다. 예를 들어 보트가 없을 때는 보유한 목재와 야자잎을 제작법과 대조해 더 모아야 할 수량을 보여 줍니다. 활동을 누르면 채집 위치를 지도에서 확인하거나 관련 메뉴를 열 수 있습니다. 원래 하던 탐험으로 돌아가려면 닫기 또는 Esc를 누르세요.

게스트와 AI가 꺼진 환경에서도 기본 추천이 작동합니다. 로그인한 플레이어가 **AI 추천 받기**를 누르면 Express가 Google Cloud Vertex AI에 요청합니다. 모델은 가능한 활동 중 세 가지를 선택하고 첫 번째 추천의 이유를 한국어로 설명합니다. 실제 행동, 제작, 전투, 보상 수령은 플레이어가 직접 합니다.

## 이 PC와 새 PC의 설정

이 PC에서는 기존 Google Cloud 프로젝트와 애플리케이션 기본 인증(ADC)을 사용해 모델 응답을 확인했습니다. **추가 키 발급이나 인증 파일 업로드가 필요하지 않습니다.** Google 로그인에 사용하는 OAuth 클라이언트와 Vertex AI 인증은 별개입니다.

새 개발 환경을 준비하는 경우에만 아래 항목을 확인하세요.

1. 결제가 연결된 Google Cloud 프로젝트에서 [Vertex AI API](https://console.cloud.google.com/apis/library/aiplatform.googleapis.com)를 사용 설정합니다.
2. 호출하는 사용자 또는 서비스 계정에 모델 추론 권한 `aiplatform.endpoints.predict`가 필요합니다. [Google Cloud 권한 안내](https://docs.cloud.google.com/gemini/platform/models/access-control)에서 `roles/aiplatform.user` 등 프로젝트에 적합한 역할을 검토하세요.
3. 기존 ADC가 없다면 [로컬 인증 안내](https://cloud.google.com/docs/authentication/set-up-adc-local-dev-environment)에 따라 Google Cloud CLI에서 `gcloud auth application-default login`을 실행합니다. 서비스 계정 가장을 사용하는 기존 환경은 해당 구성을 유지하세요.
4. `backend/.env`에 아래 두 줄을 추가합니다. 기존 계정과 결제 설정을 유지하세요. 프로젝트 이름이나 프로젝트 번호 대신 프로젝트 ID를 사용합니다.

   ```dotenv
   VERTEX_AI_ENABLED=true
   GOOGLE_CLOUD_PROJECT=your-project-id
   ```

5. 프로젝트 루트에서 의존성을 처음 설치할 때는 `npm.cmd run setup`, 이후에는 `npm.cmd run dev`를 실행합니다. 환경 변수 변경 후에는 백엔드를 다시 시작하세요. `VERTEX_AI_ENABLED=false`로 끄면 실제 호출 없이 기본 추천만 이용할 수 있습니다.

## 모델과 사용량

설계와 추천 모두 [Gemini 3.8 Flash](https://docs.cloud.google.com/gemini/platform/models/gemini/3-8-flash)를 사용합니다. [Google Gen AI SDK](https://docs.cloud.google.com/gemini/platform/models/sdks)로 Vertex AI의 `global` 엔드포인트에 연결합니다. 모델 ID는 [서버 연동 코드](./backend/src/vertex.ts)에서 `gemini-3.8-flash`로 고정했습니다.

- 로그인, 메뉴 열기, 목표 전환에는 AI 호출이 없습니다. 추천 요청의 실제 비용은 [Google Cloud 가격표](https://cloud.google.com/vertex-ai/generative-ai/pricing)와 프로젝트의 결제 내역을 확인하세요.
- 설계와 추천을 합쳐 플레이어별 60초에 4회, 서버 전체 24시간에 100회까지 새 생성을 허용합니다. 실패한 시도도 포함합니다. 같은 플레이어의 동일 요청은 5분간 결과를 공유하며 동시 요청을 합칩니다. SDK 자동 재시도는 끕니다.
- 이 제한과 추천 캐시는 서버 프로세스의 메모리에만 유지됩니다. 재시작 시 초기화되며 서버 여러 대에서는 각각 적용됩니다. 프로젝트의 청구 한도를 보장하지 않습니다.
- 탐험 추천은 목표, 지역 구분, 레벨, 체력, 포만감, 재료와 장비 요약, 허용된 활동 목록을 전송합니다. 설계는 입력한 문장과 재료·부품별 수량만 전송합니다. 게임에서 이메일, 닉네임, 사용자 ID, 인증 정보, 결제 기록, 전체 세이브 및 정확한 섬 좌표를 자동으로 첨부하지 않습니다.
- [구조화된 출력](https://docs.cloud.google.com/gemini/platform/models/capabilities/control-generated-output)을 사용합니다. 추천은 [게임 추천 규칙](./frontend/src/game/guidePlan.ts)이 제시한 후보로 제한합니다. 설계는 [지정한 부품 목록](./backend/src/building.ts)과 격자 안에서만 가능합니다.

## 테스트

개발 서버 실행 후 프로젝트 루트의 별도 터미널에서 실행합니다. 기본 테스트는 모델 응답을 모의하므로 Google Cloud 인증이 필요 없습니다.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd --prefix frontend run test:browser -- tests/account.spec.ts -g Lumi
npm.cmd --prefix frontend run test:browser -- tests/blueprint.spec.ts
```

실제 모델을 호출하려면 비용이 발생한다는 점을 확인한 뒤, 새 PowerShell 터미널에서 다음 명령을 실행하세요. 테스트용 임시 계정과 메모리 DB를 사용합니다. `GOOGLE_CLOUD_PROJECT`에는 이 환경의 프로젝트 ID를 넣으세요.

```powershell
$env:GOOGLE_CLOUD_PROJECT='your-project-id'
$env:BRICK_TEST_VERTEX='1'
try {
  npm.cmd --prefix frontend run test:browser -- tests/account.spec.ts -g Lumi
} finally {
  Remove-Item -LiteralPath Env:BRICK_TEST_VERTEX
}
```

위 설정은 탐험 추천에 실제 모델을 사용합니다. 건축 설계에만 실제 모델을 쓰려면 위 명령에서 두 곳의 `BRICK_TEST_VERTEX`를 `BRICK_TEST_BLUEPRINT`로 바꾸고 `-g 'Lumi blueprint'`로 실행합니다. 임시 계정에서 야자수 카페를 요청하고, 미리보기 단계에 재료가 보존되는지와 승인 후 서버에 모든 부품이 저장되는지를 검사합니다. 실제 모델의 설계와 추천 결과는 매번 달라질 수 있습니다.

## AWS 운영 환경

[운영 게임](https://brick.hongsik.blog/)은 8단계 버전으로 배포했다. 기존 EC2 역할, Google Cloud의 AWS 공급자와 서비스 계정을 연결했다. [공식 AWS 연동 절차](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-clouds)에 따라 `--aws --enable-imdsv2`로 외부 계정 설정 파일을 생성했다. 운영 설정 경로와 복구 절차는 [EC2 운영 문서](./deploy/README.md)에 있다.

로컬 설정은 EC2에 자동 전달되지 않습니다. 다른 인스턴스로 옮길 경우 AWS 계정 ID와 인스턴스 역할이 공급자 조건과 일치하는지, 해당 역할에서 Google Cloud 서비스 계정을 사용할 수 있는지 확인합니다.

서버에서만 읽을 수 있는 위치에 ADC용 외부 계정 구성 파일을 두고 `/etc/brick-island/auth.env`에 `GOOGLE_APPLICATION_CREDENTIALS`로 해당 파일의 경로와 위 두 환경 변수를 지정합니다. PC의 개인 ADC 파일이나 서비스 계정 비밀키를 채팅 또는 Git으로 전달하지 마세요. [배포 절차](./deploy/README.md)에 따라 서버 의존성을 설치하고 재시작합니다. 기존 `/api/` 프록시를 사용하며 DB 스키마 변경은 없습니다.
