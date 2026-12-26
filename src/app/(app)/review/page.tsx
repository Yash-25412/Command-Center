import { redirect } from "next/navigation";

// Kept so old links and bookmarks still work.
export default function Page() {
  redirect("/report");
}
