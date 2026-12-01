import type { Metadata, Viewport } from "next";
import "./globals.scss";
export const metadata: Metadata = {
  title: "레시피북 | 나만의 요리 기록",
  description: "좋아하는 요리를 한 곳에. 나만의 레시피를 보관하고 관리하세요.",
  applicationName: "레시피북"
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
