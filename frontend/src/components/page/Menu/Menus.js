import { ConfigProvider, Dropdown, Menu } from "antd";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import cloudIcon from "../../../assets/images/cloudIcon.png";
import { FaUserCircle } from "react-icons/fa";
import { IoChevronDown } from "react-icons/io5";
import { LockOutlined, LogoutOutlined } from "@ant-design/icons";
import { usePermissions } from "../../../utils/use-permissions";
import {
  MdDashboard,
  MdOutlineFolderOpen,
  MdMemory,
  MdOutlineLan,
  MdOutlineStorage,
  MdOutlinePerson,
  MdOutlineReceiptLong,
} from "react-icons/md";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { clearToken } from "../../../redux/AuthSlice";
import ProjectSwitcher from "./ProjectSwitcher";
import { messageComponent } from "../../../utils/message-component";
const items = [
  {
    key: "cloudImage",
    label: "CloudPortal",
    icon: <img src={cloudIcon} className="w-4 h-4" alt="Cloud" />,
  },
  {
    key: "dashboard",
    label: "Dashboard",
    icon: <MdDashboard />,
  },
  {
    key: "compute",
    label: "Compute",
    icon: <MdMemory />,
    children: [
      {
        key: "instances",
        label: "Instances",
      },
      {
        key: "keypairs",
        label: "Keypairs",
      },
    ],
  },
  {
    key: "network",
    label: "Network",
    icon: <MdOutlineLan />,
    children: [
      {
        key: "networks",
        label: "Networks",
      },
      {
        key: "security_groups",
        label: "Security Groups",
      },
    ],
  },
  {
    key: "volumes",
    label: "Volumes",
    icon: <MdOutlineStorage />,
  },
  {
    key: "profile",
    label: "Profile",
    icon: <MdOutlinePerson />,
  },
  {
    key: "billing",
    label: "Billing",
    icon: <MdOutlineReceiptLong />,
  },
   {
    key: "iam",
    label: "IAM",
    icon: <MdOutlineFolderOpen />,
    children: [
      {
        key: "projects",
        label: "Projects",
      },
      {
        key: "users",
        label: "Users",
      },
      {
        key: "roles",
        label: "Roles",
      },
    ],
  },
];

// Side panel entries that belong to a permission module
const MENU_MODULES = {
  instances: "instance",
  keypairs: "keypair",
  networks: "network",
  security_groups: "security_group",
  volumes: "volume",
};

export const Menus = () => {
  const location = useLocation();
  const Navigate = useNavigate();
  const [selectedKey, setSelectedKey] = useState("");
  const [openKeys, setOpenKeys] = useState([]);
  const { can, isSuperuser, hasProject } = usePermissions();

  // A service without read permission in the current project gets a lock and can't be opened
  // (before a project is picked, the pages send the person to Projects anyway)
  const isLocked = (key) => hasProject && MENU_MODULES[key] && !can(MENU_MODULES[key], "read");
  const withLock = (item) =>
    isLocked(item.key)
      ? {
          ...item,
          label: (
            <span className="flex items-center justify-between gap-2 opacity-60">
              {item.label}
              <LockOutlined className="text-[14px]" />
            </span>
          ),
        }
      : item;

  // Sub-users can pick projects, but users and roles belong to the account's root user
  // Billing is the root user's too, so sub-users don't see it
  const visibleItems = items
    .filter((item) => isSuperuser || item.key !== "billing")
    .map((item) => {
      if (!isSuperuser && item.key === "iam") {
        return { ...item, children: item.children.filter((c) => c.key === "projects") };
      }
      return item.children ? withLock({ ...item, children: item.children.map(withLock) }) : withLock(item);
    });

  const onClick = (e) => {
    if (isLocked(e.key)) {
      messageComponent("error", "You are not allowed to access this");
      return;
    }
    const selectedItem = "/" + [...e?.keyPath].reverse().join("/");
    if (selectedItem === "/cloudImage") {
      Navigate("/dashboard");
    } else {
      Navigate(selectedItem);
    }
  };

  useEffect(() => {
    const pathSegments = location.pathname.split("/").filter(Boolean);

    // Deepest segment that is a menu item, so sub-pages like
    // /network/security_groups/<id>/rules keep "Security Groups" highlighted
    const menuKeys = items.flatMap((item) => [item.key, ...(item.children ?? []).map((c) => c.key)]);
    const index = pathSegments.findLastIndex((segment) => menuKeys.includes(segment));
    setSelectedKey(index === -1 ? "" : pathSegments[index]);

    const parentKeys = pathSegments.slice(0, Math.max(index, 0));
    setOpenKeys(parentKeys);
  }, [location.pathname]);

  const onOpenChange = (keys) => {
    setOpenKeys(keys);
  };

  return (
    <ConfigProvider
      itemHeight={48}
      theme={{
        components: {
          Menu: {
            fontSize: 17,
            darkItemActiveBg: "#6cc0c0af",
            darkItemSelectedBg: "#5142D4",
          },
        },
      }}
    >
      <Menu
        onClick={onClick}
        onOpenChange={onOpenChange} // 3. ADD onOpenChange
        style={{ width: "100%", borderInlineEnd: "none" }}
        mode="inline"
        items={visibleItems}
        selectedKeys={[selectedKey]}
        openKeys={openKeys}
        theme="dark"
      />
    </ConfigProvider>
  );
};

export const MenuItems = () => {
  const Navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const handleMenuClick = (e) => {
    if (e.key === "1") {
      Navigate("/profile");
    } else if (e.key === "2") {
      dispatch(clearToken());
      Navigate("/login");
    }
  };

  const items = [
    {
      key: "1",
      label: "Profile",
    },
    {
      type: "divider",
    },
    {
      key: "2",
      label: "Logout",
      icon: <LogoutOutlined />,
      danger: true,
    },
  ];
  return (
    // Full-screen shell: sidebar stays fixed, only the page content on the right scrolls
    <div className="flex h-screen overflow-hidden">
      <div className="w-[260px] min-w-[260px] shrink-0 h-full overflow-y-auto overflow-x-hidden bg-[#001529]">
        <Menus />
      </div>
      <div className="flex flex-col flex-1 min-w-0 h-full">
        <div className="shrink-0 flex justify-between items-center py-2 px-8 border-b border-gray-200">
          <ProjectSwitcher />
          <Dropdown
            menu={{ items, onClick: handleMenuClick }}
            trigger={["click"]}
          >
            <div className="flex items-center gap-3 cursor-pointer">
              <FaUserCircle className="text-[40px] text-[#98A2B3]" />

              <div className="flex flex-col leading-tight">
                <span className="text-[16px] font-semibold text-[#101828]">
                  {user?.name}
                </span>
                <span className="text-[13px] text-[#667085]">
                  {user?.is_superuser === false ? "Sub-user" : "Root user"}
                  {user?.account_id && ` · ${user.account_id}`}
                </span>
              </div>

              <IoChevronDown className="text-[#667085] text-[16px]" />
            </div>
          </Dropdown>
        </div>
        <div className="flex-1 overflow-y-auto px-8 py-4">
          <Outlet />
        </div>
      </div>
    </div>
  );
};
