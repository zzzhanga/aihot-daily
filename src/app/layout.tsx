import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      "https://aihot-daily-20260715.ali03113141391.chatgpt.site",
  ),
  title: {
    default: "AI 日知社｜三层 AI 信息雷达",
    template: "%s｜AI 日知社",
  },
  description: "AI HOT 精选、一手官方信号与科技媒体观察，分层呈现每日值得关注的 AI 动态。",
  openGraph: {
    type: "website",
    locale: "zh_CN",
    title: "AI 日知社｜三层 AI 信息雷达",
    description: "AI HOT 精选、一手官方信号与科技媒体观察。",
    images: [{ url: "/og.png", width: 1734, height: 907, alt: "AI 日知社三层信息雷达" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI 日知社｜三层 AI 信息雷达",
    description: "AI HOT 精选、一手官方信号与科技媒体观察。",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f3efe5",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
