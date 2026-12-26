import { headers } from "next/headers";
import CommandCenter from "@/components/cc/CommandCenter";
import { loadSnapshot } from "@/lib/cc/load";
import "@/components/cc/cc.css";

export const dynamic = "force-dynamic";

// The work side. One client component draws every tab from the data loaded
// here; it reads the tab from the URL. The pages below it exist so that each
// tab has an address, and draw nothing themselves.
export default async function WorkLayout({ children }: { children: React.ReactNode }) {
  const phone = /Mobi|Android|iPhone/i.test((await headers()).get("user-agent") || "");
  const data = await loadSnapshot();
  return (
    <>
      <CommandCenter data={data} phone={phone} />
      {children}
    </>
  );
}
