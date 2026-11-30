import { MemoryComposer } from "@/components/memories/MemoryComposer";
import { PageTitle } from "@/components/shell/PageTitle";

export const metadata = { title: "New memory" };

export default function NewMemory() {
  return (
    <>
      <PageTitle title="New memory" subtitle="A photo, a date, a few words." />
      <MemoryComposer />
    </>
  );
}
