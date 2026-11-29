import { Hub } from "@/components/Hub";
import { HUBS } from "@/lib/nav";
export default function More() {
  return <Hub groups={HUBS.more} account title="More" subtitle="Tests, work toolkit, games, mistakes, progress and your account." />;
}
