import { NextRequest, NextResponse } from "next/server";
import { getAggregates } from "@/lib/queries";
import type { Filters } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const filters: Filters = {
    periods: (sp.get("periodos") || "").split(",").filter(Boolean),
    serviceId: sp.get("servicio") || "ALL",
    campaignIds: (sp.get("campanas") || "").split(",").filter(Boolean),
  };
  const data = await getAggregates(filters);
  return NextResponse.json(data);
}
