import { getSpecBySlug, getTalentCode } from "@/lib/content";
import Lab from "./Lab";
import "./lab.css";
import "./basics.css";
import "./ladder.css";
import "./tree.css";
export const metadata = { title: "竞技场研习社" };
export default function Page() {
  const codes = ["mage-fire", "mage-frost"].map(
    (slug) => getTalentCode(getSpecBySlug(slug)),
  );
  return <Lab codes={codes} />;
}
