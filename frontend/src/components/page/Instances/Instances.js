import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Dropdown, Modal } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import CustomTable from "../../../utils/custom-table";
import SearchInput from "../../../utils/search-input";
import { CustomButton } from "../../../utils/custom-input";
import {
  ArrowsAltOutlined,
  CodeOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  PoweroffOutlined,
  ReloadOutlined,
  SafetyOutlined,
} from "@ant-design/icons";
import { HiOutlineDotsVertical } from "react-icons/hi";
import PageHeader from "../../../utils/page-header";
import { getStatus, toDetail } from "../../../utils/common";
import Drawer from "../../../utils/drawer";
import PATH from "../../../utils/Path";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { INSTANCE_ACTION, INSTANCE_DELETE, INSTANCE_LIST } from "../../../utils/api-endpoints";
import ResizeInstanceModal from "./ResizeInstanceModal";
import SecurityGroupsModal from "./SecurityGroupsModal";
import InstanceConsole from "./InstanceConsole";
import { usePermissions } from "../../../utils/use-permissions";
import { useDeleteModal } from "../../../utils/delete-modal";
import { messageComponent } from "../../../utils/message-component";

function Instances() {
  const navigate = useNavigate();
  const [searchValue, setSearchValue] = useState("");
  const [path, setPath] = useState("");
  const [instanceDetail, setInstanceDetail] = useState({
    data: {},
    state: false,
  });
  const location = useLocation();
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const currentProject = useSelector((state) => state.project.currentProject);
  const projectId = currentProject?.project_id;
  const [loading, setLoading] = useState(false);
  const [instanceData, setInstanceData] = useState([]);
  const [instanceCopyData, setInstanceCopyData] = useState([]);
  const [modal, contextHolder] = Modal.useModal();
  const { confirmDelete, deleteModal } = useDeleteModal();
  const { can } = usePermissions();

  const [resizeFor, setResizeFor] = useState(null);
  const [securityGroupsFor, setSecurityGroupsFor] = useState(null);
  const [consoleFor, setConsoleFor] = useState(null);

  // Actions depend on the instance's state and the person's role in the project
  const actionItemsFor = (record) => {
    const running = record.status === "Running";
    const canUpdate = can("instance", "update");
    const items = [
      can("instance", "read") && running && { key: "console", label: "Console", icon: <CodeOutlined /> },
      canUpdate && !running && { key: "start", label: "Start Instance", icon: <PlayCircleOutlined /> },
      canUpdate && running && { key: "reboot", label: "Reboot Instance", icon: <ReloadOutlined /> },
      canUpdate && running && { key: "shutoff", label: "Shut Off Instance", icon: <PoweroffOutlined /> },
      canUpdate && { key: "resize", label: "Resize Instance", icon: <ArrowsAltOutlined /> },
      canUpdate && { key: "security-groups", label: "Edit Security Groups", icon: <SafetyOutlined /> },
    ].filter(Boolean);
    if (can("instance", "delete")) {
      if (items.length) items.push({ type: "divider" });
      items.push({ key: "delete", label: "Delete Instance", icon: <DeleteOutlined />, danger: true });
    }
    return items;
  };
  const hasAnyAction = can("instance", "read") || can("instance", "update") || can("instance", "delete");

  // PUT an instance action; returns true when it worked
  const runAction = async (action, record, body = {}, fallback = "Couldn't update the instance.") => {
    try {
      const res = await apiClient.put(INSTANCE_ACTION(action, accountId, projectId, record.instance_id), body);
      messageComponent("success", res?.data?.message || "Done.");
      fetchInstances();
      return true;
    } catch (error) {
      messageComponent("error", getErrorMessage(error, fallback));
      return false;
    }
  };

  const confirmAction = (record, { title, content, okText, action, danger }) =>
    modal.confirm({
      title,
      content,
      okText,
      okButtonProps: danger ? { danger: true } : undefined,
      onOk: () => runAction(action, record),
    });

  const onAction = (key, record) => {
    switch (key) {
      case "console":
        return setConsoleFor(record);
      case "start":
        return runAction("start", record, {}, "Couldn't start the instance.");
      case "reboot":
        return confirmAction(record, {
          title: `Reboot "${record.name}"?`,
          content: "The instance restarts and is unreachable for a moment. Billing continues as normal.",
          okText: "Reboot",
          action: "reboot",
        });
      case "shutoff":
        return confirmAction(record, {
          title: `Shut off "${record.name}"?`,
          content:
            "The time it has run so far is charged, then billing pauses until you start it again.",
          okText: "Shut Off",
          action: "shutoff",
          danger: true,
        });
      case "resize":
        return setResizeFor(record);
      case "security-groups":
        return setSecurityGroupsFor(record);
      case "delete":
        return deleteInstance(record);
      default:
        return null;
    }
  };

  const saveResize = async (flavor_id) => {
    if (await runAction("resize", resizeFor, { flavor_id }, "Couldn't resize the instance.")) {
      setResizeFor(null);
    }
  };

  const saveSecurityGroups = async (securitygroup_ids) => {
    if (await runAction("security-groups", securityGroupsFor, { securitygroup_ids }, "Couldn't update security groups.")) {
      setSecurityGroupsFor(null);
    }
  };

  const deleteInstance = (record) => {
    confirmDelete({
      title: `Delete "${record.name}"?`,
      content: "The instance will be removed and its volumes detached. This can't be undone.",
      onOk: async () => {
        try {
          const res = await apiClient.delete(INSTANCE_DELETE(accountId, projectId, record.instance_id));
          messageComponent("success", res?.data?.message || "Instance deleted.");
        } catch (error) {
          messageComponent("error", getErrorMessage(error, "Couldn't delete the instance."));
        }
        fetchInstances();
      },
    });
  };

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (item, record) => (
        <p
          className="text-sm text-gray-900 underline cursor-pointer"
          onClick={() => setInstanceDetail({ data: toDetail(record), state: true })}
        >
          {item}
        </p>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (item) => {
        return <p>{getStatus(item)}</p>;
      },
    },
    {
      title: "OS",
      dataIndex: "os",
      key: "os",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "IP Address",
      dataIndex: "ip",
      key: "ip",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "CPU",
      dataIndex: "cpu",
      key: "cpu",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "RAM",
      dataIndex: "ram",
      key: "ram",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "Actions",
      key: "actions",
      width: 60,
      render: (_, record) => {
        const items = actionItemsFor(record);
        if (!items.length) return null;
        return (
          <Dropdown
            menu={{ items, onClick: ({ key }) => onAction(key, record) }}
            trigger={["click"]}
            placement="bottomRight"
          >
            <HiOutlineDotsVertical className="text-gray-600 text-lg cursor-pointer" />
          </Dropdown>
        );
      },
    },
  ].filter((column) => column.key !== "actions" || hasAnyAction);

  const onClose = () => {
    setInstanceDetail({ data: {}, state: false });
  };

  const createInstance = () => {
    navigate(PATH.CreateInstance);
  };

  // Instances of the project selected in the top bar
  const fetchInstances = useCallback(async () => {
    if (!accountId || !projectId) {
      setInstanceData([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get(INSTANCE_LIST(accountId, projectId));
      setInstanceData(res?.data?.data ?? []);
    } catch (error) {
      setInstanceData([]);
      messageComponent("error", getErrorMessage(error, "Couldn't load instances."));
    } finally {
      setLoading(false);
    }
  }, [accountId, projectId]);

  useEffect(() => {
    fetchInstances();
  }, [fetchInstances]);

  useEffect(() => {
    const search = searchValue.toLowerCase();
    setInstanceCopyData(
      instanceData?.filter((item) =>
        [item.name, item.status, item.ip].some((value) =>
          (value ?? "").toLowerCase().includes(search)
        )
      ),
    );
  }, [instanceData, searchValue]);

  useEffect(() => {
    setPath(location.pathname);
  }, [location.pathname]);

  return (
    <>
      {contextHolder}
      {deleteModal}
      <PageHeader
        pathname={path}
        title="Instances"
        description={
          currentProject
            ? `Launch, monitor and manage compute instances.`
            : "Select a project in the top bar to see its instances."
        }
      >
        <SearchInput value={searchValue} setSearchValue={setSearchValue} />
        {can("instance", "create") && (
          <CustomButton
            label="Create Instance"
            icon={<PlusOutlined />}
            onClick={createInstance}
            disabled={!projectId}
          />
        )}
      </PageHeader>
      <div className="mt-5">
        <CustomTable
          emptyTitle={searchValue ? "No matching instances" : "No instances"}
          emptyDescription={
            searchValue
              ? "Nothing matches your search. Try a different search."
              : "Create an instance to get started."
          }
          columns={columns}
          dataSource={instanceCopyData}
          loading={loading}
          rowKey="instance_id"
          bordered
        />
      </div>
      {instanceDetail?.state && (
        <Drawer
          item={instanceDetail?.data}
          title={"Instance Detail"}
          open={instanceDetail?.state}
          onClose={onClose}
        />
      )}
      {resizeFor && (
        <ResizeInstanceModal
          open={!!resizeFor}
          instance={resizeFor}
          onClose={() => setResizeFor(null)}
          onSave={saveResize}
        />
      )}
      {securityGroupsFor && (
        <SecurityGroupsModal
          open={!!securityGroupsFor}
          instance={securityGroupsFor}
          projectId={projectId}
          onClose={() => setSecurityGroupsFor(null)}
          onSave={saveSecurityGroups}
        />
      )}
      {consoleFor && (
        <InstanceConsole
          open={!!consoleFor}
          instance={consoleFor}
          projectId={projectId}
          onClose={() => setConsoleFor(null)}
        />
      )}
    </>
  );
}

export default Instances;
