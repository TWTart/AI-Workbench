/**
 * All workbench modules expose this small, framework-agnostic contract.
 * A new module owns its own UI, domain types and data access; the shell only
 * needs this metadata to place it on the dashboard and navigation.
 */
export type ModuleManifest = {
  id: string;
  name: string;
  description: string;
  href: string;
  status: "active" | "coming-soon";
};
