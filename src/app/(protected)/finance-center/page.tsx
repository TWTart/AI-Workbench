import type { Metadata } from "next";
import Link from "next/link";

import { FinanceCenter } from "@/features/finance-center/components/finance-center";

export const metadata: Metadata = {
  title: "金融中心 | AI 工作台",
  description: "查看美元兑人民币等常用金融参考信息",
};

export default function FinanceCenterPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_25%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)]">
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="text-sm text-zinc-500 transition hover:text-cyan-300" href="/">← 返回工作台</Link>
      </div>
      <FinanceCenter />
    </main>
  );
}
