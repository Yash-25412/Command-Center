import RunwayNav from "@/components/RunwayNav";
import "@/components/cc/cc.css";

export default function ModesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <RunwayNav />
      <main className="mx-auto max-w-[1440px] px-[clamp(18px,4vw,56px)] pb-24 pt-8">{children}</main>
    </div>
  );
}
