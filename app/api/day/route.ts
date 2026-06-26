import { NextRequest, NextResponse } from "next/server";
import { getDay } from "@/lib/queries";
import type { Filters } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const date = sp.get("date") || new Date().toISOString().slice(0, 10);
  const filters: Filters = {
    periods: [],
    serviceId: sp.get("servicio") || "ALL",
    campaignIds: (sp.get("campana") || "").split(",").filter(Boolean),
  };
  const agentId = sp.get("agent") || "ALL";
  const weeks = Number(sp.get("weeks")) || 4;
  const data = await getDay(date, filters, agentId, weeks);
  return NextResponse.json(data);
}
