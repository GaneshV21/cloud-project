import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Select, Spin, Table, Tabs } from "antd";
import {
  ClockCircleOutlined,
  CloudServerOutlined,
  ClusterOutlined,
  DatabaseOutlined,
  EnvironmentOutlined,
  InboxOutlined,
  LineChartOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import PageHeader from "../../../utils/page-header";
import { formatAmount, getAvatarColor } from "../../../utils/common";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { BILLING_SUMMARY } from "../../../utils/api-endpoints";
import { BillingTimeline, InvoicesCard, PayInvoiceModal, PaymentBanner } from "./BillingPayment";
import { messageComponent } from "../../../utils/message-component";

// One entry per billed service: key in the summary API, label, icon, accent color
const SERVICES = [
  { key: "instance", label: "Compute", noun: "instances", icon: CloudServerOutlined, color: "#5142D4", tint: "#EEF0FF" },
  { key: "network", label: "Network", noun: "networks", icon: ClusterOutlined, color: "#0BA5EC", tint: "#E0F2FE" },
  { key: "volume", label: "Volume", noun: "volumes", icon: DatabaseOutlined, color: "#F79009", tint: "#FEF0C7" },
];

const CARD = "bg-white border-solid border-[1px] border-[#EAECF0] rounded-xl";
const EMPTY_COUNTS = { active: 0, month_usage: 0, hourly_rate: 0 };

// "2026-11" -> "November 2026"
const formatMonth = (month) => {
  if (!month) return "";
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

// 150 -> "2h 30m"
const formatMinutes = (minutes = 0) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
};

const formatDateTime = (date) =>
  date
    ? new Date(date).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

// "10:30 am" today, or "29 Nov, 10:30 am" on another day
const formatTime = (date) => {
  const d = new Date(date);
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : formatDateTime(date);
};

const percentOf = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const StatusTag = ({ status }) => {
  const active = status === "Active";
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-[2px] rounded-full text-[12px] font-medium ${
        active ? "bg-[#ECFDF3] text-[#067647]" : "bg-[#F2F4F7] text-[#475467]"
      }`}
    >
      <span className={`h-[6px] w-[6px] rounded-full ${active ? "bg-[#17B26A]" : "bg-[#98A2B3]"}`} />
      {status}
    </span>
  );
};

// Thin bar showing a share of the total
const ShareBar = ({ percent, color }) => (
  <div className="h-[6px] w-full rounded-full bg-[#F2F4F7] overflow-hidden">
    <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} />
  </div>
);

const SummaryCard = ({ icon: Icon, label, value, hint, highlight, loading }) => (
  <div className={`rounded-xl p-5 flex flex-col gap-3 ${highlight ? "bg-[#5142D4]" : CARD}`}>
    <div className="flex items-center gap-2">
      <div
        className={`h-9 w-9 rounded-lg flex items-center justify-center ${
          highlight ? "bg-white/15" : "bg-[#EEF0FF]"
        }`}
      >
        <Icon className={`text-[16px] ${highlight ? "text-white" : "text-[#5142D4]"}`} />
      </div>
      <p className={`text-sm ${highlight ? "text-white/80" : "text-[#667085]"}`}>{label}</p>
    </div>
    <p className={`text-[28px] leading-9 font-semibold ${highlight ? "text-white" : "text-[#101828]"}`}>
      {loading ? <Spin size="small" /> : value}
    </p>
    <p className={`text-[12px] ${highlight ? "text-white/70" : "text-[#98A2B3]"}`}>{hint}</p>
  </div>
);

const ServiceCard = ({ service, counts, monthTotal, isCurrentMonth, loading }) => {
  const Icon = service.icon;
  const share = percentOf(counts.month_usage, monthTotal);
  return (
    <div className={`${CARD} p-5 flex flex-col gap-4`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="h-10 w-10 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: service.tint }}
          >
            <Icon className="text-[18px]" style={{ color: service.color }} />
          </div>
          <p className="text-[16px] font-semibold text-[#101828]">{service.label}</p>
        </div>
        <span className="text-[12px] font-medium text-[#667085]">{share}% of total</span>
      </div>
      <p className="text-[26px] leading-8 font-semibold text-[#101828]">
        {loading ? <Spin size="small" /> : formatAmount(counts.month_usage)}
      </p>
      <ShareBar percent={loading ? 0 : share} color={service.color} />
      <div className="flex justify-between text-[13px] text-[#667085]">
        {isCurrentMonth ? (
          <>
            <span>
              <span className="font-semibold text-[#101828]">{counts.active}</span> active {service.noun}
            </span>
            <span>
              <span className="font-semibold text-[#101828]">{formatAmount(counts.hourly_rate)}</span> / hr
            </span>
          </>
        ) : (
          <span>Usage for the month</span>
        )}
      </div>
    </div>
  );
};

// Name with its project underneath
const nameColumn = {
  title: "Name",
  dataIndex: "name",
  key: "name",
  render: (name, record) => (
    <div className="flex flex-col">
      <span className="text-sm font-medium text-[#101828]">{name || record.id}</span>
      <span className="text-[12px] text-[#667085]">{record.project_name}</span>
    </div>
  ),
};

const zoneColumn = {
  title: "Zone",
  dataIndex: "zone_name",
  key: "zone_name",
  render: (zone) => (
    <span className="inline-flex items-center gap-1 text-sm text-[#344054]">
      <EnvironmentOutlined className="text-[12px] text-[#98A2B3]" />
      {zone}
    </span>
  ),
};

const usageColumns = [
  {
    title: "Rate",
    dataIndex: "hourly_amount",
    key: "hourly_amount",
    align: "right",
    render: (amount) => <span className="text-sm text-[#344054]">{formatAmount(amount)} / hr</span>,
  },
  {
    title: "Time used",
    dataIndex: "total_usage_minutes",
    key: "total_usage_minutes",
    align: "right",
    render: (minutes) => <span className="text-sm text-[#344054]">{formatMinutes(minutes)}</span>,
  },
  {
    title: "This month",
    dataIndex: "month_usage",
    key: "month_usage",
    align: "right",
    sorter: (a, b) => a.month_usage - b.month_usage,
    render: (amount) => <span className="text-sm font-semibold text-[#101828]">{formatAmount(amount)}</span>,
  },
  {
    title: "Status",
    dataIndex: "status",
    key: "status",
    render: (status, record) => (
      <div className="flex flex-col gap-1 items-start">
        <StatusTag status={status} />
        <span className="text-[11px] text-[#98A2B3]">
          {status === "Active"
            ? `Since ${formatDateTime(record.created_time)}`
            : `Deleted ${formatDateTime(record.deleted_time)}`}
        </span>
      </div>
    ),
  },
];

// Columns per service: service-specific details between the zone and the usage
const COLUMNS = {
  instance: [
    nameColumn,
    zoneColumn,
    {
      title: "Flavor",
      dataIndex: "flavor_name",
      key: "flavor_name",
      render: (flavor, record) => (
        <div className="flex flex-col">
          <span className="text-sm text-[#344054]">{flavor}</span>
          <span className="text-[12px] text-[#667085]">{record.os_name}</span>
        </div>
      ),
    },
    ...usageColumns,
  ],
  network: [nameColumn, zoneColumn, ...usageColumns],
  volume: [
    nameColumn,
    zoneColumn,
    {
      title: "Type",
      dataIndex: "volume_type_name",
      key: "volume_type_name",
      render: (type, record) => (
        <div className="flex flex-col">
          <span className="text-sm text-[#344054]">{type}</span>
          <span className="text-[12px] text-[#667085]">{record.volume_size} GB</span>
        </div>
      ),
    },
    ...usageColumns,
  ],
};

const EmptyResources = ({ noun }) => (
  <div className="flex flex-col items-center gap-2 py-10">
    <div className="h-14 w-14 rounded-2xl bg-[#EEF0FF] flex items-center justify-center">
      <InboxOutlined className="text-[26px] text-[#5142D4]" />
    </div>
    <p className="text-sm font-semibold text-[#101828]">No {noun} billed</p>
    <p className="text-sm text-gray-500">Nothing to show for this month and zone.</p>
  </div>
);

function Billing() {
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const [month, setMonth] = useState(null); // null = current month
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("instance");
  const [zoneFilter, setZoneFilter] = useState("all");

  const fetchSummary = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      const res = await apiClient.get(BILLING_SUMMARY(accountId, month));
      setSummary(res?.data?.data ?? null);
    } catch (error) {
      setSummary(null);
      messageComponent("error", getErrorMessage(error, "Couldn't load billing."));
    } finally {
      setLoading(false);
    }
  }, [accountId, month]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const totals = summary?.totals ?? {};
  const byType = summary?.by_type ?? {};
  const byZone = summary?.by_zone ?? [];
  const isCurrentMonth = summary?.is_current_month ?? true;
  const monthLabel = formatMonth(summary?.month);
  const account = summary?.account;
  const payment = summary?.payment;
  const [payingInvoice, setPayingInvoice] = useState(null);

  const inZone = useCallback(
    (list = []) => (zoneFilter === "all" ? list : list.filter((r) => r.zone === zoneFilter)),
    [zoneFilter],
  );
  const filteredResources = useMemo(
    () => inZone(summary?.resources?.[activeTab]),
    [summary, activeTab, inZone],
  );

  const zoneColumns = [
    {
      title: "Zone",
      dataIndex: "zone_name",
      key: "zone_name",
      render: (name, record) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-[#F2F4F7] flex items-center justify-center">
            <EnvironmentOutlined className="text-[15px] text-[#475467]" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-medium text-[#101828]">{name}</span>
            <span className="text-[12px] text-[#667085]">{record.region || record.zone}</span>
          </div>
        </div>
      ),
    },
    ...SERVICES.map((service) => ({
      title: service.label,
      key: service.key,
      align: "right",
      render: (_, record) => {
        const counts = record[service.key] ?? EMPTY_COUNTS;
        return (
          <div className="flex flex-col items-end">
            <span className="text-sm font-medium text-[#101828]">{formatAmount(counts.month_usage)}</span>
            {isCurrentMonth && <span className="text-[12px] text-[#667085]">{counts.active} active</span>}
          </div>
        );
      },
    })),
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      align: "right",
      width: 200,
      render: (total) => {
        const share = percentOf(total, totals.month_usage);
        return (
          <div className="flex flex-col items-end gap-1">
            <span className="text-sm font-semibold text-[#101828]">
              {formatAmount(total)}
              <span className="text-[12px] font-normal text-[#667085]"> · {share}%</span>
            </span>
            <div className="w-[120px]">
              <ShareBar percent={share} color="#5142D4" />
            </div>
          </div>
        );
      },
    },
  ];

  const monthOptions = (summary?.months ?? []).map((m) => ({ value: m, label: formatMonth(m) }));

  return (
    <>
      <PageHeader
        showBreadcrumb={false}
        title="Billing"
        description="Hourly usage of your instances, networks and volumes."
      >
        <Select
          value={summary?.month}
          options={monthOptions}
          onChange={setMonth}
          loading={loading && !summary}
          style={{ width: 180 }}
          placeholder="Month"
        />
      </PageHeader>

      <div className="flex flex-col gap-5 mt-4">
        {/* What's owed and what happens next (months[0] is the current month) */}
        <PaymentBanner payment={payment} currentMonth={summary?.months?.[0]} onPay={setPayingInvoice} />

        {/* Account */}
        <div className={`${CARD} p-5 flex items-center gap-4`}>
          <div
            className="h-12 w-12 shrink-0 rounded-lg flex items-center justify-center text-white text-[20px] font-medium"
            style={{ backgroundColor: getAvatarColor(account?.name ?? "") }}
          >
            {account?.name?.[0]?.toUpperCase() ?? "-"}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[18px] leading-7 font-semibold text-[#101828] truncate">
              {account?.name ?? "-"}
            </p>
            <p className="text-sm text-gray-500 truncate">
              {account?.email ?? "-"} · Account {account?.account_id ?? accountId}
            </p>
          </div>
          <div className="flex gap-8 shrink-0">
            <div>
              <p className="text-sm text-gray-500">Billing type</p>
              <p className="text-[16px] font-semibold text-[#101828] capitalize">
                {account?.billing_type ?? "-"}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Charged</p>
              <p className="text-[16px] font-semibold text-[#101828]">Hourly</p>
            </div>
          </div>
        </div>

        {/* Month totals */}
        <div className="grid grid-cols-4 gap-4">
          <SummaryCard
            highlight
            icon={WalletOutlined}
            label={isCurrentMonth ? "Usage this month" : `Usage in ${monthLabel}`}
            value={formatAmount(totals.month_usage)}
            hint={monthLabel}
            loading={loading}
          />
          <SummaryCard
            icon={ThunderboltOutlined}
            label="Combined hourly rate"
            value={isCurrentMonth ? `${formatAmount(totals.hourly_rate)} / hr` : "-"}
            hint={
              !isCurrentMonth
                ? "Only for the current month"
                : totals.next_charge
                ? `Each resource is charged on its own hour. Next: ${formatAmount(
                    totals.next_charge.amount
                  )} at ${formatTime(totals.next_charge.at)}`
                : "Each resource is charged every hour from when it was created"
            }
            loading={loading}
          />
          <SummaryCard
            icon={LineChartOutlined}
            label={isCurrentMonth ? "Projected month end" : "All-time usage"}
            value={formatAmount(isCurrentMonth ? totals.projected : totals.amount_used)}
            hint={
              isCurrentMonth
                ? "Charged so far + each running resource's remaining full hours this month"
                : "Since the account was created"
            }
            loading={loading}
          />
          <SummaryCard
            icon={ClockCircleOutlined}
            label="Active resources"
            value={isCurrentMonth ? totals.active_resources ?? 0 : "-"}
            hint={isCurrentMonth ? "Instances, networks and volumes running" : "Only for the current month"}
            loading={loading}
          />
        </div>

        {/* Invoices and how postpaid billing works */}
        <InvoicesCard payment={payment} loading={loading} onPay={setPayingInvoice} />
        <BillingTimeline payment={payment} />

        {/* By service */}
        <div className="grid grid-cols-3 gap-4">
          {SERVICES.map((service) => (
            <ServiceCard
              key={service.key}
              service={service}
              counts={byType[service.key] ?? EMPTY_COUNTS}
              monthTotal={totals.month_usage}
              isCurrentMonth={isCurrentMonth}
              loading={loading}
            />
          ))}
        </div>

        {/* By zone */}
        <div className={`${CARD} p-5`}>
          <div className="mb-4">
            <p className="text-[16px] font-semibold text-[#101828]">Usage by zone</p>
            <p className="text-sm text-[#667085]">
              {isCurrentMonth
                ? "What each availability zone has cost this month, and what's running there now."
                : `What each availability zone cost in ${monthLabel}.`}
            </p>
          </div>
          <Table
            columns={zoneColumns}
            dataSource={byZone}
            rowKey="zone"
            loading={loading}
            pagination={false}
            size="middle"
          />
        </div>

        {/* Resources */}
        <div className={`${CARD} p-5`}>
          <div className="flex items-start justify-between gap-4 mb-2">
            <div>
              <p className="text-[16px] font-semibold text-[#101828]">Resources</p>
              <p className="text-sm text-[#667085]">
                {isCurrentMonth
                  ? "Everything running now, plus anything deleted after being charged this month."
                  : `Everything charged in ${monthLabel}.`}
              </p>
            </div>
            <Select
              value={zoneFilter}
              onChange={setZoneFilter}
              style={{ width: 180 }}
              options={[
                { value: "all", label: "All zones" },
                ...byZone.map((z) => ({ value: z.zone, label: z.zone_name })),
              ]}
            />
          </div>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={SERVICES.map((service) => ({
              key: service.key,
              label: `${service.label} (${inZone(summary?.resources?.[service.key]).length})`,
            }))}
          />
          <Table
            columns={COLUMNS[activeTab]}
            dataSource={filteredResources}
            rowKey="id"
            loading={loading}
            size="middle"
            pagination={filteredResources.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
            locale={{ emptyText: <EmptyResources noun={SERVICES.find((s) => s.key === activeTab)?.noun} /> }}
          />
        </div>
      </div>

      {payingInvoice && (
        <PayInvoiceModal
          invoice={payingInvoice}
          accountId={accountId}
          onClose={() => setPayingInvoice(null)}
          onPaid={() => {
            setPayingInvoice(null);
            fetchSummary();
          }}
        />
      )}
    </>
  );
}

export default Billing;
