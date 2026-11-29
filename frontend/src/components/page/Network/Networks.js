import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Dropdown, Modal } from "antd";
import { useLocation } from "react-router-dom";
import CustomTable from "../../../utils/custom-table";
import SearchInput from "../../../utils/search-input";
import { CustomButton } from "../../../utils/custom-input";
import { DeleteOutlined, EnvironmentOutlined, PlusOutlined } from "@ant-design/icons";
import { HiOutlineDotsVertical } from "react-icons/hi";
import PageHeader from "../../../utils/page-header";
import { getStatus, toDetail } from "../../../utils/common";
import Drawer from "../../../utils/drawer";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import {
  NETWORK_CREATE,
  NETWORK_DELETE,
  NETWORK_LIST,
  NETWORK_AMOUNT,
  NETWORK_ZONES,
} from "../../../utils/api-endpoints";
import NetworkModal from "./NetworkModal";
import { usePermissions } from "../../../utils/use-permissions";
import { useDeleteModal } from "../../../utils/delete-modal";
import { messageComponent } from "../../../utils/message-component";

function Networks() {
  const [searchValue, setSearchValue] = useState("");
  const [path, setPath] = useState("");
  const [networkDetail, setNetworkDetail] = useState({
    data: {},
    state: false,
  });
  const location = useLocation();
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const currentProject = useSelector((state) => state.project.currentProject);
  const projectId = currentProject?.project_id;
  const [loading, setLoading] = useState(false);
  const [networkData, setNetworkData] = useState([]);
  const [networkCopyData, setNetworkCopyData] = useState([]);
  const [zones, setZones] = useState([]);
  // Price of one network, from the billamounts collection
  const [networkAmount, setNetworkAmount] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [modal, contextHolder] = Modal.useModal();
  const { confirmDelete, deleteModal } = useDeleteModal();
  const { can } = usePermissions();

  const getZoneName = (zoneId) => zones.find((z) => z.zone_id === zoneId)?.name ?? zoneId;

  // Actions depend on the person's role in the project
  const actionItems = [
    can("network", "delete") && {
      key: "delete",
      label: "Delete Network",
      icon: <DeleteOutlined />,
      danger: true,
    },
  ].filter(Boolean);

  const onAction = (key, record) => {
    if (key === "delete") deleteNetwork(record);
  };

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (item, record) => (
        <p
          className="text-sm text-gray-900 underline cursor-pointer"
          onClick={() =>
            setNetworkDetail({
              data: toDetail({ ...record, availability_zone: getZoneName(record.availability_zone) }),
              state: true,
            })
          }
        >
          {item}
        </p>
      ),
    },
    {
      title: "CIDR",
      dataIndex: "cidr",
      key: "cidr",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "Availability Zone",
      dataIndex: "availability_zone",
      key: "availability_zone",
      render: (item) =>
        item ? (
          <span className="inline-flex items-center gap-1 px-2 py-[1px] rounded-md text-[12px] bg-[#EEF0FF] text-[#5142D4] font-medium">
            <EnvironmentOutlined />
            {getZoneName(item)}
          </span>
        ) : (
          <span className="text-sm text-gray-500">-</span>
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
      title: "Gateway IP",
      dataIndex: "gatewayip",
      key: "gatewayIp",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "Actions",
      key: "actions",
      width: 60,
      render: (_, record) => (
        <Dropdown
          menu={{ items: actionItems, onClick: ({ key }) => onAction(key, record) }}
          trigger={["click"]}
          placement="bottomRight"
        >
          <HiOutlineDotsVertical className="text-gray-600 text-lg cursor-pointer" />
        </Dropdown>
      ),
    },
  ].filter((column) => column.key !== "actions" || actionItems.length);

  const onClose = () => {
    setNetworkDetail({ data: {}, state: false });
  };

  const createNetwork = (e) => {
    e.stopPropagation();
    setCreateOpen(true);
  };

  // Networks of the project selected in the top bar
  const fetchNetworks = useCallback(async () => {
    if (!accountId || !projectId) {
      setNetworkData([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get(NETWORK_LIST(accountId, projectId));
      setNetworkData(res?.data?.data ?? []);
    } catch (error) {
      setNetworkData([]);
      messageComponent("error", getErrorMessage(error, "Couldn't load networks."));
    } finally {
      setLoading(false);
    }
  }, [accountId, projectId]);

  useEffect(() => {
    fetchNetworks();
  }, [fetchNetworks]);

  useEffect(() => {
    if (!accountId) return;
    Promise.all([apiClient.get(NETWORK_ZONES(accountId)), apiClient.get(NETWORK_AMOUNT(accountId))])
      .then(([zoneRes, amountRes]) => {
        setZones(zoneRes?.data?.data ?? []);
        setNetworkAmount(amountRes?.data?.data?.amount ?? null);
      })
      .catch((error) =>
        messageComponent("error", getErrorMessage(error, "Couldn't load availability zones and pricing."))
      );
  }, [accountId]);

  // Modal stays open (with the user's input) if the request fails
  const saveNetwork = async (payload) => {
    try {
      const res = await apiClient.post(NETWORK_CREATE(accountId, projectId), payload);
      messageComponent("success", res?.data?.message || "Network created.");
      setCreateOpen(false);
      fetchNetworks();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't create the network."));
    }
  };

  // The backend refuses while instances still use the network, and says which ones
  const deleteNetwork = (network) => {
    confirmDelete({
      title: `Delete "${network.name}"?`,
      content: "This network will be removed. This can't be undone.",
      onOk: async () => {
        try {
          const res = await apiClient.delete(
            NETWORK_DELETE(accountId, projectId, network.network_id)
          );
          messageComponent("success", res?.data?.message || "Network deleted.");
          fetchNetworks();
        } catch (error) {
          modal.warning({
            title: `"${network.name}" can't be deleted yet`,
            content: getErrorMessage(error, "Couldn't delete the network."),
            okText: "OK",
          });
        }
      },
    });
  };

  useEffect(() => {
    const search = searchValue.toLowerCase();
    setNetworkCopyData(
      networkData?.filter((item) =>
        [item.name, item.cidr, item.status, item.gatewayip, getZoneName(item.availability_zone)].some(
          (value) => (value ?? "").toLowerCase().includes(search)
        )
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkData, searchValue, zones]);

  useEffect(() => {
    setPath(location.pathname);
  }, [location.pathname]);

  return (
    <>
      {contextHolder}
      {deleteModal}
      <PageHeader
        pathname={path}
        title="Networks"
        description={
          currentProject
            ? `Create and manage private networks, subnets and gateways.`
            : "Select a project in the top bar to see its networks."
        }
      >
        <SearchInput value={searchValue} setSearchValue={setSearchValue} />
        {can("network", "create") && (
          <CustomButton
            label="Create Network"
            icon={<PlusOutlined />}
            onClick={createNetwork}
            disabled={!projectId}
          />
        )}
      </PageHeader>
      <div className="mt-5">
        <CustomTable
          emptyTitle={searchValue ? "No matching networks" : "No networks"}
          emptyDescription={
            searchValue
              ? "Nothing matches your search. Try a different search."
              : "Create a network to connect your instances."
          }
          columns={columns}
          dataSource={networkCopyData}
          loading={loading}
          rowKey="network_id"
          bordered
        />
      </div>
      {networkDetail?.state && (
        <Drawer
          item={networkDetail?.data}
          title={"Network Detail"}
          open={networkDetail?.state}
          onClose={onClose}
        />
      )}
      {createOpen && (
        <NetworkModal
          open={createOpen}
          zones={zones}
          amount={networkAmount}
          networks={networkData}
          onClose={() => setCreateOpen(false)}
          onSave={saveNetwork}
        />
      )}
    </>
  );
}

export default Networks;
