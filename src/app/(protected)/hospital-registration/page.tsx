import Link from "next/link";

import { HospitalRegistrationManager } from "@/features/hospital-registration/components/hospital-registration-manager";

export default function HospitalRegistrationPage() {
  return (
    <main className="min-h-screen page-ground">
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">
        <Link className="text-sm text-muted transition hover:text-accent" href="/">← 返回工作台</Link>
      </div>
      <HospitalRegistrationManager />
    </main>
  );
}
