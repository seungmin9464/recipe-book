import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "레시피북", description: "나만의 요리 레시피를 모으고 기록하세요." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ko"><body>{children}</body></html>; }
