"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveImpactStory } from "@/app/actions/reporting";
import { istToday } from "@/lib/format";
import { spocLabel, type Spoc } from "@/lib/reporting-shared";
import type { ImpactStory } from "@/lib/reporting";

// Add / edit an impact story (CA report, section 3). After saving, a new-story
// form clears itself, the panel closes, and an ?edit= link is dropped.
export default function ImpactStoryForm({ story, spocs, projects, people }: { story?: ImpactStory; spocs: Spoc[]; projects: { id: string; name: string }[]; people: { id: string; name: string }[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState(false);
  const f = "field field-sm text-[13px]";
  const area = (name: keyof ImpactStory, label: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] text-ink3">{label}</span>
      <textarea name={name} rows={2} defaultValue={(story?.[name] as string) || ""} className={`${f} min-h-[56px] py-2`} />
    </label>
  );
  return (
    <form
      ref={formRef}
      action={async (fd) => {
        setSaving(true);
        await saveImpactStory(fd);
        setSaving(false);
        // Done: clear a new-story form, close the panel, and drop ?edit= from the URL.
        if (!story) formRef.current?.reset();
        const det = formRef.current?.closest("details");
        if (det) det.open = false;
        const url = new URL(window.location.href);
        if (url.searchParams.has("edit")) {
          url.searchParams.delete("edit");
          url.hash = "";
          router.replace(url.pathname + url.search, { scroll: false });
        }
        router.refresh();
      }}
      className="flex flex-col gap-2.5"
    >
      {story && <input type="hidden" name="storyId" value={story.id} />}
      <div className="grid gap-2.5 sm:grid-cols-[1fr_150px]">
        <input name="title" required defaultValue={story?.title || ""} placeholder="Story title, e.g. Cut dead stock in batch add-ons" className={`${f} h-9`} />
        <label className="flex items-center gap-2 text-[12px] text-ink3">
          Story date
          <input type="date" name="story_date" defaultValue={story?.story_date || istToday()} className={`${f} h-9`} />
        </label>
      </div>
      {area("insight", "Insight shared by CA")}
      {area("suggested_action", "Suggested action")}
      <div className="grid gap-2.5 sm:grid-cols-[1fr_150px]">
        {area("business_action", "Action plan the business executed")}
        <label className="flex flex-col gap-1">
          <span className="text-[12px] text-ink3">Executed on</span>
          <input type="date" name="action_date" defaultValue={story?.action_date || ""} className={`${f} h-9`} />
        </label>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-4">
        <input name="metric" defaultValue={story?.metric || ""} placeholder="Metric (e.g. dead stock ₹)" className={`${f} h-9`} />
        <input name="before_value" defaultValue={story?.before_value || ""} placeholder="Before" className={`${f} h-9`} />
        <input name="after_value" defaultValue={story?.after_value || ""} placeholder="After" className={`${f} h-9`} />
        <input name="delta" defaultValue={story?.delta || ""} placeholder="Delta / impact" className={`${f} h-9`} />
      </div>
      {area("post_analysis", "Post-execution delta analysis")}
      <div className="flex flex-col gap-1">
        <span className="text-[12px] text-ink3">CA team credited</span>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-1.5 text-[12.5px] text-ink2">
              <input type="checkbox" name="personIds" value={p.id} defaultChecked={(story?.person_ids || []).includes(p.id)} />
              {p.name}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <select name="spoc_id" defaultValue={story?.spoc_id || ""} className={`${f} h-9 py-0`}>
          <option value="">Business SPOC…</option>
          {spocs.map((s) => (
            <option key={s.id} value={s.id}>
              {spocLabel(s)}
            </option>
          ))}
        </select>
        <select name="project_id" defaultValue={story?.project_id || ""} className={`${f} h-9 py-0`}>
          <option value="">Linked project (optional)</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn btn-pri btn-sm self-start" disabled={saving}>
        {saving ? "Saving…" : story ? "Save story" : "Add impact story"}
      </button>
    </form>
  );
}
