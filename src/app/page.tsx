import ExperienceShell from "@/components/public/ExperienceShell";
import { loadPublicConfig } from "@/lib/public-config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialConfig = await loadPublicConfig();
  return <ExperienceShell initialConfig={initialConfig} />;
}
