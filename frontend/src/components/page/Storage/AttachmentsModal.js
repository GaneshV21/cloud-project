import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { CloudServerOutlined, EnvironmentOutlined } from "@ant-design/icons";
import {
  CustomButton,
  CustomSecondaryButton,
  CustomSelect,
} from "../../../utils/custom-input";

// A volume is attached to at most one instance, in its own availability zone.
// onAttach(instance_id) / onDetach() return promises; the modal closes from the parent.
function AttachmentsModal({ open, volume, instances = [], zoneName, onClose, onAttach, onDetach }) {
  const [instanceId, setInstanceId] = useState(undefined);
  const [busy, setBusy] = useState(false);

  const attached = !!volume?.attached_to;
  const zoneInstances = instances.filter((i) => i.availability_zone === volume?.availability_zone);

  const run = async (action) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={500}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              Manage Attachments
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              Attach {volume?.name} to an instance, or detach it.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Close" onClick={onClose} disabled={busy} />
            {!attached && (
              <CustomButton
                label="Attach Volume"
                disabled={!instanceId}
                loading={busy}
                onClick={() => run(() => onAttach(instanceId))}
              />
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-4 mt-3">
          {/* Volume */}
          <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#F9FAFB] border-solid border-[1px] border-[#EAECF0]">
            <span className="text-sm font-medium text-[#101828] truncate">{volume?.name}</span>
            <span className="flex items-center gap-2 text-[12px] text-[#667085] shrink-0">
              <span>{volume?.size} GB</span>
              <span className="inline-flex items-center gap-1 px-2 py-[1px] rounded-md bg-[#EEF0FF] text-[#5142D4] font-medium">
                <EnvironmentOutlined />
                {zoneName}
              </span>
            </span>
          </div>

          {attached ? (
            <div>
              <p className="text-[13px] font-medium text-[#344054] mb-2">Attached to</p>
              <div className="flex items-center gap-3 p-3 rounded-xl border-solid border-[1px] border-[#EAECF0]">
                <div className="h-9 w-9 shrink-0 rounded-lg bg-[#EEF0FF] text-[#5142D4] flex items-center justify-center">
                  <CloudServerOutlined />
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-semibold text-[#101828] truncate">
                    {volume.attached_to_name || volume.attached_to}
                  </span>
                  <span className="text-[12px] text-[#667085]">Device {volume.device || "-"}</span>
                </div>
                <CustomSecondaryButton
                  label="Detach"
                  danger
                  disabled={busy}
                  onClick={() => run(onDetach)}
                />
              </div>
              <p className="text-[12px] text-[#667085] mt-2">
                Unmount the volume inside the instance before detaching to avoid losing data.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-[13px] font-medium text-[#344054] mb-1">
                Instance <span className="text-[#F04438]">*</span>
              </p>
              <CustomSelect
                showSearch
                className="w-full"
                optionFilterProp="searchText"
                placeholder={
                  zoneInstances.length ? "Select instance" : `No instances in ${zoneName}`
                }
                disabled={!zoneInstances.length}
                value={instanceId}
                onChange={setInstanceId}
                options={zoneInstances.map((i) => ({
                  value: i.instance_id,
                  searchText: i.name,
                  label: (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{i.name}</span>
                      <span className="text-[12px] text-[#98A2B3]">{i.ip}</span>
                    </div>
                  ),
                }))}
              />
              <p className="text-[12px] text-[#667085] mt-1">
                Only instances in {zoneName} are listed. The volume shows up as the next free
                device, e.g. /dev/vdb.
              </p>
            </div>
          )}
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default AttachmentsModal;
