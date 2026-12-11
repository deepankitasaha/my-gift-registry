
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import AdminGiftForm from "./components/AdminGiftForm";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.getClaims();
const claims = data?.claims;

  if (error || !claims?.sub) {
    redirect("/login");
  }

  if (
    !process.env.ADMIN_USER_ID ||
    claims.sub !== process.env.ADMIN_USER_ID
  ) {
    redirect("/");
  }

  return <AdminGiftForm />;
}
