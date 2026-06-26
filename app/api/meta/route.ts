import { NextResponse } from "next/server";
import { getMeta } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const meta = await getMeta();
  return NextResponse.json(meta);
}
