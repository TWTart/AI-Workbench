import { HospitalDetailManager } from "@/features/hospital-registration/components/hospital-detail-manager";

type HospitalDetailPageProps = {
  params: Promise<{ hospitalId: string }>;
};

export default async function HospitalDetailPage({ params }: HospitalDetailPageProps) {
  const { hospitalId } = await params;
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#164e63_0%,_transparent_24%),linear-gradient(145deg,_#09090b_0%,_#111827_100%)]">
      <HospitalDetailManager hospitalId={hospitalId} />
    </main>
  );
}
