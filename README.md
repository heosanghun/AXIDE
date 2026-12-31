# AXIDE Inc. (주식회사 액사이드) — Cogni-OS 공식 홈페이지

> **“도면은 공장 밖으로 나가지 않고, 부품은 여권을 들고 올라옵니다.”**  
> **Sovereign Air-Gapped AI Operating System (`Cogni-OS`) & Cryptographic Supply-Chain Verification (`Part Passport v1.0`)**

본 저장소는 **주식회사 액사이드(AXIDE Inc.)**의 소버린 에어갭 AI 운영체제 **Cogni-OS**, 2D→3D 도면 복원 엔진 **CogniCraft**, 자동 인수시험 성적서 **ATP v1.0**, 그리고 방산·제조 공급망 암호학 증명 프로토콜 **부품 여권(Part Passport)**의 공식 웹사이트 소스 코드입니다.

## 주요 페이지 구성

- `index.html` — Cogni-OS 메인 홈페이지 (그라디언트 에디션). 첫 화면 입력창은 방문자가 쓰는 AI 채팅과 그림 만들기다. 화면은 `assets/js/home-chat.js`, 서버는 `functions/api/chat.js`, AI 연결과 답변 규칙은 `functions/lib/aria.js`(음성 안내 `functions/api/gemini.js`도 함께 씀). Cloudflare Workers AI(`AI` 연결)를 먼저 쓰고 안 되면 구글 Gemini를 쓴다. 엔비디아 무료 키는 내부 시험 전용이라 여기에 쓰지 않는다. 하루 한도: 답 200번, 그림 25장(한 사람 4장)
- `index-v2.html` — 방산·에어갭 에디션 (비디오 히어로 & 헤더 v2)
- `about.html` — 주식회사 액사이드(AXIDE Inc.) 기업 소개, 5개년 재무 로드맵, 리더십 & 기술자문단
- `service.html` — Cogni-OS 8대 핵심 솔루션 & 3대 하드웨어/S/W 패키지 (`Sovereign Rack` / `Field Vault` / `Cogni-OS S/W`)
- `service-single.html` — 부품 여권(Part Passport v1.0) & SHA-256 해시 체인 · YubiKey Ed25519 아키텍처 상세
- `work.html` — 실증 레퍼런스 (아주산업 1호 정식 공급계약 1.1억 원, 방산 부품 여권 파일럿, 로보티즈 OMY-F3M 측정 루프)
- `work-single.html` — 아주산업 1호 공급계약(`CogniBoard v0.16.2`) & `도면 296` 2D→3D 솔리드 복원 상세 케이스 스터디
- `blog-standard.html` / `blog-two-columns.html` / `blog-three-columns.html` — 기술 백서 및 벤치마크 아카이브
- `blog-single.html` — 2026.12.10 방위산업기술 보호법 시행 및 Part Passport v1.0 암호학 아키텍처 백서
- `contact.html` — 6주 파일럿 및 오프라인 현장 데모 시연 신청
- `404.html` — 에어갭 보안 구역 안내
- `ai-lab.html` — AI 시험실(내부용). 엔비디아 무료 엔드포인트를 내부에서 시험하는 잠긴 페이지. 메뉴에는 없고 주소를 직접 열어야 한다. 서버 기능은 `functions/api/lab.js`이고, Cloudflare Pages 비밀 변수 `NVIDIA_API_KEY`와 `LAB_PASSWORD`(숫자판으로 누르는 번호, 숫자만 6~20자리)가 모두 있어야 열린다. 그림은 Cloudflare Workers AI가 만들며, Pages 설정의 Bindings에 `AI`라는 이름의 Workers AI 연결이 있어야 한다(하루 45장 제한). 엔비디아 약관상 내부 시험·평가에만 쓸 수 있으므로 잠금을 풀어 공개하지 않는다.
- `bio-research.html` / `finance.html` — 홈페이지는 정밀가공·방산만 다루므로 메뉴에서 뺐다. `_redirects`가 이 주소를 별도 사이트(axide-bio, axide-finance)로 넘기고, 두 사이트 링크는 모든 페이지 맨 아래 줄에만 둔다.
