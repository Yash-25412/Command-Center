import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(id === "adhoc" ? "/projects?p=" : `/projects?p=${encodeURIComponent(id)}`);
}
