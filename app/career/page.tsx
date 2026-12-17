import { redirect } from "next/navigation";
import { requireUser } from "@/services/auth-service";

export default async function CareerEntry() {
  await requireUser();
  redirect("/career/enquiries");
}
