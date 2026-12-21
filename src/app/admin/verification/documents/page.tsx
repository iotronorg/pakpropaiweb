import { Suspense } from "react";
import { DocumentsPage } from "@/features/admin";

/** SCR-ADM-014 Documents read by OCR (FE-ADMIN-013). */
export default function AdminVerificationDocuments() {
  return (
    <Suspense>
      <DocumentsPage />
    </Suspense>
  );
}
