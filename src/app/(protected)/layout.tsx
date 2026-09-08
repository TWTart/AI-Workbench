import { notFound, redirect } from "next/navigation";

import { OwnerAccessError, requireOwner } from "@/lib/auth/owner";
import { WorkbenchShell } from "@/components/layout/workbench-shell";

type ProtectedLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default async function ProtectedLayout({ children }: ProtectedLayoutProps) {
  try {
    await requireOwner();
  } catch (error) {
    if (error instanceof OwnerAccessError) {
      if (error.status === "unauthenticated") {
        redirect("/login");
      }

      notFound();
    }

    // Authentication infrastructure failures must never render private children.
    throw error;
  }

  return <WorkbenchShell>{children}</WorkbenchShell>;
}
