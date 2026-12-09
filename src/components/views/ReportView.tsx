import Link from "next/link";
import { loadReport, currentFyStart, type ImpactStory, type ReportSection } from "@/lib/reporting";
import { fyLabel, fyRange, spocLabel, type Spoc } from "@/lib/reporting-shared";
import { istToday } from "@/lib/format";
import { deleteImpactStory, saveImpactStory } from "@/app/actions/reporting";
import BulkTagger from "@/components/BulkTagger";
import ReportExport from "@/components/ReportExport";

// Dashboard -> CA report. Pick a financial year (Apr-Mar) and a month; the six
// sections are assembled from tasks, projects, people, SPOCs and impact stories
// (src/lib/reporting.ts) and can be downloaded as Excel or Word.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

function Table({ s, editHref }: { s: ReportSection; editHref?: (id: string) => string }) {
  return (
    <section className="glass flex flex-col gap-3 rounded-[24px] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-medium">{s.title}</h2>
        <span className="font-mono text-[11.5px] text-ink3">{s.rows.length} rows</span>
      </div>
      {s.note && <p className="text-[13px] text-ink2">{s.note}</p>}
      {s.rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr>
                {editHref && s.ids && <th className="border-b border-[var(--glass-line)] px-2.5 py-2" />}
                {s.columns.map((c) => (
                  <th key={c} className="eyebrow whitespace-nowrap border-b border-[var(--glass-line)] px-2.5 py-2 text-left">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r, i) => (
                <tr key={i}>
                  {editHref && s.ids?.[i] && (
                    <td className="border-b border-[var(--glass-line)] px-2.5 py-2 align-top">
                      <Link href={editHref(s.ids[i])} className="pill whitespace-nowrap">
                        Edit
                      </Link>
                    </td>
                  )}
                  {r.map((c, j) => (
                    <td key={j} className={`border-b border-[var(--glass-line)] px-2.5 py-2 align-top ${j === 0 ? "font-medium text-ink" : "text-ink2"} ${c.length > 60 ? "min-w-[220px]" : ""}`}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[13px] text-ink3">Nothing recorded for this period yet.</p>
      )}
    </section>
  );
}

function StoryForm({ story, spocs, projects, people }: { story?: ImpactStory; spocs: Spoc[]; projects: { id: string; name: string }[]; people: { id: string; name: string }[] }) {
  const f = "field field-sm text-[13px]";
  const area = (name: keyof ImpactStory, label: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] text-ink3">{label}</span>
      <textarea name={name} rows={2} defaultValue={(story?.[name] as string) || ""} className={`${f} min-h-[56px] py-2`} />
    </label>
  );
  return (
    <form action={saveImpactStory} className="flex flex-col gap-2.5">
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
      <button type="submit" className="btn btn-pri btn-sm self-start">
        {story ? "Save story" : "Add impact story"}
      </button>
    </form>
  );
}

export default async function ReportView({ fy, month, edit }: { fy?: string; month?: string; edit?: string }) {
  const cur = currentFyStart();
  const fyStart = fy && /^\d{4}$/.test(fy) ? Number(fy) : cur;
  const today = istToday();
  const [from, to] = fyRange(fyStart);
  const lastMonth = (to < today ? to : today).slice(0, 7);
  const ym = month && /^\d{4}-\d{2}$/.test(month) && month >= from.slice(0, 7) && month <= lastMonth ? month : lastMonth;
  const r = await loadReport(fyStart, ym);

  const months: string[] = [];
  for (let m = from.slice(0, 7); m <= lastMonth; ) {
    months.push(m);
    const [y, mm] = m.split("-").map(Number);
    m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
  }
  const fys = [cur - 2, cur - 1, cur];
  const title = `Central Analytics report · ${fyLabel(fyStart)} · ${monthLabel(ym)}`;
  const activeSpocs = r.spocs.filter((s) => s.active);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/dashboard" className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="tab" value="report" />
          <select name="fy" defaultValue={String(fyStart)} className="field h-9 py-0 text-[13px]" aria-label="Financial year">
            {fys.map((y) => (
              <option key={y} value={y}>
                {fyLabel(y)} (Apr–Mar)
              </option>
            ))}
          </select>
          <select name="month" defaultValue={ym} className="field h-9 py-0 text-[13px]" aria-label="Month for section 6">
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-sm">
            Show
          </button>
        </form>
        <ReportExport sections={r.sections} title={title} fileBase={`CA-report-${fyLabel(fyStart).replace(/\s/g, "")}-${ym}`} />
      </div>

      <section className="glass flex flex-col gap-2 rounded-[24px] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="eyebrow">Data readiness</span>
          <span className="font-mono text-[12px] text-ink2">
            {r.tagged} of {r.total} tasks in {fyLabel(fyStart)} tagged · {r.spocs.length} SPOCs · {r.stories.length} impact stories
          </span>
        </div>
        <p className="text-[13px] text-ink2">
          Sections fill from what you tag. Work type is worked out automatically (recurring = deliverable, no project = ad-hoc,
          proactive project = proactive) unless you set it; consumer/SPOC and effort need a pick. Add SPOCs and each member&apos;s
          scope in <Link href="/dashboard?tab=team" className="underline decoration-dotted underline-offset-4">Team</Link>, and mark
          projects proactive or requested on the project page.
        </p>
        {r.allRows.length > 0 && (
          <details className="mt-1" open={r.untagged.length > 0 && r.tagged === 0}>
            <summary className="cursor-pointer text-[13px] font-medium text-amber">
              Tag &amp; backfill · {r.untagged.length} of {r.total} tasks missing a SPOC or effort
            </summary>
            <div className="mt-3">
              <BulkTagger rows={r.allRows} spocs={r.spocs} />
            </div>
          </details>
        )}
      </section>

      {r.sections.map((s) => (
        <div key={s.key} className="flex flex-col gap-3">
          <Table s={s} editHref={s.key === "impact" ? (id) => `/dashboard?tab=report&fy=${fyStart}&month=${ym}&edit=${id}#story-${id}` : undefined} />
          {s.key === "impact" && (
            <section className="glass flex flex-col gap-3 rounded-[24px] p-5">
              <details>
                <summary className="cursor-pointer text-[13.5px] font-medium">+ Add an impact story</summary>
                <div className="mt-3">
                  <StoryForm spocs={activeSpocs} projects={r.projects} people={r.people} />
                </div>
              </details>
              {r.stories.length > 0 && (
                <div className="flex flex-col">
                  <span className="eyebrow mb-1">All stories · tap one to edit</span>
                  {r.stories.map((st) => (
                    <details
                      key={st.id}
                      id={`story-${st.id}`}
                      open={edit === st.id}
                      className={`scroll-mt-28 border-t border-[var(--glass-line)] py-2.5 first:border-t-0 ${edit === st.id ? "rounded-[14px] bg-[rgba(255,255,255,0.03)] px-3" : ""}`}
                    >
                      <summary className="cursor-pointer text-[13px] text-ink2">
                        <span className="mr-2 font-mono text-[11px] text-accent">Edit</span>
                        <span className="font-medium text-ink">{st.title}</span> · {fyLabel(Number(st.story_date.slice(0, 4)) - (Number(st.story_date.slice(5, 7)) < 4 ? 1 : 0))}
                      </summary>
                      <div className="mt-3 flex flex-col gap-2">
                        <StoryForm story={st} spocs={r.spocs} projects={r.projects} people={r.people} />
                        <form action={deleteImpactStory}>
                          <input type="hidden" name="storyId" value={st.id} />
                          <button type="submit" className="btn btn-sm">
                            Delete story
                          </button>
                        </form>
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      ))}
    </div>
  );
}
