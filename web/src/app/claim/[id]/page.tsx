import ClaimClient from "@/components/ClaimClient";
import { requestOrigin } from "@/lib/requestOrigin";

export default async function ClaimPage() {
  return <ClaimClient initialOrigin={await requestOrigin()} />;
}
