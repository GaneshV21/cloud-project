import React, { useState } from "react";
import { LeftSideSection } from "./LeftSideSection";
import { Typography } from "antd";
import { TeamOutlined, UserOutlined } from "@ant-design/icons";
import {
  CustomButton,
  CustomInput,
  CustomInputPassword,
} from "../../../utils/custom-input";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { LOGIN, SUBUSER_LOGIN } from "../../../utils/api-endpoints";
import { getErrorMessage } from "../../../utils/api-client";
import { useDispatch } from "react-redux";
import { setToken, setUser } from "../../../redux/AuthSlice";
import { messageComponent } from "../../../utils/message-component";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same rules as the backend: 8+ characters, a capital letter, a number, any special character
const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const ACCOUNT_ID_REGEX = /^\d{10}$/;

// Root user: email + password. Sub-user: account ID + email + password.
const LOGIN_TYPES = [
  { key: "root", label: "Root user", icon: <UserOutlined />, hint: "Account owner" },
  { key: "subuser", label: "Sub-user", icon: <TeamOutlined />, hint: "Added by an account owner" },
];

const Label = ({ children }) => (
  <Typography className="text-[14px] font-medium text-[#344054] my-2">
    {children} <span className="text-red-500">*</span>
  </Typography>
);

const FieldError = ({ children }) => (
  <Typography className="text-[12px] text-[#F04438]">{children}</Typography>
);

function Login() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [loginType, setLoginType] = useState("root");
  const [accountId, setAccountId] = useState({ value: "", isError: false });
  const [email, setEmail] = useState({ value: "", isError: false });
  const [password, setPassword] = useState({ value: "", isError: false });
  const [loading, setLoading] = useState(false);
  const isSubUser = loginType === "subuser";

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "accountId") {
      // Digits only, up to 10
      const digits = value.replace(/\D/g, "").slice(0, 10);
      setAccountId({ value: digits, isError: digits.length > 0 && !ACCOUNT_ID_REGEX.test(digits) });
    } else if (name === "email") {
      setEmail({ value: value, isError: !EMAIL_REGEX.test(value) });
    } else if (name === "password") {
      setPassword({ value: value, isError: !PASSWORD_REGEX.test(value) });
    }
  };

  const canSubmit =
    email.value &&
    password.value &&
    !email.isError &&
    !password.isError &&
    (!isSubUser || ACCOUNT_ID_REGEX.test(accountId.value));

  const handleSubmit = async () => {
    if (!canSubmit || loading) return;
    setLoading(true);
    try {
      const data = isSubUser
        ? await axios.post(SUBUSER_LOGIN, {
            account_id: accountId.value,
            email: email.value,
            password: password.value,
          })
        : await axios.post(LOGIN, { email: email.value, password: password.value });
      const user = data?.data?.data || {};
      localStorage.setItem("token", user.token);
      localStorage.setItem("user", JSON.stringify(user));
      dispatch(setToken(user.token));
      dispatch(setUser(user));
      messageComponent("success", `Welcome back, ${user.name ?? ""}`.trim());
      navigate("/dashboard");
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't log in."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex">
      <div className="w-[55%] bg-container relative flex justify-center ">
        <LeftSideSection />
      </div>
      <div className="w-[45%] flex justify-center items-center px-8">
        <div className="w-full max-w-[450px]">
          <Typography className="text-[30px] font-semibold text-[#1D2939]">
            Welcome Back
          </Typography>
          <Typography className="text-[14px] text-[#667085] mt-2 mb-6">
            login to your account
          </Typography>

          {/* Root user / sub-user */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F2F4F7] mb-4">
            {LOGIN_TYPES.map((type) => {
              const selected = type.key === loginType;
              return (
                <button
                  type="button"
                  key={type.key}
                  onClick={() => setLoginType(type.key)}
                  className={`flex flex-col items-center py-2 rounded-lg cursor-pointer border-0 transition-colors ${
                    selected ? "bg-white shadow-sm" : "bg-transparent hover:bg-white/60"
                  }`}
                >
                  <span
                    className={`flex items-center gap-2 text-[14px] font-semibold ${
                      selected ? "text-[#5142D4]" : "text-[#667085]"
                    }`}
                  >
                    {type.icon}
                    {type.label}
                  </span>
                  <span className="text-[12px] text-[#98A2B3]">{type.hint}</span>
                </button>
              );
            })}
          </div>

          {isSubUser && (
            <>
              <Label>Account ID</Label>
              <CustomInput
                placeholder="10-digit account ID"
                name="accountId"
                inputMode="numeric"
                autoComplete="off"
                value={accountId.value}
                onChange={handleChange}
                onPressEnter={handleSubmit}
                status={accountId.isError ? "error" : undefined}
              />
              {accountId.isError ? (
                <FieldError>Account ID is 10 digits</FieldError>
              ) : (
                <Typography className="text-[12px] text-[#667085]">
                  Ask your account owner for it. They can find it on the Users page.
                </Typography>
              )}
            </>
          )}

          <Label>Email</Label>
          <CustomInput
            placeholder="Enter your email"
            name="email"
            value={email?.value}
            onChange={handleChange}
            onPressEnter={handleSubmit}
            status={email?.isError ? "error" : undefined}
          />
          {email?.isError && <FieldError>Please enter a valid email address</FieldError>}
          <Label>Password</Label>
          <CustomInputPassword
            placeholder="Enter your password"
            name="password"
            value={password?.value}
            onChange={handleChange}
            onPressEnter={handleSubmit}
            status={password?.isError ? "error" : undefined}
          />
          {password?.isError && (
            <FieldError>
              Password must be at least 8 characters long, contain at least one
              uppercase letter, one number, and one special character
            </FieldError>
          )}

          {!isSubUser && (
            <Typography className="flex justify-end text-[13px] text-[#5142D4] font-medium cursor-pointer my-2">
              Forget Password?
            </Typography>
          )}

          <CustomButton
            label={isSubUser ? "Login as Sub-user" : "Login"}
            className={`w-full rounded-lg bg-[#5142D4] text-white font-medium hover:bg-[#4338CA] ${
              isSubUser ? "mt-5" : ""
            }`}
            disabled={!canSubmit}
            loading={loading}
            onClick={handleSubmit}
          />
          {isSubUser ? (
            <Typography className="text-center text-[13px] text-[#667085] mt-6">
              Sub-users are created by the account owner from IAM → Users.
            </Typography>
          ) : (
            <Typography className="text-center text-[13px] text-[#667085] mt-6">
              Don't have an account?{" "}
              <Link to="/signup">
                <span className="text-[#5142D4] font-medium cursor-pointer">Sign Up</span>
              </Link>
            </Typography>
          )}
        </div>
      </div>
    </div>
  );
}

export default Login;
