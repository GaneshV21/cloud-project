import React, { useCallback, useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { CustomButton, CustomSecondaryButton } from "./custom-input";


function DeleteModal({ open, title, content, confirmLabel = "Delete", loading, onCancel, onConfirm }) {
  return (
    <Modal
      open={open}
      onCancel={loading ? undefined : onCancel}
      closable={!loading}
      maskClosable={!loading}
      footer={null}
      width={420}
      centered
      destroyOnHidden
    >
      <div className="flex flex-col items-center text-center gap-3 pt-2">
        <div className="h-12 w-12 rounded-full bg-[#FEE4E2] border-solid border-[6px] border-[#FEF3F2] box-content flex items-center justify-center">
          <DeleteOutlined className="text-[20px] text-[#D92D20]" />
        </div>
        <p className="text-[18px] leading-7 font-semibold text-[#101828] break-words">{title}</p>
        {content && <div className="text-sm text-[#535862] break-words">{content}</div>}
      </div>
      {/* Cancel and Delete share the width 50/50 */}
      <div className="flex gap-3 mt-6">
        <div className="flex-1">
          <CustomSecondaryButton label="Cancel" onClick={onCancel} disabled={loading} className="w-full" />
        </div>
        <div className="flex-1">
          <ConfigProvider theme={{ token: { colorError: "#D92D20", colorErrorHover: "#B42318", colorErrorActive: "#912018" } }}>
            <CustomButton label={confirmLabel} danger onClick={onConfirm} loading={loading} className="w-full" />
          </ConfigProvider>
        </div>
      </div>
    </Modal>
  );
}

export function useDeleteModal() {
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(false);

  const confirmDelete = useCallback((opts) => setOptions(opts), []);
  const close = () => setOptions(null);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await options?.onOk?.();
    } finally {
      setLoading(false);
      close();
    }
  };

  const deleteModal = (
    <DeleteModal
      open={!!options}
      title={options?.title}
      content={options?.content}
      confirmLabel={options?.confirmLabel}
      loading={loading}
      onCancel={close}
      onConfirm={handleConfirm}
    />
  );

  return { confirmDelete, deleteModal };
}

export default DeleteModal;
