import { DoctorManager } from "@/features/hospital-registration/components/doctor-manager";

type DoctorsPageProps = {
  searchParams: Promise<{ action?: string; watch?: string }>;
};

export default async function DoctorsPage({ searchParams }: DoctorsPageProps) {
  const params = await searchParams;
  return (
    <main className="min-h-screen page-ground">
      <DoctorManager initialCreate={params.action === "new"} initialWatchFilter={params.watch === "watched" ? "watched" : "all"} />
    </main>
  );
}
