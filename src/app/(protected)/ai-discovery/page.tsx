import type { Metadata } from "next";
import Link from "next/link";

import { AiDiscoveryCenter } from "@/features/ai-discovery-center/components/ai-discovery-center";

export const metadata: Metadata = {
  title: "AI 发现中心 | AI 工作台",
  description: "按类别查看已发布的 GitHub AI 开源项目 Top 10",
};

export default function AiDiscoveryPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_82%_-10%,_rgba(109,40,217,.28)_0%,_transparent_32%),radial-gradient(circle_at_10%_48%,_rgba(8,145,178,.08)_0%,_transparent_30%),linear-gradient(155deg,_#09090b_0%,_#0b1020_48%,_#09090b_100%)]">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.018)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <div className="relative mx-auto max-w-[1480px] px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 transition hover:text-violet-300" href="/">
          <span aria-hidden="true">←</span> 返回工作台
        </Link>
      </div>
      <div className="relative">
        <AiDiscoveryCenter />
      </div>
    </main>
  );
}
