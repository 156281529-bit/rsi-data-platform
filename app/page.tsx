import { Suspense } from "react";
import Link from "next/link";
import LoginWrapper from "@/src/xpages/Login/wrapper";

export default function Login() {
  return (
    <>
      <nav className="flex flex-wrap gap-4 p-4">
        <Link href="/cases">EvoAgentBench 十条案例</Link>
        <Link href="/week5">LLM 编排对照</Link>
      </nav>
      <Suspense fallback={null}>
        <LoginWrapper />
      </Suspense>
    </>
  );
}
