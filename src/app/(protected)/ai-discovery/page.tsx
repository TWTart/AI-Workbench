import type { Metadata } from "next";
import Link from "next/link";

import { AiDiscoveryCenter } from "@/features/ai-discovery-center/components/ai-discovery-center";

export const metadata: Metadata = {
  title: "AI 发现中心 | AI 工作台",
  description: "按类别查看已发布的 GitHub AI 开源项目 Top 10",
};

export default function AiDiscoveryPage() {
  return (
    <main className="relative min-h-screen overflow-hidden page-ground">
      <div className="relative mx-auto max-w-[1480px] px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="inline-flex items-center gap-2 text-xs font-medium text-muted transition hover:text-accent" href="/">
          <span aria-hidden="true">←</span> 返回工作台
        </Link>
      </div>
      <div className="relative">
        <AiDiscoveryCenter />
      </div>
    </main>
  );
}
