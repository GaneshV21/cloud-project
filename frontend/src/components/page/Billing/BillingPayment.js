import React, { useState } from "react";
import { Table } from "antd";
import {
  CalendarOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  CreditCardOutlined,
  DeleteOutlined,
  ExclamationCircleFilled,
  FileTextOutlined,
  PauseCircleOutlined,
  WarningFilled,
} from "@ant-design/icons";
import FormModal from "../../../utils/form-modal";
import { CustomButton, CustomSecondaryButton } from "../../../utils/custom-input";
import { formatAmount } from "../../../utils/common";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { BILLING_PAY } from "../../../utils/api-endpoints";
import { messageComponent } from "../../../utils/message-component";

const CARD = "bg-white border-solid border-[1px] border-[#EAECF0] rounded-xl";

const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-";

// "2026-11" -> "November 2026"
const formatMonth = (month) => {
  if (!month) return "";
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

// 1st of the month after the current one: when this month's usage is invoiced
const nextInvoiceDate = (month) => {
  if (!month) return null;
  const [year, mon] = month.split("-").map(Number);
  return new Date(year, mon, 1);
};

const isOverdue = (invoice) => invoice.status === "Unpaid" && new Date(invoice.due_date) < new Date();

// ---------- Status banner ----------

const BANNERS = {
  active: { icon: CheckCircleFilled, box: "bg-[#ECFDF3] border-[#ABEFC6]", iconColor: "text-[#17B26A]", title: "text-[#067647]" },
  due: { icon: ClockCircleOutlined, box: "bg-[#FFFAEB] border-[#FEDF89]", iconColor: "text-[#DC6803]", title: "text-[#93370D]" },
  suspended: { icon: ExclamationCircleFilled, box: "bg-[#FEF3F2] border-[#FECDCA]", iconColor: "text-[#D92D20]", title: "text-[#912018]" },
  terminated: { icon: CloseCircleFilled, box: "bg-[#FEF3F2] border-[#FDA29B]", iconColor: "text-[#B42318]", title: "text-[#912018]" },
};

export function PaymentBanner({ payment, currentMonth, onPay }) {
  if (!payment) return null;
  const { state, outstanding, oldest_unpaid: oldest, timeline, warned, terminated_at } = payment;
  const style = BANNERS[state] ?? BANNERS.active;
  const Icon = style.icon;

  let title;
  let text;
  if (state === "active") {
    title = "No payment due";
    text = `This month's usage is billed as you go. It will be invoiced on ${formatDate(
      nextInvoiceDate(currentMonth),
    )}, and you'll have ${payment.rules.due_days} days to pay it.`;
  } else if (state === "due") {
    title = `${formatAmount(outstanding)} due by ${formatDate(timeline?.due_date)}`;
    text = `Invoice for ${formatMonth(oldest?.month)}. Pay before the due date to keep your resources running.`;
  } else if (state === "suspended") {
    title = warned
      ? `Final notice: resources will be deleted on ${formatDate(timeline?.terminate_on)}`
      : "Account suspended for an unpaid invoice";
    text = `Your instances were shut off and you can't create or start resources. Pay ${formatAmount(
      outstanding,
    )} to lift the suspension straight away. If it's still unpaid on ${formatDate(
      timeline?.terminate_on,
    )}, all instances, volumes and networks are deleted.`;
  } else {
    title = "Account terminated for non-payment";
    text = `Your instances, volumes and networks were deleted on ${formatDate(
      terminated_at,
    )}. Pay ${formatAmount(outstanding)} to clear the balance and create resources again.`;
  }

  return (
    <div className={`rounded-xl border-solid border-[1px] p-4 flex items-start gap-3 ${style.box}`}>
      <Icon className={`text-[20px] mt-[2px] ${style.iconColor}`} />
      <div className="flex-1 min-w-0">
        <p className={`text-[15px] font-semibold ${style.title}`}>{title}</p>
        <p className="text-sm text-[#475467] mt-[2px]">{text}</p>
      </div>
      {state !== "active" && oldest && (
        <div className="shrink-0">
          <CustomButton
            label={`Pay ${formatAmount(outstanding)}`}
            icon={<CreditCardOutlined />}
            onClick={() => onPay(payment.invoices.find((inv) => inv.invoice_id === oldest.invoice_id))}
          />
        </div>
      )}
    </div>
  );
}

// ---------- How postpaid billing works ----------

export function BillingTimeline({ payment }) {
  const rules = payment?.rules;
  if (!rules) return null;
  const taxPercent = Math.round((rules.gst_rate + rules.sgst_rate) * 100);
  const state = payment.state;
  // Which step the account is on
  const current = { active: 0, due: 2, suspended: payment.warned ? 4 : 3, terminated: 5 }[state] ?? 0;

  const steps = [
    { icon: ClockCircleOutlined, title: "During the month", text: "Resources are charged every hour they run." },
    { icon: FileTextOutlined, title: "1st of next month", text: `Last month is invoiced: usage + ${taxPercent}% GST.` },
    { icon: CalendarOutlined, title: `Within ${rules.due_days} days`, text: "Pay the invoice. Nothing changes for you." },
    { icon: PauseCircleOutlined, title: `Day ${rules.due_days} if unpaid`, text: "Account suspended, instances shut off." },
    { icon: WarningFilled, title: `Day ${rules.warning_days}`, text: "Final notice before deletion." },
    { icon: DeleteOutlined, title: `Day ${rules.terminate_days}`, text: "Instances, volumes and networks deleted." },
  ];

  return (
    <div className={`${CARD} p-5`}>
      <p className="text-[16px] font-semibold text-[#101828]">How postpaid billing works</p>
      <p className="text-sm text-[#667085] mb-4">
        You use resources first and pay once a month. Paying lifts a suspension immediately.
      </p>
      <div className="grid grid-cols-6 gap-3">
        {steps.map((step, i) => {
          const Icon = step.icon;
          const danger = i >= 3;
          const isCurrent = i === current;
          return (
            <div
              key={step.title}
              className={`relative rounded-xl p-3 border-solid border-[1px] ${
                isCurrent
                  ? danger
                    ? "border-[#F04438] bg-[#FEF3F2]"
                    : "border-[#5142D4] bg-[#F8F7FF]"
                  : "border-[#EAECF0] bg-[#F9FAFB]"
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span
                  className={`h-6 w-6 rounded-full text-[12px] font-semibold flex items-center justify-center ${
                    danger ? "bg-[#FEE4E2] text-[#D92D20]" : "bg-[#EEF0FF] text-[#5142D4]"
                  }`}
                >
                  {i + 1}
                </span>
                <Icon className={danger ? "text-[#D92D20]" : "text-[#5142D4]"} />
              </div>
              <p className="text-[13px] font-semibold text-[#101828]">{step.title}</p>
              <p className="text-[12px] text-[#667085] mt-1">{step.text}</p>
              {isCurrent && (
                <span
                  className={`absolute top-2 right-2 text-[10px] font-semibold px-2 rounded-full ${
                    danger ? "bg-[#D92D20] text-white" : "bg-[#5142D4] text-white"
                  }`}
                >
                  You're here
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Invoices ----------

const InvoiceStatus = ({ invoice }) => {
  const paid = invoice.status === "Paid";
  const overdue = isOverdue(invoice);
  const cls = paid
    ? "bg-[#ECFDF3] text-[#067647]"
    : overdue
      ? "bg-[#FEF3F2] text-[#B42318]"
      : "bg-[#FFFAEB] text-[#B54708]";
  return (
    <span className={`inline-flex px-2 py-[2px] rounded-full text-[12px] font-medium ${cls}`}>
      {paid ? "Paid" : overdue ? "Overdue" : "Unpaid"}
    </span>
  );
};

export function InvoicesCard({ payment, loading, onPay }) {
  const invoices = payment?.invoices ?? [];
  const columns = [
    {
      title: "Invoice",
      dataIndex: "invoice_id",
      key: "invoice_id",
      render: (id, inv) => (
        <div className="flex flex-col">
          <span className="text-sm font-medium text-[#101828]">{formatMonth(inv.month)}</span>
          <span className="text-[12px] text-[#667085]">{id}</span>
        </div>
      ),
    },
    { title: "Issued", dataIndex: "issue_date", key: "issue_date", render: (d) => formatDate(d) },
    { title: "Due", dataIndex: "due_date", key: "due_date", render: (d) => formatDate(d) },
    {
      title: "Usage",
      dataIndex: "sub_total",
      key: "sub_total",
      align: "right",
      render: (v) => formatAmount(v),
    },
    {
      title: "GST",
      key: "tax",
      align: "right",
      render: (_, inv) => formatAmount((inv.gst || 0) + (inv.sgst || 0)),
    },
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      align: "right",
      render: (v) => <span className="font-semibold text-[#101828]">{formatAmount(v)}</span>,
    },
    { title: "Status", key: "status", render: (_, inv) => <InvoiceStatus invoice={inv} /> },
    {
      title: "",
      key: "pay",
      align: "right",
      render: (_, inv) =>
        inv.status === "Paid" ? (
          <span className="text-[12px] text-[#667085]">Paid {formatDate(inv.paid_at)}</span>
        ) : (
          <CustomButton label="Pay" size="small" onClick={() => onPay(inv)} />
        ),
    },
  ];

  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-[16px] font-semibold text-[#101828]">Invoices</p>
          <p className="text-sm text-[#667085]">One invoice per month, issued on the 1st for the month before.</p>
        </div>
        {payment?.outstanding > 0 && (
          <div className="text-right">
            <p className="text-[12px] text-[#667085]">Outstanding</p>
            <p className="text-[18px] font-semibold text-[#B42318]">{formatAmount(payment.outstanding)}</p>
          </div>
        )}
      </div>
      <Table
        columns={columns}
        dataSource={invoices}
        rowKey="invoice_id"
        loading={loading}
        size="middle"
        pagination={invoices.length > 6 ? { pageSize: 6, showSizeChanger: false } : false}
        locale={{
          emptyText: (
            <div className="flex flex-col items-center gap-2 py-8">
              <FileTextOutlined className="text-[26px] text-[#5142D4]" />
              <p className="text-sm font-semibold text-[#101828]">No invoices yet</p>
              <p className="text-sm text-gray-500">Your first invoice is issued on the 1st of next month.</p>
            </div>
          ),
        }}
      />
    </div>
  );
}

// ---------- Pay modal ----------

export function PayInvoiceModal({ invoice, accountId, onClose, onPaid }) {
  const [paying, setPaying] = useState(false);
  if (!invoice) return null;

  const pay = async () => {
    setPaying(true);
    try {
      const res = await apiClient.post(BILLING_PAY(accountId, invoice.invoice_id));
      messageComponent("success", res?.data?.message || "Invoice paid.");
      onPaid();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't pay the invoice."));
    } finally {
      setPaying(false);
    }
  };

  const rows = [
    ["Compute", invoice.by_type?.instance],
    ["Network", invoice.by_type?.network],
    ["Volume", invoice.by_type?.volume],
  ];

  return (
    <FormModal
      icon={CreditCardOutlined}
      open={!!invoice}
      onCancel={paying ? undefined : onClose}
      width={460}
      title={<>Pay Invoice</>}
      description={<>{formatMonth(invoice.month)} · {invoice.invoice_id}</>}
      footer={
        <div className="flex justify-end gap-2">
          <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={paying} />
          <CustomButton label={`Pay ${formatAmount(invoice.total)}`} onClick={pay} loading={paying} />
        </div>
      }
    >
      <div className="flex flex-col gap-2 mt-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between text-[#475467]">
            <span>{label}</span>
            <span>{formatAmount(value)}</span>
          </div>
        ))}
        <div className="flex justify-between pt-2 mt-1 border-solid border-0 border-t-[1px] border-[#EAECF0] text-[#344054]">
          <span>Usage</span>
          <span>{formatAmount(invoice.sub_total)}</span>
        </div>
        <div className="flex justify-between text-[#475467]">
          <span>GST (9%)</span>
          <span>{formatAmount(invoice.gst)}</span>
        </div>
        <div className="flex justify-between text-[#475467]">
          <span>SGST (9%)</span>
          <span>{formatAmount(invoice.sgst)}</span>
        </div>
        <div className="flex justify-between pt-2 mt-1 border-solid border-0 border-t-[1px] border-[#EAECF0] text-[16px] font-semibold text-[#101828]">
          <span>Total</span>
          <span>{formatAmount(invoice.total)}</span>
        </div>
        <p className="text-[12px] text-[#667085] mt-2 p-3 rounded-lg bg-[#F9FAFB]">
          Demo payment: no card is charged. The invoice is marked paid and any suspension is lifted.
          Shut-off instances stay off until you start them.
        </p>
      </div>
    </FormModal>
  );
}
