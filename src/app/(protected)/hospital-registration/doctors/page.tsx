import { DoctorManager } from "@/features/hospital-registration/components/doctor-manager";

type DoctorsPageProps = {
  searchParams: Promise<{ action?: string; watch?: string }>;
};

export default async function DoctorsPage({ searchParams }: DoctorsPageProps) {
  const params = await searchParams;
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_24%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)]">
      <DoctorManager initialCreate={params.action === "new"} initialWatchFilter={params.watch === "watched" ? "watched" : "all"} />
    </main>
  );
}
