import { redirect } from "next/navigation";

export default function Page({ params }: { params: { id: string } }) {
  redirect(params.id === "adhoc" ? "/projects?p=" : `/projects?p=${encodeURIComponent(params.id)}`);
}
