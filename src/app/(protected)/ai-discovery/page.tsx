import type { Metadata } from "next";
import Link from "next/link";

import { AiDiscoveryCenter } from "@/features/ai-discovery-center/components/ai-discovery-center";

export const metadata: Metadata = {
  title: "AI 发现中心 | AI 工作台",
  description: "每日发现值得关注的 GitHub AI 开源项目",
};

export default function AiDiscoveryPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#4c1d95_0%,_transparent_26%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)]">
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="text-sm text-zinc-500 transition hover:text-violet-300" href="/">← 返回工作台</Link>
      </div>
      <AiDiscoveryCenter />
    </main>
  );
}
