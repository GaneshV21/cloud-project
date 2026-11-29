import React from "react";
import { notification } from "antd";
import { CheckOutlined, ExclamationOutlined } from "@ant-design/icons";

const TYPES = {
  success: {
    title: "Success",
    Icon: CheckOutlined,
    color: "#079455",
    bg: "#DCFAE6",
    ring: "#ECFDF3",
  },
  error: {
    title: "Error",
    Icon: ExclamationOutlined,
    color: "#D92D20",
    bg: "#FEE4E2",
    ring: "#FEF3F2",
  },
};

const Badge = ({ Icon, color, bg, ring }) => (
  <div
    className="h-5 w-5 rounded-full border-solid border-[4px] box-content flex items-center justify-center"
    style={{ backgroundColor: bg, borderColor: ring }}
  >
    <Icon style={{ fontSize: 12, color }} />
  </div>
);

export function messageComponent(type, text, duration = 4) {
  const config = TYPES[type] ?? TYPES.error;
  notification.open({
    title: <span className="font-semibold text-[#101828]">{config.title}</span>,
    description: <span className="text-sm text-[#535862]">{text}</span>,
    icon: <Badge {...config} />,
    placement: "topRight",
    duration,
    style: { borderLeft: `4px solid ${config.color}` },
  });
}

export default messageComponent;
