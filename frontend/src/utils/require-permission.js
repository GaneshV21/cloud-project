import React from "react";
import { LockOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { CustomButton } from "./custom-input";
import { usePermissions } from "./use-permissions";
import PATH from "./Path";

// Shown instead of a page the person's role doesn't allow
export const NotAllowed = ({ title = "You are not allowed to access this" }) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-3 py-20 mt-4 rounded-xl border-dashed border-[1px] border-[#D0D5DD]">
      <div className="h-16 w-16 rounded-2xl bg-[#FEF3F2] flex items-center justify-center">
        <LockOutlined className="text-[30px] text-[#D92D20]" />
      </div>
      <div className="text-center">
        <p className="text-[16px] font-semibold text-[#101828]">{title}</p>
        <p className="text-sm text-[#667085]">
          Your role in this project doesn't include this. Ask your account owner for access.
        </p>
      </div>
      <CustomButton label="Go to Dashboard" onClick={() => navigate(PATH.Dashboard)} />
    </div>
  );
};

// Renders the page only when the role allows module:action (read by default)
function RequirePermission({ module, action = "read", children }) {
  const { can } = usePermissions();
  return can(module, action) ? children : <NotAllowed />;
}

export default RequirePermission;
