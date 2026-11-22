import React from "react";
import { CheckCircleFilled, EnvironmentOutlined } from "@ant-design/icons";

// Availability zones as selectable cards. zones: [{ zone_id, name, region, description }]
// counts (optional): { [zone_id]: number } shown under each zone, e.g. networks in it
function ZonePicker({ zones = [], value, onChange, counts, countLabel = "network" }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {zones.map((zone) => {
        const selected = zone.zone_id === value;
        const count = counts?.[zone.zone_id] ?? 0;
        return (
          <button
            type="button"
            key={zone.zone_id}
            onClick={() => onChange(zone.zone_id)}
            className={`relative flex items-start gap-2 p-3 rounded-xl text-left cursor-pointer border-solid border-[1px] transition-colors ${
              selected
                ? "border-[#5142D4] bg-[#F8F7FF] shadow-[0_0_0_3px_#5142D41A]"
                : "border-[#EAECF0] bg-white hover:border-[#C7C2F3]"
            }`}
          >
            {selected && <CheckCircleFilled className="absolute top-3 right-3 text-[#5142D4]" />}
            <EnvironmentOutlined
              className={`mt-[3px] ${selected ? "text-[#5142D4]" : "text-[#98A2B3]"}`}
            />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-[#101828]">{zone.name}</span>
              <span className="text-[12px] text-[#667085] truncate">
                {zone.region} · {zone.zone_id}
              </span>
              {counts && (
                <span className="text-[12px] text-[#98A2B3]">
                  {count} {countLabel}
                  {count === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default ZonePicker;
