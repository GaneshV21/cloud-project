import React from "react";
import { useSelector } from "react-redux";
import { Navigate, Outlet } from "react-router-dom";
import PATH from "./Path";

// Users and Roles belong to the account's root user; sub-users go to the dashboard
function RequireRoot() {
  const isSuperuser = useSelector((state) => state.auth.user?.is_superuser) !== false;
  return isSuperuser ? <Outlet /> : <Navigate to={PATH.Dashboard} replace />;
}

export default RequireRoot;
