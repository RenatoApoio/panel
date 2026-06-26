"use client";

import { useFilters } from "@/lib/filters";
import { getServices, getDateTree, campaignsForService } from "@/lib/data";
import { Select } from "./ui/Select";
import { MultiSelect } from "./ui/MultiSelect";
import { DateTree } from "./ui/DateTree";

export function FilterBar() {
  const { filters, setPeriods, setService, setCampaigns } = useFilters();

  const tree = getDateTree();
  const serviceOpts = [
    { value: "ALL", label: "Todos" },
    ...getServices().map((s) => ({ value: s.id, label: s.label })),
  ];
  // campañas del cliente seleccionado (sin "Todas": el multi vacío = todas)
  const campaignOpts = campaignsForService(filters.serviceId)
    .filter((c) => c.id !== "ALL")
    .map((c) => ({ value: c.id, label: c.label }));

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
      <DateTree
        label="Período"
        tree={tree}
        selected={filters.periods}
        onChange={setPeriods}
      />
      <Select
        label="Cliente"
        value={filters.serviceId}
        options={serviceOpts}
        onChange={setService}
      />
      <MultiSelect
        label="Campaña"
        options={campaignOpts}
        selected={filters.campaignIds}
        onChange={setCampaigns}
        allLabel="Todas"
      />
    </div>
  );
}
