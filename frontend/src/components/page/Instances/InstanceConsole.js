import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "antd";
import { useSelector } from "react-redux";
import {
  ClockCircleOutlined,
  CloseOutlined,
  DesktopOutlined,
  GlobalOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { INSTANCE_CONSOLE } from "../../../utils/api-endpoints";

// 3725 -> "1h 2m"
const formatUptime = (seconds = 0) => {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
};

// Colors for boot log lines
const lineClass = (line) => {
  if (line.startsWith("[  OK  ]")) return "text-[#D1FADF]";
  if (/error|fail/i.test(line)) return "text-[#FDA29B]";
  if (line.startsWith("[")) return "text-[#98A2B3]";
  if (line.startsWith("cloud-init")) return "text-[#B2DDFF]";
  return "text-[#F2F4F7]";
};

// connecting | connected | error
const STATUS = {
  connecting: { label: "Connecting", dot: "bg-[#FDB022] animate-pulse", text: "text-[#FEC84B]" },
  connected: { label: "Connected", dot: "bg-[#32D583] animate-pulse", text: "text-[#6CE9A6]" },
  error: { label: "Unavailable", dot: "bg-[#F97066]", text: "text-[#FDA29B]" },
};

// Sample serial console: shows the instance's boot log and a login prompt
function InstanceConsole({ open, instance, projectId, onClose }) {
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const [state, setState] = useState("connecting");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(0); // log lines revealed so far
  const bodyRef = useRef(null);

  const connect = useCallback(async () => {
    setState("connecting");
    setShown(0);
    setError("");
    try {
      const res = await apiClient.get(INSTANCE_CONSOLE(accountId, projectId, instance.instance_id));
      setData(res?.data?.data ?? null);
      setState("connected");
    } catch (err) {
      setData(null);
      setError(getErrorMessage(err, "Couldn't connect to the console."));
      setState("error");
    }
  }, [accountId, projectId, instance?.instance_id]);

  useEffect(() => {
    if (open) connect();
  }, [open, connect]);

  // Print the boot log a line at a time, like a real console
  useEffect(() => {
    if (state !== "connected" || !data || shown >= data.log.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 60);
    return () => clearTimeout(timer);
  }, [state, data, shown]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [shown]);

  const status = STATUS[state];
  const done = data && shown >= data.log.length;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={880}
      centered
      destroyOnHidden
      styles={{ content: { padding: 0, overflow: "hidden", borderRadius: 14, background: "#0C111D" } }}
    >
      {/* Title bar */}
      <div className="flex items-center gap-3 px-4 py-3 bg-[#161B26] border-solid border-0 border-b-[1px] border-[#1F242F]">
        <div className="flex gap-[6px]">
          <span className="h-3 w-3 rounded-full bg-[#F97066]" />
          <span className="h-3 w-3 rounded-full bg-[#FDB022]" />
          <span className="h-3 w-3 rounded-full bg-[#32D583]" />
        </div>
        <DesktopOutlined className="text-[#94969C] ml-1" />
        <span className="text-sm font-semibold text-[#F5F5F6]">{instance?.name}</span>
        <span className="text-[12px] text-[#85888E]">{data?.console_type ?? "Serial console"}</span>
        <span className={`ml-auto inline-flex items-center gap-2 text-[12px] font-medium ${status.text}`}>
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.label}
        </span>
        <button
          type="button"
          onClick={connect}
          title="Reconnect"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[#94969C] hover:bg-[#1F242F] hover:text-white cursor-pointer bg-transparent border-0"
        >
          <ReloadOutlined spin={state === "connecting"} />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          className="h-7 w-7 rounded-md flex items-center justify-center text-[#94969C] hover:bg-[#1F242F] hover:text-white cursor-pointer bg-transparent border-0"
        >
          <CloseOutlined />
        </button>
      </div>

      {/* Instance info */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-[#0C111D] border-solid border-0 border-b-[1px] border-[#1F242F]">
        {[
          { icon: GlobalOutlined, text: data?.ip ?? instance?.ip ?? "-" },
          { icon: DesktopOutlined, text: data?.os ?? instance?.os ?? "-" },
          { icon: ClockCircleOutlined, text: data ? `Up ${formatUptime(data.uptime_seconds)}` : "Up -" },
        ].map(({ icon: Icon, text }) => (
          <span
            key={text}
            className="inline-flex items-center gap-1 px-2 py-[2px] rounded-md bg-[#161B26] text-[12px] text-[#CECFD2]"
          >
            <Icon className="text-[11px] text-[#85888E]" />
            {text}
          </span>
        ))}
        {data && (
          <span className="ml-auto text-[11px] text-[#61646C]">
            Connected at {new Date(data.connected_at).toLocaleTimeString("en-IN")}
          </span>
        )}
      </div>

      {/* Terminal */}
      <div
        ref={bodyRef}
        className="h-[420px] overflow-y-auto px-4 py-3 font-mono text-[12.5px] leading-[20px] whitespace-pre-wrap break-all"
      >
        {state === "connecting" && (
          <p className="text-[#85888E]">
            Connecting to {instance?.name}...
            <span className="inline-block w-[8px] h-[14px] bg-[#85888E] ml-1 align-middle animate-pulse" />
          </p>
        )}
        {state === "error" && (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-center font-sans">
            <div className="h-12 w-12 rounded-full bg-[#55160C] flex items-center justify-center">
              <DesktopOutlined className="text-[20px] text-[#FDA29B]" />
            </div>
            <p className="text-[15px] font-semibold text-[#F5F5F6]">Console unavailable</p>
            <p className="text-[13px] text-[#94969C] max-w-[360px]">{error}</p>
            <button
              type="button"
              onClick={connect}
              className="mt-1 px-3 py-[6px] rounded-lg bg-[#1F242F] text-[13px] text-[#F5F5F6] cursor-pointer border-0 hover:bg-[#333741]"
            >
              Try again
            </button>
          </div>
        )}
        {state === "connected" && data && (
          <>
            {data.log.slice(0, shown).map((line, i) => (
              <div key={i} className={lineClass(line)}>
                {line || " "}
              </div>
            ))}
            {done && (
              <div className="text-[#F2F4F7]">
                {data.prompt}{" "}
                <span className="inline-block w-[8px] h-[15px] bg-[#F2F4F7] align-middle animate-pulse" />
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161B26] border-solid border-0 border-t-[1px] border-[#1F242F]">
        <span className="text-[11px] text-[#61646C]">
          Preview console · log in with the SSH keypair "{instance?.keypair || "-"}" over {data?.ip ?? instance?.ip ?? "the instance IP"}
        </span>
        <span className="text-[11px] text-[#61646C]">{data?.hostname ?? ""}</span>
      </div>
    </Modal>
  );
}

export default InstanceConsole;
