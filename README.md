# 레시피북 (Recipe Book)

Next.js App Router · TypeScript · React Icons · Firebase Firestore · 카카오 OAuth · Cloudflare Workers

## 화면
2.3초 솥/김 애니메이션 스플래시, 카카오 로그인, 레시피 목록/검색/카테고리/즐겨찾기, 상세(재료/인분 조절/만드는 법/메모), 등록/수정/삭제.

**현재 범위:** 레시피 URL은 원본 링크를 저장하는 용도입니다. 네이버 블로그의 레시피를 자동 추출하지 않으며 등록 화면에서 직접 내용을 입력합니다. 이미지도 파일 업로드가 아닌 URL 입력입니다.

## 시작
1. Node 22 설치, `npm install`
2. `.env.example`을 `.env.local`로 복사
3. Firebase 콘솔 > 프로젝트 설정 > 웹 앱 SDK에서 `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_APP_ID`를 입력
4. `npm run dev` (로컬 확인), `npm run lint`, `npm run build`
5. Firebase Firestore 생성, `firestore.rules`를 Firestore 규칙에 적용하고 게시

## Cloudflare Worker 설정
기존 `recipe-book-auth` Worker에 `worker/src/index.ts`의 내용을 배포합니다.

기존 변수:
- `KAKAO_REST_API_KEY` (Secret)
- `KAKAO_CLIENT_SECRET` (Secret)
- `KAKAO_REDIRECT_URI` = `https://recipe-book-auth.backseung5013.workers.dev/auth/kakao/callback`

추가 변수:
- `APP_ORIGIN` = `https://seungmin9464.github.io/recipe-book`
- `FIREBASE_PROJECT_ID` = `recipe-book-7ec2b`
- `FIREBASE_SERVICE_ACCOUNT_EMAIL` = Firebase 서비스 계정 이메일
- `FIREBASE_PRIVATE_KEY` = Firebase 서비스 계정 RSA 개인 키 (**Secret**)

개인 키를 GitHub, Next.js 공개 환경 변수, 웹 클라이언트에 절대 넣지 마세요. Firebase Admin SDK를 사용할 수 있는 최소 권한 전용 서비스 계정을 권장합니다. Google Cloud/Firebase 실제 콘솔에서 서비스 계정 권한과 인증 설정을 확인해야 합니다. 카카오 개발자 콘솔에 등록된 리다이렉트 URI는 `KAKAO_REDIRECT_URI`와 정확히 동일해야 합니다.

Worker는 OAuth state 쿠키를 검증하며, Firebase Custom Token을 URL fragment로 전달하여 웹에서 즉시 제거합니다. 실서비스 보안 강화 시 한 번만 사용할 수 있는 서버 측 교환 코드 방식으로 교체하는 것이 좋습니다.

## GitHub Pages 배포
- 저장소: `seungmin9464/recipe-book`
- 정적 내보내기: `output: "export"`, `basePath: "/recipe-book"`
- GitHub Settings > Pages > Source: GitHub Actions
- GitHub Settings > Secrets and variables > Actions에 `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_APP_ID` 추가
- `main` 브랜치에 병합/푸시하면 Actions가 배포
- 배포 예정 주소: https://seungmin9464.github.io/recipe-book/

## 제한 및 검증
Cloudflare/Firebase 키가 없으면 로그인되지 않습니다. Firebase 보안 규칙은 자동 배포하지 않습니다. 레시피 데이터는 로그인한 사용자의 UID별로만 저장합니다. 네트워크/실제 OAuth/실제 GitHub Actions 배포 테스트는 별도 확인이 필요합니다.
