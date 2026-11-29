import React from "react";
import { Spin } from "antd";
import {
  ArrowRightOutlined,
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  LoginOutlined,
  PlusCircleOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { formatAmount } from "../../../utils/common";

const CARD = "bg-white border-solid border-[1px] border-[#EAECF0] rounded-xl p-5";

// "5 min ago", "3 h ago", "2 days ago"
const timeAgo = (date) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  const days = Math.floor(seconds / 86400);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const CardTitle = ({ icon: Icon, title, action }) => (
  <div className="flex items-center justify-between mb-4">
    <div className="flex items-center gap-2">
      <Icon className="text-[#5142D4]" />
      <p className="text-[15px] font-semibold text-[#101828]">{title}</p>
    </div>
    {action}
  </div>
);

const LinkButton = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="group inline-flex items-center gap-1 text-[13px] font-medium text-[#5142D4] bg-transparent border-0 cursor-pointer hover:underline"
  >
    {label}
    <ArrowRightOutlined className="text-[11px] transition-transform group-hover:translate-x-[2px]" />
  </button>
);

// ---------- Instance status ----------

export function InstanceStatusCard({ status, loading, onOpen }) {
  const running = status?.running ?? 0;
  const shutoff = status?.shutoff ?? 0;
  const total = running + shutoff;
  const runningPct = total ? Math.round((running / total) * 100) : 0;

  return (
    <div className={CARD}>
      <CardTitle icon={ThunderboltOutlined} title="Instance status" action={<LinkButton label="Open" onClick={onOpen} />} />
      {loading ? (
        <Spin size="small" />
      ) : total === 0 ? (
        <p className="text-sm text-[#667085]">No instances in this project yet.</p>
      ) : (
        <>
          {/* Running / shut off split */}
          <div className="h-2 w-full rounded-full bg-[#FEE4E2] overflow-hidden flex">
            <div className="h-full bg-[#17B26A]" style={{ width: `${runningPct}%` }} />
          </div>
          <div className="flex justify-between mt-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#17B26A]" />
              <span className="text-sm text-[#475467]">Running</span>
              <span className="text-sm font-semibold text-[#101828]">{running}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#F04438]" />
              <span className="text-sm text-[#475467]">Shut off</span>
              <span className="text-sm font-semibold text-[#101828]">{shutoff}</span>
            </div>
          </div>
          {shutoff > 0 && (
            <p className="text-[12px] text-[#98A2B3] mt-2">Shut-off instances aren't charged until started.</p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Project cost (root user) ----------

export function ProjectCostCard({ cost, loading, onOpen }) {
  const month = cost?.month
    ? new Date(`${cost.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long" })
    : "";
  return (
    <div className="rounded-xl p-5 bg-[#5142D4] text-white">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <WalletOutlined />
          <p className="text-[15px] font-semibold">Project cost</p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-white/90 bg-white/10 hover:bg-white/20 border-0 rounded-md px-2 py-[2px] cursor-pointer"
        >
          Billing <ArrowRightOutlined className="text-[11px]" />
        </button>
      </div>
      <p className="text-[13px] text-white/70">This month{month ? ` (${month})` : ""}</p>
      <p className="text-[28px] leading-9 font-semibold">
        {loading ? <Spin size="small" /> : formatAmount(cost?.month_usage)}
      </p>
      <p className="text-[13px] text-white/80 mt-1">
        Running now at <span className="font-semibold text-white">{formatAmount(cost?.hourly_rate)} / hr</span>
      </p>
    </div>
  );
}

// ---------- Recent activity ----------

const ACTIVITY_STYLE = {
  create: { icon: PlusCircleOutlined, cls: "bg-[#ECFDF3] text-[#079455]" },
  update: { icon: EditOutlined, cls: "bg-[#EFF8FF] text-[#1570EF]" },
  delete: { icon: DeleteOutlined, cls: "bg-[#FEF3F2] text-[#D92D20]" },
};
const DEFAULT_STYLE = { icon: LoginOutlined, cls: "bg-[#F2F4F7] text-[#475467]" };

export function RecentActivityCard({ activity = [], loading, onOpen }) {
  return (
    <div className={`${CARD} h-full`}>
      <CardTitle icon={HistoryOutlined} title="Recent activity" action={<LinkButton label="View all" onClick={onOpen} />} />
      {loading ? (
        <Spin size="small" />
      ) : activity.length === 0 ? (
        <p className="text-sm text-[#667085]">Nothing has happened in this project yet.</p>
      ) : (
        <ul className="flex flex-col">
          {activity.map((item, i) => {
            const { icon: Icon, cls } = ACTIVITY_STYLE[item.category] ?? DEFAULT_STYLE;
            return (
              <li
                key={`${item.createdAt}-${i}`}
                className={`flex items-center gap-3 py-3 ${i ? "border-solid border-0 border-t-[1px] border-[#F2F4F7]" : ""}`}
              >
                <span className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${cls}`}>
                  <Icon className="text-[14px]" />
                </span>
                <span className="flex-1 min-w-0 text-sm text-[#344054] truncate">{item.message}</span>
                <span className="shrink-0 text-[12px] text-[#98A2B3]">{timeAgo(item.createdAt)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
