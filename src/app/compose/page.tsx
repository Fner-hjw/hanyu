import { redirect } from "next/navigation";

// Compose is now the "Sentences" mode of the Writing page
export default function Compose() {
  redirect("/writing?mode=sentences");
}
