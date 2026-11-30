import { PlanForm } from "@/components/plans/PlanForm";
import { PageTitle } from "@/components/shell/PageTitle";

export const metadata = { title: "New plan" };

export default function NewPlan() {
  return (
    <>
      <PageTitle title="Make a plan" subtitle="They'll get a notification and a countdown." />
      <PlanForm />
    </>
  );
}
