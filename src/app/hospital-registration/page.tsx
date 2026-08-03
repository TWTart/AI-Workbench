import Link from "next/link";

import { HospitalRegistrationManager } from "@/features/hospital-registration/components/hospital-registration-manager";

export default function HospitalRegistrationPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_24%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)]">
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="text-sm text-zinc-500 transition hover:text-cyan-300" href="/">← 返回工作台</Link>
      </div>
      <HospitalRegistrationManager />
    </main>
  );
}
