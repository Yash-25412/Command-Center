import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import RunwayNav from "@/components/RunwayNav";
import { NavTracker } from "@/components/BackButton";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const [{ data: people }, { data: categories }, { data: projects }] = await Promise.all([
    supabase.from("person").select("id,name,is_me").eq("active", true).order("is_me", { ascending: false }),
    supabase.from("category").select("id,name").order("name"),
    supabase.from("project").select("id,name").is("archived_at", null).neq("status", "cancelled").order("name")
  ]);
  // SPOC directory for Capture's Reporting row; empty before migration-reporting.sql.
  const { data: spocs } = await supabase.from("spoc").select("id,name,function,active").eq("active", true).order("name");

  return (
    <div className="min-h-screen">
      <Suspense fallback={null}>
        <NavTracker />
      </Suspense>
      <RunwayNav people={people || []} categories={categories || []} projects={projects || []} spocs={spocs || []} />
      <main className="mx-auto max-w-[1440px] px-[clamp(18px,4vw,56px)] pb-24 pt-8">{children}</main>
    </div>
  );
}
