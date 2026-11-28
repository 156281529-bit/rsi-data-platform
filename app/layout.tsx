import type { Metadata } from "next";
import "./globals.css";
import { ReduxProvider } from "../src/store/Provider";

export const metadata: Metadata = {
  title: "RSI-Flow 流程画布",
  description: "RSI-Flow 本地流程编排",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <ReduxProvider>{children}</ReduxProvider>
      </body>
    </html>
  );
}

