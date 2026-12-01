"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithCustomToken } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
export default function CallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("카카오 로그인 확인 중...");
  useEffect(() => {
    let active = true;
    async function handle() {
      // Callback token is kept in URL fragment, never sent in HTTP requests.
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const token = fragment.get("token");
      const error = fragment.get("error");
      window.history.replaceState(null, "", window.location.pathname);
      if (error || !token) { setMessage(error ? "카카오 로그인이 취소되었거나 실패했습니다." : "로그인 정보가 없습니다."); return; }
      try {
        await signInWithCustomToken(getFirebaseAuth(), token);
        if (active) { setMessage("로그인 성공!"); router.replace("/"); }
      } catch { if (active) setMessage("Firebase 로그인에 실패했습니다. 설정을 확인해주세요."); }
    }
    void handle();
    return () => { active = false; };
  }, [router]);
  return <main className="auth-callback"><div className="spinner" aria-hidden="true" /><p>{message}</p><a href="/recipe-book/">레시피북으로 돌아가기</a></main>;
}
