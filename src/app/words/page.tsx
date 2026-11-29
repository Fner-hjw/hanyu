import { Hub } from "@/components/Hub";
import { HUBS } from "@/lib/nav";
export default function Words() {
  return <Hub groups={HUBS.words} title="Words & characters" subtitle="The Path, your reviews, characters, your own material and the full vocabulary." />;
}
