import { notFound } from "next/navigation";
import { AiPromptDetailPage } from "@/features/admin";

/** SCR-ADM-022 one AI prompt (FE-ADMIN-014). Prompt names are registry identifiers (letters, digits, `._-`). */
export default async function AdminAiPrompt({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(name);
  } catch {
    notFound();
  }
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(decoded)) notFound();
  return <AiPromptDetailPage name={decoded} />;
}
