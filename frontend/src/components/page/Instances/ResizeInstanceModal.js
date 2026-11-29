import React, { useEffect, useState } from "react";
import { ConfigProvider, Modal, Spin, message } from "antd";
import { ArrowRightOutlined, CheckCircleFilled } from "@ant-design/icons";
import { useSelector } from "react-redux";
import { CustomButton, CustomSecondaryButton } from "../../../utils/custom-input";
import { formatAmount } from "../../../utils/common";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { INSTANCE_FLAVORS } from "../../../utils/api-endpoints";

// Pick a new flavor for an instance. Flavors with a smaller disk can't be picked.
function ResizeInstanceModal({ open, instance, onClose, onSave }) {
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const [flavors, setFlavors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accountId) return;
    apiClient
      .get(INSTANCE_FLAVORS(accountId))
      .then((res) => setFlavors(res?.data?.data ?? []))
      .catch((error) => message.error(getErrorMessage(error, "Couldn't load flavors.")))
      .finally(() => setLoading(false));
  }, [accountId]);

  const current = flavors.find((f) => f.flavor_id === instance?.flavor_id);
  const next = flavors.find((f) => f.flavor_id === selected);
  const tooSmall = (f) => current && f.disk_gb < current.disk_gb;

  const handleSave = async () => {
    if (!next || saving) return;
    setSaving(true);
    try {
      await onSave(next.flavor_id);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={640}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">Resize Instance</span>
            <span className="text-[13px] font-normal text-[#535862]">
              Change the CPU and memory of {instance?.name}. Disks can only grow.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Resize" onClick={handleSave} loading={saving} disabled={!next} />
          </div>
        }
      >
        {loading ? (
          <div className="flex justify-center py-10">
            <Spin />
          </div>
        ) : (
          <div className="flex flex-col gap-4 mt-3">
            {/* Current -> new, with the hourly price */}
            <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#F9FAFB] border-solid border-[1px] border-[#EAECF0]">
              <div className="flex flex-col">
                <span className="text-[12px] text-[#667085]">Current flavor</span>
                <span className="text-[16px] font-semibold text-[#101828]">{current?.name ?? "-"}</span>
                {current && (
                  <span className="text-[12px] text-[#667085]">{formatAmount(current.amount)} / hr</span>
                )}
              </div>
              <ArrowRightOutlined className="text-[#98A2B3]" />
              <div className="flex flex-col items-end">
                <span className="text-[12px] text-[#667085]">New flavor</span>
                <span className={`text-[16px] font-semibold ${next ? "text-[#5142D4]" : "text-[#D0D5DD]"}`}>
                  {next?.name ?? "—"}
                </span>
                {next && (
                  <span className="text-[12px] text-[#667085]">{formatAmount(next.amount)} / hr</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {flavors.map((f) => {
                const isCurrent = f.flavor_id === instance?.flavor_id;
                const disabled = isCurrent || tooSmall(f);
                const active = selected === f.flavor_id;
                return (
                  <button
                    type="button"
                    key={f.flavor_id}
                    disabled={disabled}
                    onClick={() => setSelected(f.flavor_id)}
                    className={`text-left p-3 rounded-xl border-solid border-[1px] transition-colors ${
                      active
                        ? "border-[#5142D4] bg-[#F8F7FF]"
                        : disabled
                          ? "border-[#EAECF0] bg-[#F9FAFB] cursor-not-allowed opacity-60"
                          : "border-[#EAECF0] bg-white cursor-pointer hover:border-[#5142D4]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#101828]">{f.name}</span>
                      {active && <CheckCircleFilled className="text-[#5142D4]" />}
                      {isCurrent && (
                        <span className="text-[11px] px-2 rounded-full bg-[#EEF0FF] text-[#5142D4]">Current</span>
                      )}
                    </div>
                    <p className="text-[12px] text-[#667085] mt-1">
                      {f.vcpus} vCPU · {f.ram_gb} GB RAM · {f.disk_gb} GB disk
                    </p>
                    <p className="text-[12px] mt-1">
                      <span className="font-semibold text-[#101828]">{formatAmount(f.amount)}</span>
                      <span className="text-[#667085]"> / hr</span>
                      {!isCurrent && tooSmall(f) && <span className="text-[#F04438]"> · disk too small</span>}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] text-[#667085]">
              Usage up to now is billed at the current flavor's price; the new price applies from the resize.
            </p>
          </div>
        )}
      </Modal>
    </ConfigProvider>
  );
}

export default ResizeInstanceModal;
