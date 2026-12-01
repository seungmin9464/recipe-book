import { auth, configured } from "./firebase";
import { signInWithCustomToken } from "firebase/auth";
type KakaoMessage = { type: "RECIPE_BOOK_KAKAO_AUTH"; token?: string; error?: string };
export async function kakaoLogin(): Promise<void> {
  if (!configured()) throw new Error("Firebase 웹 앱 설정이 필요합니다.");
  const worker = process.env.NEXT_PUBLIC_WORKER_URL;
  if (!worker) throw new Error("Cloudflare Worker 주소가 설정되지 않았습니다.");
  const origin = new URL(worker).origin;
  const popup = window.open(origin + "/auth/kakao/start", "recipeBookKakao", "width=500,height=720");
  if (!popup) throw new Error("팝업이 차단됐습니다. 브라우저에서 팝업을 허용해주세요.");
  await new Promise<void>((resolve, reject) => {
    let finished = false;
    const cleanup = () => {
      window.removeEventListener("message", receive);
      window.clearInterval(watcher);
      window.clearTimeout(timeout);
    };
    const finish = (err?: Error) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (err) reject(err);
      else resolve();
    };
    const receive = async (event: MessageEvent<unknown>) => {
      if (event.origin !== origin || event.source !== popup) return;
      const data = event.data as Partial<KakaoMessage> | null;
      if (!data || data.type !== "RECIPE_BOOK_KAKAO_AUTH") return;
      try {
        if (data.error) throw new Error(data.error);
        if (!data.token) throw new Error("인증 토큰이 없습니다.");
        await signInWithCustomToken(auth(), data.token);
        popup.close();
        finish();
      } catch (error) {
        popup.close();
        finish(error instanceof Error ? error : new Error("로그인에 실패했습니다."));
      }
    };
    window.addEventListener("message", receive);
    const watcher = window.setInterval(() => {
      if (popup.closed) finish(new Error("카카오 로그인이 취소되었습니다."));
    }, 500);
    const timeout = window.setTimeout(() => { popup.close(); finish(new Error("로그인 시간이 초과되었습니다.")); }, 120000);
  });
}
