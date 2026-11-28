import { Suspense } from "react";
import Link from "next/link";
import LoginWrapper from "@/src/xpages/Login/wrapper";

export default function Login() {
  return (
    <>
      <nav className="p-4"><Link href="/cases">EvoAgentBench 十条案例</Link></nav>
      <Suspense fallback={null}>
        <LoginWrapper />
      </Suspense>
    </>
  );
}
