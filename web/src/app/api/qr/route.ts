import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const data = new URL(request.url).searchParams.get("data") || "";
  if (!/^https?:\/\//.test(data) || data.length > 512) {
    return NextResponse.json({ error: "QR data must be an http or https URL" }, { status: 400 });
  }
  const qrcode = await import("qrcode");
  const png = await qrcode.toBuffer(data, { type: "png", margin: 1, width: 192, errorCorrectionLevel: "M" });
  return new NextResponse(Uint8Array.from(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
