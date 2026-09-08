import { HospitalDetailManager } from "@/features/hospital-registration/components/hospital-detail-manager";

type HospitalDetailPageProps = {
  params: Promise<{ hospitalId: string }>;
};

export default async function HospitalDetailPage({ params }: HospitalDetailPageProps) {
  const { hospitalId } = await params;
  return (
    <main className="min-h-screen page-ground">
      <HospitalDetailManager hospitalId={hospitalId} />
    </main>
  );
}
