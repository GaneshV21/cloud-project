import React, { useEffect, useState } from "react";
import { Checkbox, ConfigProvider, Modal, Spin, message } from "antd";
import { SafetyOutlined } from "@ant-design/icons";
import { useSelector } from "react-redux";
import { CustomButton, CustomSecondaryButton } from "../../../utils/custom-input";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { SECURITY_GROUP_LIST } from "../../../utils/api-endpoints";

// Choose which of the project's security groups the instance uses (at least one)
function SecurityGroupsModal({ open, instance, projectId, onClose, onSave }) {
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(instance?.securitygroup_ids ?? []);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accountId || !projectId) return;
    apiClient
      .get(SECURITY_GROUP_LIST(accountId, projectId))
      .then((res) => setGroups(res?.data?.data ?? []))
      .catch((error) => message.error(getErrorMessage(error, "Couldn't load security groups.")))
      .finally(() => setLoading(false));
  }, [accountId, projectId]);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSave = async () => {
    if (!selected.length || saving) return;
    setSaving(true);
    try {
      await onSave(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={480}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">Edit Security Groups</span>
            <span className="text-[13px] font-normal text-[#535862]">
              Pick the firewall rules that apply to {instance?.name}.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Save" onClick={handleSave} loading={saving} disabled={!selected.length} />
          </div>
        }
      >
        {loading ? (
          <div className="flex justify-center py-10">
            <Spin />
          </div>
        ) : (
          <div className="flex flex-col gap-2 mt-3 max-h-[340px] overflow-y-auto pr-1">
            {groups.map((g) => {
              const checked = selected.includes(g.securitygroup_id);
              return (
                <label
                  key={g.securitygroup_id}
                  className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer border-solid border-[1px] ${
                    checked ? "border-[#5142D4] bg-[#F8F7FF]" : "border-[#EAECF0] hover:border-[#5142D4]"
                  }`}
                >
                  <Checkbox checked={checked} onChange={() => toggle(g.securitygroup_id)} className="mt-[2px]" />
                  <SafetyOutlined className="text-[#5142D4] mt-[3px]" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium text-[#101828]">{g.name}</span>
                    <span className="text-[12px] text-[#667085] truncate">{g.description || "No description"}</span>
                  </div>
                </label>
              );
            })}
            {!groups.length && (
              <p className="text-sm text-[#667085] text-center py-6">This project has no security groups.</p>
            )}
            {!selected.length && groups.length > 0 && (
              <p className="text-[12px] text-[#F04438]">Select at least one security group.</p>
            )}
          </div>
        )}
      </Modal>
    </ConfigProvider>
  );
}

export default SecurityGroupsModal;
