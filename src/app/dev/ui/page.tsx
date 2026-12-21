import { notFound } from "next/navigation";
import { ComponentGallery } from "@/features/dev/ComponentGallery";

/** Design-system gallery — development builds only (roadmap Phase 0). */
export default function DevUiPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ComponentGallery />;
}
