import EditionWorkbench from "@/components/EditionWorkbench";
import { requestOrigin } from "@/lib/requestOrigin";

export default async function EditionPage() {
  return <EditionWorkbench initialOrigin={await requestOrigin()} />;
}
