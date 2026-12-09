import { EntryCard, EntryLayout } from "@/components/entry-layout";
import { AuthFields } from "@/components/screen";

export function RegisterLoading() {
  return (
    <EntryLayout>
      <EntryCard
        eyebrow="Welcome"
        title="Create the workspace"
        lede="This account owns the workspace."
      >
        <AuthFields count={4} label="Loading the form" />
      </EntryCard>
    </EntryLayout>
  );
}
