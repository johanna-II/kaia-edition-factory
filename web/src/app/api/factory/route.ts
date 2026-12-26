import { NextResponse } from "next/server";
import type { SignerKind } from "@/lib/factoryTypes";
import type { EditionKind, PayMethod } from "@/lib/types";
import {
  bidAuction,
  buyEdition,
  claimEdition,
  confirmKrw,
  createEdition,
  mintPaidOrder,
  openAuction,
  runBulk,
  settleAuction,
  snapshot,
  startKrw,
} from "@/server/factory";
import { runSuiteCase } from "@/server/suite";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await snapshot());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "factory failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const from = String(body.from || "");
    const signerKind = (String(body.signerKind || "mock-buyer") as SignerKind) || "mock-buyer";

    if (action === "create") {
      const edition = await createEdition({
        kind: String(body.kind || "eth") as EditionKind,
        title: String(body.title || "untitled"),
        totalSupply: Number(body.totalSupply || 1),
        quantityPerUser: Number(body.quantityPerUser || 1),
        coin: Number(body.coin || 0),
        krw: Number(body.krw || 0),
        video: Boolean(body.video),
        offline: Boolean(body.offline),
        intalk: Boolean(body.intalk),
        pay: String(body.pay || "") as PayMethod,
        auctionStartPrice: Number(body.auctionStartPrice || 1),
        auctionMaxPrice: Number(body.auctionMaxPrice || 100000),
      });
      return NextResponse.json({
        ok: true,
        edition,
        message: "Mock factory operator created this edition. Your wallet did not sign the create.",
        signedBy: "mock-operator",
        snapshot: await snapshot(),
      });
    }
    if (action === "buy") {
      return NextResponse.json(await buyEdition(Number(body.editionId), from, signerKind));
    }
    if (action === "claim") {
      return NextResponse.json(await claimEdition(Number(body.editionId), from, signerKind));
    }
    if (action === "krw-start") {
      return NextResponse.json(await startKrw(Number(body.editionId), from, signerKind));
    }
    if (action === "krw-confirm") {
      return NextResponse.json(await confirmKrw(String(body.orderId), from, signerKind));
    }
    if (action === "krw-mint") {
      return NextResponse.json(await mintPaidOrder(String(body.orderId)));
    }
    if (action === "open-auction") {
      return NextResponse.json(await openAuction(Number(body.editionId), from, signerKind));
    }
    if (action === "bid") {
      return NextResponse.json(await bidAuction(Number(body.auctionId), from, Number(body.amountKaia || 1), signerKind));
    }
    if (action === "settle") {
      return NextResponse.json(await settleAuction(Number(body.auctionId)));
    }
    if (action === "bulk") {
      return NextResponse.json(await runBulk(Number(body.editionId), String(body.idempotencyKey || "demo-bulk")));
    }
    if (action === "suite") {
      const origin = new URL(request.url).origin;
      return NextResponse.json(await runSuiteCase(String(body.caseId || ""), from, signerKind, origin));
    }
    return NextResponse.json({ error: "unknown action" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "action failed" }, { status: 400 });
  }
}
