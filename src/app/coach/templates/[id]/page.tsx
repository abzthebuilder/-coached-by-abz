import { notFound } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { coachExerciseNames } from "@/lib/coach";
import { db } from "@/lib/db";
import { deleteTemplateAction, saveTemplateAction } from "@/app/actions/coach";
import { ExerciseEditor } from "@/components/exercise-editor";
import { Card, PageHeader, BackLink } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";

export default async function TemplateEdit({ params }: { params: Promise<{ id: string }> }) {
  const coach = await requireCoach();
  const { id } = await params;
  const [t, yours] = await Promise.all([
    db.workoutTemplate.findFirst({ where: { id, coachId: coach.id }, include: { exercises: { orderBy: { order: "asc" } } } }),
    coachExerciseNames(coach.id),
  ]);
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <BackLink href="/coach/templates">Templates</BackLink>
      <PageHeader eyebrow="Template" title={t.name} />
      <Card>
        <ExerciseEditor
          action={saveTemplateAction}
          id={t.id}
          name={t.name}
          focus={t.focus}
          notes={t.notes}
          exercises={t.exercises.map(({ name, sets, reps, notes }) => ({ name, sets, reps, notes }))}
          yours={yours}
          saveLabel="Save template"
        />
      </Card>
      <form action={deleteTemplateAction} className="text-right" data-slide-back>
        <input type="hidden" name="id" value={t.id} />
        <ConfirmButton message={`Delete the template "${t.name}"? This can't be undone. Plans already given to clients aren't affected.`} className="min-h-11 text-sm text-warn">
          Delete template
        </ConfirmButton>
      </form>
    </div>
  );
}
