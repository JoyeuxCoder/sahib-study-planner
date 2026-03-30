import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function Home() {
  const cookieStore = cookies();
  const session = cookieStore.get("session");

  if (!session?.value) {
    redirect("/login");
  }

  redirect("/today");
}
