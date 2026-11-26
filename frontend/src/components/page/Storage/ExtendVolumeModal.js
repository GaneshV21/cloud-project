import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { CustomButton, CustomInput, CustomSecondaryButton } from "../../../utils/custom-input";
import { formatAmount } from "../../../utils/common";

// Grows a volume; volumes can't shrink. volumeType: the volume's type ({ name, max_size_gb, amount })
function ExtendVolumeModal({ open, volume, volumeType, onClose, onSave }) {
  const current = volume?.size ?? 0;
  const max = volumeType?.max_size_gb;
  const [size, setSize] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const next = Number(size);
  const valid = Number.isInteger(next) && next > current && (!max || next <= max);
  const quickPicks = [current * 2, current + 50, current + 100]
    .filter((s, i, all) => s > current && (!max || s <= max) && all.indexOf(s) === i)
    .sort((a, b) => a - b);

  const handleSave = async () => {
    if (saving) return;
    if (!size) return setError("New size is required.");
    if (!Number.isInteger(next)) return setError("Enter a whole number of GB.");
    if (next <= current) return setError(`Must be more than the current ${current} GB.`);
    if (max && next > max) return setError(`${volumeType.name} volumes can be up to ${max} GB.`);
    setSaving(true);
    try {
      await onSave(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={460}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              Extend Volume
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              Add space to {volume?.name}. A volume can't be made smaller afterwards.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Extend Volume" onClick={handleSave} loading={saving} />
          </div>
        }
      >
        <div className="flex flex-col gap-4 mt-3">
          {/* Current -> new */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#F9FAFB] border-solid border-[1px] border-[#EAECF0]">
            <div className="flex flex-col">
              <span className="text-[12px] text-[#667085]">Current size</span>
              <span className="text-[20px] font-semibold text-[#101828]">{current} GB</span>
            </div>
            <ArrowRightOutlined className="text-[#98A2B3]" />
            <div className="flex flex-col items-end">
              <span className="text-[12px] text-[#667085]">New size</span>
              <span
                className={`text-[20px] font-semibold ${valid ? "text-[#5142D4]" : "text-[#D0D5DD]"}`}
              >
                {valid ? `${next} GB` : "—"}
              </span>
              {valid && (
                <span className="text-[12px] text-[#079455]">+{next - current} GB</span>
              )}
            </div>
          </div>

          {/* Monthly price before and after (price per GB from the billamounts collection) */}
          {volumeType?.amount !== undefined && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F8F7FF] border-solid border-[1px] border-[#E4E1FB]">
              <span className="text-[13px] text-[#667085]">
                Monthly cost ({formatAmount(volumeType.amount)} per GB)
              </span>
              <span className="text-[14px] font-semibold text-[#101828]">
                {formatAmount(current * volumeType.amount)}
                {valid && (
                  <>
                    <ArrowRightOutlined className="mx-2 text-[11px] text-[#98A2B3]" />
                    <span className="text-[#5142D4]">{formatAmount(next * volumeType.amount)}</span>
                  </>
                )}
              </span>
            </div>
          )}

          <div>
            <p className="text-[13px] font-medium text-[#344054] mb-1">
              New size (GB) <span className="text-[#F04438]">*</span>
            </p>
            <CustomInput
              autoFocus
              type="number"
              min={current + 1}
              max={max}
              placeholder={max ? `${current + 1} - ${max}` : `More than ${current}`}
              value={size}
              status={error ? "error" : undefined}
              onChange={(e) => {
                setSize(e.target.value);
                setError("");
              }}
              onPressEnter={handleSave}
              suffix={<span className="text-[13px] text-[#98A2B3]">GB</span>}
            />
            {error && <p className="text-[12px] text-[#F04438] mt-1">{error}</p>}
            {quickPicks.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {quickPicks.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => {
                      setSize(String(s));
                      setError("");
                    }}
                    className={`px-2 py-[1px] rounded-md text-[12px] cursor-pointer border-solid border-[1px] ${
                      next === s
                        ? "border-[#5142D4] text-[#5142D4] bg-[#F8F7FF]"
                        : "border-[#EAECF0] bg-[#F9FAFB] text-[#344054] hover:border-[#5142D4] hover:text-[#5142D4]"
                    }`}
                  >
                    {s} GB
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default ExtendVolumeModal;
