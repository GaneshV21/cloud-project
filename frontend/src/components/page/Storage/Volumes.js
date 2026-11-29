import React, { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Dropdown, Modal } from "antd";
import { useLocation } from "react-router-dom";
import CustomTable from "../../../utils/custom-table";
import SearchInput from "../../../utils/search-input";
import { CustomButton } from "../../../utils/custom-input";
import {
  ArrowsAltOutlined,
  DeleteOutlined,
  EditOutlined,
  EnvironmentOutlined,
  LinkOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { HiOutlineDotsVertical } from "react-icons/hi";
import PageHeader from "../../../utils/page-header";
import { getStatus, toDetail } from "../../../utils/common";
import Drawer from "../../../utils/drawer";
import apiClient, { getErrorMessage } from "../../../utils/api-client";
import {
  INSTANCE_LIST,
  NETWORK_ZONES,
  VOLUME_ATTACH,
  VOLUME_CREATE,
  VOLUME_DELETE,
  VOLUME_DETACH,
  VOLUME_EXTEND,
  VOLUME_LIST,
  VOLUME_TYPES,
  VOLUME_UPDATE,
} from "../../../utils/api-endpoints";
import VolumeModal from "./VolumeModal";
import ExtendVolumeModal from "./ExtendVolumeModal";
import AttachmentsModal from "./AttachmentsModal";
import { usePermissions } from "../../../utils/use-permissions";
import { useDeleteModal } from "../../../utils/delete-modal";
import { messageComponent } from "../../../utils/message-component";

function Volumes() {
  const [searchValue, setSearchValue] = useState("");
  const [path, setPath] = useState("");
  const [volumeDetail, setVolumeDetail] = useState({
    data: {},
    state: false,
  });
  const location = useLocation();
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const currentProject = useSelector((state) => state.project.currentProject);
  const projectId = currentProject?.project_id;
  const [loading, setLoading] = useState(false);
  const [volumeData, setVolumeData] = useState([]);
  const [volumeCopyData, setVolumeCopyData] = useState([]);
  const [volumeTypes, setVolumeTypes] = useState([]);
  const [zones, setZones] = useState([]);
  const [instances, setInstances] = useState([]);
  // { mode: "create" | "edit", volume }
  const [volumeModal, setVolumeModal] = useState(null);
  const [extendVolume, setExtendVolume] = useState(null);
  // volume_id whose attachments are open (read from the list so it stays current)
  const [attachmentsFor, setAttachmentsFor] = useState(null);
  const [modal, contextHolder] = Modal.useModal();
  const { confirmDelete, deleteModal } = useDeleteModal();
  const { can } = usePermissions();
  const canUpdate = can("volume", "update");
  const canDelete = can("volume", "delete");

  const getZoneName = (zoneId) => zones.find((z) => z.zone_id === zoneId)?.name ?? zoneId;
  const getTypeName = (typeId) => volumeTypes.find((t) => t.type_id === typeId)?.name ?? typeId;

  // Actions depend on the person's role in the project
  const actionItems = [
    ...(canUpdate
      ? [
          { key: "edit", label: "Edit Volume", icon: <EditOutlined /> },
          { key: "extend", label: "Extend Volume", icon: <ArrowsAltOutlined /> },
          { key: "attachments", label: "Manage Attachments", icon: <LinkOutlined /> },
        ]
      : []),
    ...(canUpdate && canDelete ? [{ type: "divider" }] : []),
    ...(canDelete
      ? [{ key: "delete", label: "Delete Volume", icon: <DeleteOutlined />, danger: true }]
      : []),
  ];

  const onAction = (key, record) => {
    switch (key) {
      case "edit":
        setVolumeModal({ mode: "edit", volume: record });
        break;
      case "extend":
        setExtendVolume(record);
        break;
      case "attachments":
        setAttachmentsFor(record.volume_id);
        break;
      case "delete":
        deleteVolume(record);
        break;
      default:
        break;
    }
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
            setVolumeDetail({
              data: toDetail({
                ...record,
                volume_type: getTypeName(record.volume_type),
                size: `${record.size} GB`,
                availability_zone: getZoneName(record.availability_zone),
              }),
              state: true,
            })
          }
        >
          {item}
        </p>
      ),
    },
    {
      title: "Volume Type",
      dataIndex: "volume_type",
      key: "volumeType",
      render: (item) => <p className="text-sm text-gray-900">{getTypeName(item)}</p>,
    },
    {
      title: "Size",
      dataIndex: "size",
      key: "size",
      render: (item) => <p className="text-sm text-gray-900">{item} GB</p>,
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
      title: "Attached To",
      dataIndex: "attached_to",
      key: "attachedTo",
      render: (item, record) =>
        item ? (
          <p className="text-sm text-gray-900">
            {record.attached_to_name || item}
            <span className="text-gray-500"> · {record.device}</span>
          </p>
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
    setVolumeDetail({ data: {}, state: false });
  };

  const createVolume = (e) => {
    e.stopPropagation();
    setVolumeModal({ mode: "create", volume: null });
  };

  // Volumes of the project selected in the top bar
  const fetchVolumes = useCallback(async () => {
    if (!accountId || !projectId) {
      setVolumeData([]);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get(VOLUME_LIST(accountId, projectId));
      setVolumeData(res?.data?.data ?? []);
    } catch (error) {
      setVolumeData([]);
      messageComponent("error", getErrorMessage(error, "Couldn't load volumes."));
    } finally {
      setLoading(false);
    }
  }, [accountId, projectId]);

  useEffect(() => {
    fetchVolumes();
  }, [fetchVolumes]);

  // Volume types and zones (same for every project)
  useEffect(() => {
    if (!accountId) return;
    Promise.all([apiClient.get(VOLUME_TYPES(accountId)), apiClient.get(NETWORK_ZONES(accountId))])
      .then(([typeRes, zoneRes]) => {
        setVolumeTypes(typeRes?.data?.data ?? []);
        setZones(zoneRes?.data?.data ?? []);
      })
      .catch((error) =>
        messageComponent("error", getErrorMessage(error, "Couldn't load volume types and zones."))
      );
  }, [accountId]);

  // Instances a volume can be attached to
  useEffect(() => {
    if (!accountId || !projectId) return;
    apiClient
      .get(INSTANCE_LIST(accountId, projectId))
      .then((res) => setInstances(res?.data?.data ?? []))
      .catch(() => setInstances([]));
  }, [accountId, projectId]);

  // Modals stay open (with the user's input) if a request fails
  const saveVolume = async (payload) => {
    try {
      const res =
        volumeModal.mode === "edit"
          ? await apiClient.put(
              VOLUME_UPDATE(accountId, projectId, volumeModal.volume.volume_id),
              payload
            )
          : await apiClient.post(VOLUME_CREATE(accountId, projectId), payload);
      messageComponent("success", res?.data?.message || "Volume saved.");
      setVolumeModal(null);
      fetchVolumes();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't save the volume."));
    }
  };

  const saveExtend = async (size) => {
    try {
      const res = await apiClient.put(
        VOLUME_EXTEND(accountId, projectId, extendVolume.volume_id),
        { size }
      );
      messageComponent("success", res?.data?.message || "Volume extended.");
      setExtendVolume(null);
      fetchVolumes();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't extend the volume."));
    }
  };

  const attachVolume = async (instanceId) => {
    try {
      const res = await apiClient.put(VOLUME_ATTACH(accountId, projectId, attachmentsFor), {
        instance_id: instanceId,
      });
      messageComponent("success", res?.data?.message || "Volume attached.");
      setAttachmentsFor(null);
      fetchVolumes();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't attach the volume."));
    }
  };

  const detachVolume = async () => {
    try {
      const res = await apiClient.put(VOLUME_DETACH(accountId, projectId, attachmentsFor));
      messageComponent("success", res?.data?.message || "Volume detached.");
      await fetchVolumes();
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't detach the volume."));
    }
  };

  // Attached volumes must be detached first (the backend enforces this too)
  const deleteVolume = (volume) => {
    if (volume.attached_to && !canUpdate) {
      modal.info({
        title: `"${volume.name}" is attached to ${volume.attached_to_name || "an instance"}`,
        content: "It has to be detached before it can be deleted. Your role can't detach volumes.",
      });
      return;
    }
    if (volume.attached_to) {
      modal.confirm({
        title: `"${volume.name}" is attached to ${volume.attached_to_name || "an instance"}`,
        content: "Detach it first, then you can delete the volume.",
        okText: "Manage Attachments",
        cancelText: "Close",
        onOk: () => setAttachmentsFor(volume.volume_id),
      });
      return;
    }
    confirmDelete({
      title: `Delete "${volume.name}"?`,
      content: "This volume and its data will be removed. This can't be undone.",
      onOk: async () => {
        try {
          const res = await apiClient.delete(VOLUME_DELETE(accountId, projectId, volume.volume_id));
          messageComponent("success", res?.data?.message || "Volume deleted.");
        } catch (error) {
          messageComponent("error", getErrorMessage(error, "Couldn't delete the volume."));
        }
        fetchVolumes();
      },
    });
  };

  useEffect(() => {
    const search = searchValue.toLowerCase();
    setVolumeCopyData(
      volumeData?.filter((item) =>
        [
          item.name,
          getTypeName(item.volume_type),
          item.attached_to_name,
          item.status,
          getZoneName(item.availability_zone),
        ].some((value) => (value ?? "").toLowerCase().includes(search))
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volumeData, searchValue, zones, volumeTypes]);

  useEffect(() => {
    setPath(location.pathname);
  }, [location.pathname]);

  const attachmentsVolume = volumeData.find((v) => v.volume_id === attachmentsFor);

  return (
    <>
      {contextHolder}
      {deleteModal}
      <PageHeader
        pathname={path}
        title="Volumes"
        description={
          currentProject
            ? `Create, attach and manage block storage volumes.`
            : "Select a project in the top bar to see its volumes."
        }
      >
        <SearchInput value={searchValue} setSearchValue={setSearchValue} />
        {can("volume", "create") && (
          <CustomButton
            label="Create Volume"
            icon={<PlusOutlined />}
            onClick={createVolume}
            disabled={!projectId}
          />
        )}
      </PageHeader>
      <div className="mt-5">
        <CustomTable
          emptyTitle={searchValue ? "No matching volumes" : "No volumes"}
          emptyDescription={
            searchValue
              ? "Nothing matches your search. Try a different search."
              : "Create a volume to add storage."
          }
          columns={columns}
          dataSource={volumeCopyData}
          loading={loading}
          rowKey="volume_id"
          bordered
        />
      </div>
      {volumeDetail?.state && (
        <Drawer
          item={volumeDetail?.data}
          title={"Volume Detail"}
          open={volumeDetail?.state}
          onClose={onClose}
        />
      )}
      {volumeModal && (
        <VolumeModal
          open={!!volumeModal}
          mode={volumeModal.mode}
          volume={volumeModal.volume}
          volumeTypes={volumeTypes}
          zones={zones}
          instances={instances}
          volumes={volumeData}
          onClose={() => setVolumeModal(null)}
          onSave={saveVolume}
        />
      )}
      {extendVolume && (
        <ExtendVolumeModal
          open={!!extendVolume}
          volume={extendVolume}
          volumeType={volumeTypes.find((t) => t.type_id === extendVolume.volume_type)}
          onClose={() => setExtendVolume(null)}
          onSave={saveExtend}
        />
      )}
      {attachmentsVolume && (
        <AttachmentsModal
          key={`${attachmentsVolume.volume_id}-${attachmentsVolume.attached_to}`}
          open={!!attachmentsVolume}
          volume={attachmentsVolume}
          instances={instances}
          zoneName={getZoneName(attachmentsVolume.availability_zone)}
          onClose={() => setAttachmentsFor(null)}
          onAttach={attachVolume}
          onDetach={detachVolume}
        />
      )}
    </>
  );
}

export default Volumes;
