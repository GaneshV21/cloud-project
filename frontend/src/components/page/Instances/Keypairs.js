import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Dropdown } from "antd";
import { useLocation } from "react-router-dom";
import CustomTable from "../../../utils/custom-table";
import SearchInput from "../../../utils/search-input";
import { CustomButton } from "../../../utils/custom-input";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { HiOutlineDotsVertical } from "react-icons/hi";
import PageHeader from "../../../utils/page-header";
import { toDetail } from "../../../utils/common";
import Drawer from "../../../utils/drawer";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import { KEYPAIR_CREATE, KEYPAIR_DELETE, KEYPAIR_LIST } from "../../../utils/api-endpoints";
import KeypairModal from "./KeypairModal";
import { usePermissions } from "../../../utils/use-permissions";
import { useDeleteModal } from "../../../utils/delete-modal";
import { messageComponent } from "../../../utils/message-component";

function Keypairs() {
  const [searchValue, setSearchValue] = useState("");
  const [path, setPath] = useState("");
  const [keypairDetail, setKeypairDetail] = useState({
    data: {},
    state: false,
  });
  const location = useLocation();
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const currentProject = useSelector((state) => state.project.currentProject);
  const projectId = currentProject?.project_id;
  const [loading, setLoading] = useState(false);
  const [keypairData, setKeypairData] = useState([]);
  const [keypairCopyData, setKeypairCopyData] = useState([]);
  const { confirmDelete, deleteModal } = useDeleteModal();
  const [createOpen, setCreateOpen] = useState(false);
  const { can } = usePermissions();

  // Actions depend on the person's role in the project
  const actionItems = [
    can("keypair", "delete") && {
      key: "delete",
      label: "Delete Keypair",
      icon: <DeleteOutlined />,
      danger: true,
    },
  ].filter(Boolean);

  const deleteKeypair = (record) => {
    confirmDelete({
      title: `Delete "${record.name}"?`,
      content: "The keypair will be removed. Instances already using it keep working. This can't be undone.",
      onOk: async () => {
        try {
          const res = await apiClient.delete(KEYPAIR_DELETE(accountId, projectId, record.keypair_id));
          messageComponent("success", res?.data?.message || "Keypair deleted.");
        } catch (error) {
          messageComponent("error", getErrorMessage(error, "Couldn't delete the keypair."));
        }
        fetchKeypairs();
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
          onClick={() => setKeypairDetail({ data: toDetail(record), state: true })}
        >
          {item}
        </p>
      ),
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (item) => <p className="text-sm text-gray-900">{item}</p>,
    },
    {
      title: "Actions",
      key: "actions",
      width: 60,
      render: (_, record) => (
        <Dropdown
          menu={{
            items: actionItems,
            onClick: ({ key }) => key === "delete" && deleteKeypair(record),
          }}
          trigger={["click"]}
          placement="bottomRight"
        >
          <HiOutlineDotsVertical className="text-gray-600 text-lg cursor-pointer" />
        </Dropdown>
      ),
    },
  ].filter((column) => column.key !== "actions" || actionItems.length);

  const onClose = () => {
    setKeypairDetail({ data: {}, state: false });
  };

  const createKeypair = (e) => {
    e.stopPropagation();
    setCreateOpen(true);
  };

  // Returns the new keypair (with its one-time private key) so the modal can show it;
  // on failure the modal stays on the form with the user's input
  const saveKeypair = async (payload) => {
    try {
      const res = await apiClient.post(KEYPAIR_CREATE(accountId, projectId), payload);
      messageComponent("success", res?.data?.message || "Keypair created.");
      fetchKeypairs();
      return res?.data?.data;
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't create the keypair."));
      return null;
    }
  };

  // Keypairs of the project selected in the top bar
  const fetchKeypairs = useCallback(async () => {
    if (!accountId || !projectId) {
      setKeypairData([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get(KEYPAIR_LIST(accountId, projectId));
      setKeypairData(res?.data?.data ?? []);
    } catch (error) {
      setKeypairData([]);
      messageComponent("error", getErrorMessage(error, "Couldn't load keypairs."));
    } finally {
      setLoading(false);
    }
  }, [accountId, projectId]);

  useEffect(() => {
    fetchKeypairs();
  }, [fetchKeypairs]);

  useEffect(() => {
    const search = searchValue.toLowerCase();
    setKeypairCopyData(
      keypairData?.filter((item) =>
        [item.name, item.type].some((value) =>
          (value ?? "").toLowerCase().includes(search)
        )
      ),
    );
  }, [keypairData, searchValue]);

  useEffect(() => {
    setPath(location.pathname);
  }, [location.pathname]);

  return (
    <>
      {deleteModal}
      <PageHeader
        pathname={path}
        title="Keypairs"
        description={
          currentProject
            ? `Create and manage SSH keypairs used to access instances.`
            : "Select a project in the top bar to see its keypairs."
        }
      >
        <SearchInput value={searchValue} setSearchValue={setSearchValue} />
        {can("keypair", "create") && (
          <CustomButton
            label="Create Keypair"
            icon={<PlusOutlined />}
            onClick={createKeypair}
            disabled={!projectId}
          />
        )}
      </PageHeader>
      <div className="mt-5">
        <CustomTable
          emptyTitle={searchValue ? "No matching keypairs" : "No keypairs"}
          emptyDescription={
            searchValue
              ? "Nothing matches your search. Try a different search."
              : "Create a keypair to access your instances."
          }
          columns={columns}
          dataSource={keypairCopyData}
          loading={loading}
          rowKey="keypair_id"
          bordered
        />
      </div>
      {createOpen && (
        <KeypairModal
          open={createOpen}
          existingNames={keypairData.map((k) => k.name)}
          onClose={() => setCreateOpen(false)}
          onCreate={saveKeypair}
        />
      )}
      {keypairDetail?.state && (
        <Drawer
          item={keypairDetail?.data}
          title={"Keypair Detail"}
          open={keypairDetail?.state}
          onClose={onClose}
        />
      )}
    </>
  );
}

export default Keypairs;
