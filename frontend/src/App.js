import "./App.css";
import Signup from "./components/page/Auth/SignUp";
import Login from "./components/page/Auth/Login";
import { Navigate, Route, Routes, BrowserRouter } from "react-router-dom";
import { MenuItems } from "./components/page/Menu/Menus";
import Dashboard from "./components/page/Dashboard/Dashboard";
import Instances from "./components/page/Instances/Instances";
import Keypairs from "./components/page/Instances/Keypairs";
import Volumes from "./components/page/Storage/Volumes";
import Networks from "./components/page/Network/Networks";
import SecurityGroups from "./components/page/Network/SecurityGroups";
import SecurityGroupRules from "./components/page/Network/SecurityGroupRules";
import Projects from "./components/page/Projects/Projects";
import Users from "./components/page/Users/Users";
import Roles from "./components/page/Roles/Roles";
import Profile from "./components/page/Profile/Profile";
import Billing from "./components/page/Billing/Billing";
import PATH from "../src/utils/Path";
import PrivateRoutes from "./utils/private-routes";
import RequireProject from "./utils/require-project";
import RequireRoot from "./utils/require-root";
import RequirePermission from "./utils/require-permission";
import NotFoundPage from "./utils/not-found";
import CreateInstance from "./pages/Instances/CreateInstance";
function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path={PATH?.Login} element={<Login />} />
          <Route path={PATH.Signup} element={<Signup />} />
          <Route element={<PrivateRoutes />}>
            {/* Site root: logged in -> dashboard; logged out -> PrivateRoutes sends to /login */}
            <Route path="/" element={<Navigate to={PATH.Dashboard} replace />} />
            <Route element={<MenuItems />}>
              <Route path={PATH.Dashboard} element={<Dashboard />} />
              {/* Service pages: only reachable with a selected project */}
              <Route element={<RequireProject />}>
                {/* Each page also needs the matching permission in the person's role */}
                <Route
                  path={PATH.Instances}
                  element={<RequirePermission module="instance"><Instances /></RequirePermission>}
                />
                <Route
                  path={PATH.CreateInstance}
                  element={
                    <RequirePermission module="instance" action="create">
                      <CreateInstance />
                    </RequirePermission>
                  }
                />
                <Route
                  path={PATH.Keypairs}
                  element={<RequirePermission module="keypair"><Keypairs /></RequirePermission>}
                />
                <Route
                  path={PATH.Volumes}
                  element={<RequirePermission module="volume"><Volumes /></RequirePermission>}
                />
                <Route
                  path={PATH.Networks}
                  element={<RequirePermission module="network"><Networks /></RequirePermission>}
                />
                <Route
                  path={PATH.SecurityGroups}
                  element={
                    <RequirePermission module="security_group">
                      <SecurityGroups />
                    </RequirePermission>
                  }
                />
                <Route
                  path={PATH.SecurityGroupRules}
                  element={
                    <RequirePermission module="security_group">
                      <SecurityGroupRules />
                    </RequirePermission>
                  }
                />
              </Route>
              <Route path={PATH.Projects} element={<Projects />} />
              {/* IAM: the account's root user only */}
              <Route element={<RequireRoot />}>
                <Route path={PATH.Users} element={<Users />} />
                <Route path={PATH.Roles} element={<Roles />} />
                {/* Billing is per account */}
                <Route path={PATH.Billing} element={<Billing />} />
              </Route>
              <Route path={PATH.Profile} element={<Profile />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />}></Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
