import React from "react";
import { ConfigProvider, Modal } from "antd";

// Shared frame for create / edit modals: purple accent bar, icon tile, title and
// description, divided body, and footer buttons that share the width equally.
// Pages pass their own form as children and their buttons as footer.
function FormModal({ icon: Icon, title, description, footer, children, ...modalProps }) {
  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        centered
        destroyOnHidden
        {...modalProps}
        styles={{
          content: { borderTop: "4px solid #5142D4", padding: "20px 24px" },
          header: { paddingBottom: 16, marginBottom: 0, borderBottom: "1px solid #EAECF0" },
          body: { paddingTop: 4 },
          footer: { paddingTop: 16, marginTop: 16, borderTop: "1px solid #EAECF0" },
        }}
        title={
          <div className="flex items-start gap-3 pr-6">
            {Icon && (
              <div className="h-11 w-11 shrink-0 rounded-xl bg-[#EEF0FF] border-solid border-[1px] border-[#E4E1FB] flex items-center justify-center">
                <Icon className="text-[20px] text-[#5142D4]" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-[17px] leading-6 font-semibold text-[#181D27]">{title}</span>
              {description && (
                <span className="text-[13px] font-normal text-[#535862]">{description}</span>
              )}
            </div>
          </div>
        }
        footer={footer ? <div className="form-modal-footer">{footer}</div> : null}
      >
        {children}
      </Modal>
    </ConfigProvider>
  );
}

export default FormModal;
