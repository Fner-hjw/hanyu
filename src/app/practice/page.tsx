import { Hub } from "@/components/Hub";
import { HUBS } from "@/lib/nav";
export default function Practice() {
  return <Hub groups={HUBS.practice} title="Practice" subtitle="Train every skill: listening and speaking, reading and writing." />;
}
