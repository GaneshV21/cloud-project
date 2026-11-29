import React, { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ConfigProvider, Drawer, Spin, Typography } from "antd";
import {
  ArrowDownOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  BarChartOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  EditOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { CustomSecondaryButton } from "../../../utils/custom-input";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import {
  ACTIVITY_OVERVIEW,
  ACTIVITY_RECENT,
  PROFILE_CHANGE_PASSWORD,
  PROFILE_GET,
  PROFILE_UPDATE,
} from "../../../utils/api-endpoints";
import { clearToken, setUser } from "../../../redux/AuthSlice";
import { useNavigate } from "react-router-dom";
import EditProfileModal from "./EditProfileModal";
import ChangePasswordModal from "./ChangePasswordModal";
import { messageComponent } from "../../../utils/message-component";

const RANGES = [7, 30, 90];
const RECENT_LIMIT = 5;
const ALL_LIMIT = 100;

// Dot color per activity category
const CATEGORY_COLORS = {
  login: "#C026D3",
  create: "#5142D4",
  update: "#F79009",
  delete: "#F04438",
  access: "#06AED4",
  security: "#079455",
};

const formatMonthYear = (date) =>
  date ? new Date(date).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "-";

const formatDateTime = (date) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "-";

// "2 hours ago", "1 day ago", "just now"
const timeAgo = (date) => {
  const seconds = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    const value = Math.floor(seconds / size);
    if (value >= 1) return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
  }
  return "just now";
};

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

const Card = ({ icon, title, extra, children, className = "" }) => (
  <div
    className={`bg-white rounded-xl border-solid border-[1px] border-[#EAECF0] p-5 ${className}`}
  >
    <div className="flex items-center justify-between mb-4">
      <p className="flex items-center gap-2 text-[16px] font-semibold text-[#181D27]">
        <span className="text-[#5142D4] text-[18px]">{icon}</span>
        {title}
      </p>
      {extra}
    </div>
    {children}
  </div>
);

const InfoRow = ({ label, children }) => (
  <div className="flex items-start gap-4 py-[10px] border-solid border-0 border-b-[1px] border-[#F2F4F7] last:border-b-0">
    <span className="w-[140px] shrink-0 text-sm text-[#667085]">{label}</span>
    <span className="text-sm text-[#101828] font-medium min-w-0 break-words">
      {children || <span className="text-[#98A2B3] font-normal">Not added</span>}
    </span>
  </div>
);

// Tiny area chart of a per-day series
const Sparkline = ({ series = [], color }) => {
  const width = 160;
  const height = 40;
  const max = Math.max(...series, 1);
  const step = series.length > 1 ? width / (series.length - 1) : width;
  const points = series.map((v, i) => [i * step, height - 4 - (v / max) * (height - 8)]);
  if (!points.length) return <div style={{ height }} />;
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="w-full h-[40px]">
      <path d={area} fill={color} fillOpacity="0.12" />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
};

const StatColumn = ({ label, metric, color, loading }) => {
  const change = metric?.change_pct;
  const up = change !== null && change !== undefined && change >= 0;
  return (
    <div className="flex flex-col gap-2 px-5 first:pl-0 border-solid border-0 border-l-[1px] border-[#EAECF0] first:border-l-0">
      <p className="text-sm text-[#667085]">{label}</p>
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] leading-8 font-semibold text-[#101828]">
          {loading ? <Spin size="small" /> : metric?.total ?? 0}
        </span>
        {!loading && change !== null && change !== undefined && (
          <span
            className={`flex items-center gap-[2px] text-[12px] font-medium ${
              up ? "text-[#079455]" : "text-[#D92D20]"
            }`}
          >
            {up ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
            {Math.abs(change)}%
          </span>
        )}
      </div>
      <Sparkline series={metric?.series} color={color} />
    </div>
  );
};

const ActivityItem = ({ log }) => (
  <div className="flex items-center gap-3 py-3 border-solid border-0 border-b-[1px] border-[#F2F4F7] last:border-b-0">
    <span
      className="h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: CATEGORY_COLORS[log.category] ?? "#98A2B3" }}
    />
    <span className="flex-1 text-sm text-[#101828] truncate">{log.message}</span>
    <span className="text-[13px] text-[#667085] shrink-0" title={formatDateTime(log.createdAt)}>
      {timeAgo(log.createdAt)}
    </span>
  </div>
);

function Profile() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const accountId = user?.account_id;
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [range, setRange] = useState(30);
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [recent, setRecent] = useState([]);
  const [allActivity, setAllActivity] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!accountId) return;
    setProfileLoading(true);
    try {
      const res = await apiClient.get(PROFILE_GET(accountId));
      setProfile(res?.data?.data ?? null);
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't load your profile."));
    } finally {
      setProfileLoading(false);
    }
  }, [accountId]);

  const fetchRecent = useCallback(async () => {
    if (!accountId) return;
    try {
      const res = await apiClient.get(ACTIVITY_RECENT(accountId, RECENT_LIMIT));
      setRecent(res?.data?.data ?? []);
    } catch (error) {
      setRecent([]);
    }
  }, [accountId]);

  useEffect(() => {
    fetchProfile();
    fetchRecent();
  }, [fetchProfile, fetchRecent]);

  useEffect(() => {
    if (!accountId) return;
    setOverviewLoading(true);
    apiClient
      .get(ACTIVITY_OVERVIEW(accountId, range))
      .then((res) => setOverview(res?.data?.data ?? null))
      .catch((error) => messageComponent("error", getErrorMessage(error, "Couldn't load activity.")))
      .finally(() => setOverviewLoading(false));
  }, [accountId, range]);

  const openAllActivity = async () => {
    setAllActivity({ loading: true, logs: [] });
    try {
      const res = await apiClient.get(ACTIVITY_RECENT(accountId, ALL_LIMIT));
      setAllActivity({ loading: false, logs: res?.data?.data ?? [] });
    } catch (error) {
      setAllActivity(null);
      messageComponent("error", getErrorMessage(error, "Couldn't load activity."));
    }
  };

  // Modals stay open (with the input) if a request fails
  const saveProfile = async (payload) => {
    try {
      const res = await apiClient.put(PROFILE_UPDATE(accountId), payload);
      const updated = res?.data?.data;
      setProfile(updated);
      // Keep the top bar's name in sync
      const nextUser = { ...user, name: updated?.name ?? user?.name };
      dispatch(setUser(nextUser));
      localStorage.setItem("user", JSON.stringify(nextUser));
      messageComponent("success", res?.data?.message || "Profile updated.");
      setEditOpen(false);
      fetchRecent();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't update your profile."));
    }
  };

  const changePassword = async (payload) => {
    try {
      await apiClient.put(PROFILE_CHANGE_PASSWORD(accountId), payload);
      messageComponent("success", "Password changed. Please log in again with your new password.");
      setPasswordOpen(false);
      // Sign out (clears the token and saved user), same as Logout in the top bar
      dispatch(clearToken());
      navigate("/login");
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't change your password."));
    }
  };

  if (profileLoading && !profile) {
    return (
      <div className="flex justify-center py-20">
        <Spin />
      </div>
    );
  }

  const location = [profile?.state, profile?.country].filter(Boolean).join(", ");

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4" } }}>
      <div className="flex flex-col gap-5 pb-5">
        {/* Banner */}
        <div className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-r from-[#E9E7FC] via-[#C9C3F6] to-[#9E94EE]">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/20" />
          <div className="absolute right-40 -bottom-24 h-56 w-56 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-6">
            <div className="h-[110px] w-[110px] shrink-0 rounded-full border-solid border-[4px] border-white bg-[#5142D4] flex items-center justify-center text-white text-[38px] font-semibold shadow-md">
              {initials(profile?.name)}
            </div>
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <p className="text-[26px] leading-8 font-semibold text-[#101828] truncate">
                {profile?.name}
              </p>
              <p className="text-[15px] text-[#344054] truncate">{profile?.email}</p>
              <span className="self-start px-2 py-[1px] rounded-md text-[12px] font-medium bg-[#DCFAE6] text-[#067647]">
                {profile?.role}
              </span>
              <p className="flex items-center gap-2 text-[13px] text-[#475467] mt-1">
                <CalendarOutlined />
                Member since · {formatMonthYear(profile?.member_since)}
              </p>
            </div>
            <CustomSecondaryButton
              label="Edit Profile"
              icon={<EditOutlined />}
              className="self-start"
              onClick={() => setEditOpen(true)}
            />
          </div>
        </div>

        {/* Personal information + security */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <Card icon={<UserOutlined />} title="Personal Information">
            <InfoRow label="Full Name">{profile?.name}</InfoRow>
            <InfoRow label="Email Address">{profile?.email}</InfoRow>
            <InfoRow label="Phone Number">{profile?.phone}</InfoRow>
            <InfoRow label="Organization">{profile?.organization}</InfoRow>
            <InfoRow label="Role">{profile?.role}</InfoRow>
            <InfoRow label="Location">{location}</InfoRow>
          </Card>

          <Card icon={<SafetyCertificateOutlined />} title="Account Security">
            <div className="flex items-center justify-between gap-3 py-[10px] border-solid border-0 border-b-[1px] border-[#F2F4F7]">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-[#101828]">Password</span>
                <span className="text-[13px] text-[#667085]">
                  {profile?.password_changed_at
                    ? `Last changed on ${formatDateTime(profile.password_changed_at)}`
                    : "Not changed since the account was created"}
                </span>
              </div>
              <CustomSecondaryButton label="Change" onClick={() => setPasswordOpen(true)} />
            </div>
            <div className="flex items-center justify-between gap-3 py-[10px] border-solid border-0 border-b-[1px] border-[#F2F4F7]">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-[#101828]">Account ID</span>
                <span className="text-[13px] text-[#667085]">
                  {profile?.is_superuser
                    ? "Share it with sub-users so they can log in"
                    : "The account you belong to"}
                </span>
              </div>
              <Typography.Text copyable className="font-semibold !text-[#5142D4]">
                {profile?.account_id}
              </Typography.Text>
            </div>
            <div className="flex items-center justify-between gap-3 py-[10px]">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-[#101828]">Account type</span>
                <span className="text-[13px] text-[#667085]">
                  {profile?.is_superuser
                    ? "Full access to every project, user and role"
                    : "Access set by your account owner"}
                </span>
              </div>
              <span className="px-2 py-[1px] rounded-md text-[12px] font-medium bg-[#EEF0FF] text-[#5142D4]">
                {profile?.is_superuser ? "Root user" : "Sub-user"}
              </span>
            </div>
          </Card>
        </div>

        {/* Activity overview */}
        <Card
          icon={<BarChartOutlined />}
          title="Activity Overview"
          extra={
            <div className="flex gap-1">
              {RANGES.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-3 h-7 rounded-md text-[12px] font-medium cursor-pointer border-solid border-[1px] ${
                    range === r
                      ? "bg-[#5142D4] border-[#5142D4] text-white"
                      : "bg-white border-[#EAECF0] text-[#344054] hover:border-[#5142D4]"
                  }`}
                >
                  {r}D
                </button>
              ))}
            </div>
          }
        >
          <div className="grid grid-cols-3">
            <StatColumn label="Total Logins" metric={overview?.logins} color="#5142D4" loading={overviewLoading} />
            <StatColumn label="Projects Accessed" metric={overview?.projects_accessed} color="#7C3AED" loading={overviewLoading} />
            <StatColumn label="Changes Made" metric={overview?.changes} color="#0E9384" loading={overviewLoading} />
          </div>
          <p className="text-[12px] text-[#98A2B3] mt-3">
            Compared with the {range} days before. Changes are creates, updates and deletes.
          </p>
        </Card>

        {/* Recent activity */}
        <Card
          icon={<ClockCircleOutlined />}
          title="Recent Activity"
          extra={
            recent.length > 0 && (
              <button
                type="button"
                onClick={openAllActivity}
                className="flex items-center gap-1 text-[13px] font-medium text-[#5142D4] bg-transparent border-0 cursor-pointer hover:underline"
              >
                View All <ArrowRightOutlined />
              </button>
            )
          }
        >
          {recent.length ? (
            recent.map((log, i) => <ActivityItem key={`${log.createdAt}-${i}`} log={log} />)
          ) : (
            <p className="text-sm text-[#667085] py-4 text-center">
              No activity yet. Your logins and changes will show up here.
            </p>
          )}
        </Card>
      </div>

      {editOpen && (
        <EditProfileModal
          open={editOpen}
          profile={profile}
          onClose={() => setEditOpen(false)}
          onSave={saveProfile}
        />
      )}
      {passwordOpen && (
        <ChangePasswordModal
          open={passwordOpen}
          onClose={() => setPasswordOpen(false)}
          onSave={changePassword}
        />
      )}
      <Drawer
        open={!!allActivity}
        onClose={() => setAllActivity(null)}
        size={480}
        title="All Activity"
      >
        {allActivity?.loading ? (
          <div className="flex justify-center py-10">
            <Spin />
          </div>
        ) : (
          <>
            {allActivity?.logs.map((log, i) => (
              <ActivityItem key={`${log.createdAt}-${i}`} log={log} />
            ))}
            <p className="text-[12px] text-[#98A2B3] mt-3">
              Showing your latest {allActivity?.logs.length ?? 0} actions.
            </p>
          </>
        )}
      </Drawer>
    </ConfigProvider>
  );
}

export default Profile;
