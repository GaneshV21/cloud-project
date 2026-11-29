import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Spin, Tooltip } from "antd";
import { CheckCircleFilled, InfoCircleOutlined } from "@ant-design/icons";
import { FaWindows } from "react-icons/fa";
import {
  SiAlmalinux,
  SiCentos,
  SiDebian,
  SiFedora,
  SiRockylinux,
  SiUbuntu,
} from "react-icons/si";
import PageHeader from "../../utils/page-header";
import {
  CustomButton,
  CustomInput,
  CustomSecondaryButton,
  CustomSelect,
} from "../../utils/custom-input";
import { formatAmount, getAvatarColor } from "../../utils/common";
import PATH from "../../utils/Path";
import apiClient, { getErrorMessage } from "../../utils/api-client";
import {
  INSTANCE_CREATE,
  INSTANCE_FLAVORS,
  INSTANCE_IMAGES,
  KEYPAIR_LIST,
  NETWORK_LIST,
  NETWORK_ZONES,
  SECURITY_GROUP_LIST,
} from "../../utils/api-endpoints";
import ZonePicker from "../../components/page/Network/ZonePicker";
import { messageComponent } from "../../utils/message-component";

const BREADCRUMB = [
  { title: "Compute" },
  { title: "Instances", path: PATH.Instances },
  { title: "Create Instance" },
];

// Same rule as the backend: 1-63 letters, numbers, dots, dashes, underscores
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

// Logo and brand color per image family
const OS_LOGOS = {
  ubuntu: { Icon: SiUbuntu, color: "#E95420" },
  debian: { Icon: SiDebian, color: "#A81D33" },
  rocky: { Icon: SiRockylinux, color: "#10B981" },
  alma: { Icon: SiAlmalinux, color: "#0F4266" },
  centos: { Icon: SiCentos, color: "#262577" },
  fedora: { Icon: SiFedora, color: "#51A2DA" },
  windows: { Icon: FaWindows, color: "#0078D4" },
};

const OsLogo = ({ family, name, size = 28 }) => {
  const logo = OS_LOGOS[family];
  if (!logo) {
    return (
      <div
        className="rounded-md flex items-center justify-center text-white font-medium"
        style={{ width: size, height: size, backgroundColor: getAvatarColor(name) }}
      >
        {name?.[0]?.toUpperCase()}
      </div>
    );
  }
  const { Icon, color } = logo;
  return <Icon style={{ fontSize: size, color }} />;
};

const Label = ({ children, required, hint }) => (
  <div className="flex items-center justify-between mb-1">
    <p className="text-[13px] font-medium text-[#344054]">
      {children} {required && <span className="text-[#F04438]">*</span>}
    </p>
    {hint}
  </div>
);

// Numbered card for one step of the form; turns green once it's filled in
const Section = ({ step, title, description, done, children }) => (
  <div className="bg-white rounded-xl border-solid border-[1px] border-[#EAECF0] p-5">
    <div className="flex items-start gap-3 mb-4">
      {done ? (
        <CheckCircleFilled className="text-[24px] text-[#079455] mt-[2px]" />
      ) : (
        <div className="h-6 w-6 shrink-0 mt-[2px] rounded-full bg-[#EEF0FF] text-[#5142D4] text-[12px] font-semibold flex items-center justify-center">
          {step}
        </div>
      )}
      <div className="flex flex-col">
        <p className="text-[16px] font-semibold text-[#181D27]">{title}</p>
        <p className="text-[13px] text-[#667085]">{description}</p>
      </div>
    </div>
    {children}
  </div>
);

// Shown inside a section when the project has none of something
const EmptyNote = ({ children, linkTo, linkLabel }) => (
  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#F9FAFB] border-solid border-[1px] border-[#EAECF0]">
    <span className="text-[13px] text-[#667085]">{children}</span>
    <Link to={linkTo} className="text-[13px] font-medium !text-[#5142D4] hover:underline">
      {linkLabel}
    </Link>
  </div>
);

const SpecChip = ({ children }) => (
  <span className="px-2 py-[1px] rounded-md bg-[#F2F4F7] text-[12px] text-[#344054]">
    {children}
  </span>
);

const SummaryRow = ({ label, children }) => (
  <div className="flex justify-between items-start gap-3 py-2 border-solid border-0 border-b-[1px] border-[#F2F4F7] last:border-b-0">
    <span className="text-[13px] text-[#667085] shrink-0">{label}</span>
    <div className="text-[13px] text-[#101828] font-medium text-right min-w-0 break-words">
      {children || <span className="text-[#98A2B3] font-normal">Not selected</span>}
    </div>
  </div>
);

function CreateInstance() {
  const navigate = useNavigate();
  const path = useLocation().pathname;
  const accountId = useSelector((state) => state.auth.user?.account_id);
  const projects = useSelector((state) => state.project.projects);
  const currentProject = useSelector((state) => state.project.currentProject);

  const [form, setForm] = useState({
    name: "",
    projectId: currentProject?.project_id,
    zone: undefined,
    imageId: undefined,
    flavorId: undefined,
    networkId: undefined,
    securityGroupIds: [],
    keypairId: undefined,
  });
  const [nameTouched, setNameTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  // Catalog (same for every project)
  const [images, setImages] = useState([]);
  const [flavors, setFlavors] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [category, setCategory] = useState("All");
  const [zones, setZones] = useState([]);

  // Resources of the chosen project
  const [networks, setNetworks] = useState([]);
  const [securityGroups, setSecurityGroups] = useState([]);
  const [keypairs, setKeypairs] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (!accountId) return;
    setCatalogLoading(true);
    Promise.all([
      apiClient.get(INSTANCE_IMAGES(accountId)),
      apiClient.get(INSTANCE_FLAVORS(accountId)),
      apiClient.get(NETWORK_ZONES(accountId)),
    ])
      .then(([imageRes, flavorRes, zoneRes]) => {
        setImages(imageRes?.data?.data ?? []);
        setFlavors(flavorRes?.data?.data ?? []);
        setZones(zoneRes?.data?.data ?? []);
      })
      .catch((error) =>
        messageComponent("error", getErrorMessage(error, "Couldn't load zones, images and flavors."))
      )
      .finally(() => setCatalogLoading(false));
  }, [accountId]);

  // Switching project clears what was picked from the old one
  useEffect(() => {
    setForm((prev) => ({ ...prev, networkId: undefined, securityGroupIds: [], keypairId: undefined }));
    if (!accountId || !form.projectId) return;
    setProjectLoading(true);
    Promise.all([
      apiClient.get(NETWORK_LIST(accountId, form.projectId)),
      apiClient.get(SECURITY_GROUP_LIST(accountId, form.projectId)),
      apiClient.get(KEYPAIR_LIST(accountId, form.projectId)),
    ])
      .then(([networkRes, groupRes, keypairRes]) => {
        setNetworks(networkRes?.data?.data ?? []);
        setSecurityGroups(groupRes?.data?.data ?? []);
        setKeypairs(keypairRes?.data?.data ?? []);
      })
      .catch((error) => {
        setNetworks([]);
        setSecurityGroups([]);
        setKeypairs([]);
        messageComponent("error", getErrorMessage(error, "Couldn't load the project's resources."));
      })
      .finally(() => setProjectLoading(false));
  }, [accountId, form.projectId]);

  const image = images.find((i) => i.image_id === form.imageId);
  const flavor = flavors.find((f) => f.flavor_id === form.flavorId);
  const network = networks.find((n) => n.network_id === form.networkId);
  const keypair = keypairs.find((k) => k.keypair_id === form.keypairId);
  const project = projects.find((p) => p.project_id === form.projectId);
  const zone = zones.find((z) => z.zone_id === form.zone);

  // Only networks in the chosen zone can be picked
  const zoneNetworks = networks.filter((n) => n.availability_zone === form.zone);
  const networksPerZone = networks.reduce((acc, n) => {
    acc[n.availability_zone] = (acc[n.availability_zone] ?? 0) + 1;
    return acc;
  }, {});

  // A new zone clears a network from another zone
  const chooseZone = (zoneId) =>
    setForm((prev) => ({
      ...prev,
      zone: zoneId,
      networkId: networks.some((n) => n.network_id === prev.networkId && n.availability_zone === zoneId)
        ? prev.networkId
        : undefined,
    }));

  // A flavor is too small when its disk can't hold the chosen image
  const tooSmall = (f) => image && f.disk_gb < image.min_disk_gb;

  // Picking a bigger image can rule out the chosen flavor
  useEffect(() => {
    if (flavor && tooSmall(flavor)) setField("flavorId", undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.imageId]);

  const categories = useMemo(
    () => ["All", ...new Set(flavors.map((f) => f.category))],
    [flavors]
  );
  const visibleFlavors = flavors.filter((f) => category === "All" || f.category === category);

  const name = form.name.trim();
  const nameError = nameTouched && name && !NAME_REGEX.test(name)
    ? "Use 1-63 letters, numbers, dots, dashes or underscores, starting with a letter or number."
    : nameTouched && !name
    ? "Instance name is required."
    : "";

  const steps = {
    details: NAME_REGEX.test(name) && !!project && !!zone,
    image: !!image,
    flavor: !!flavor,
    network: !!network && form.securityGroupIds.length > 0,
    access: !!keypair,
  };
  const ready = Object.values(steps).every(Boolean);

  const handleCreate = async () => {
    if (!ready || saving) return;
    setSaving(true);
    try {
      const res = await apiClient.post(INSTANCE_CREATE(accountId, form.projectId), {
        name,
        availability_zone: form.zone,
        image_id: form.imageId,
        flavor_id: form.flavorId,
        network_id: form.networkId,
        securitygroup_ids: form.securityGroupIds,
        keypair_id: form.keypairId,
      });
      messageComponent("success",
        form.projectId === currentProject?.project_id
          ? res?.data?.message || "Instance created."
          : `Instance created in ${project?.name}.`
      );
      navigate(PATH.Instances);
    } catch (error) {
      messageComponent("error", getErrorMessage(error, "Couldn't create the instance."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        pathname={path}
        breadcrumbItems={BREADCRUMB}
        title="Create Instance"
        description="Pick an image, a size and a network, then launch your instance."
      />

      <div className="flex flex-col lg:flex-row gap-5 items-start mt-5 pb-5">
        {/* Steps */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
          <Section
            step={1}
            title="Details"
            description="Name the instance and choose its project and availability zone."
            done={steps.details}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label required>Instance name</Label>
                <CustomInput
                  autoFocus
                  placeholder="e.g. web-server-01"
                  maxLength={63}
                  value={form.name}
                  status={nameError ? "error" : undefined}
                  onChange={(e) => setField("name", e.target.value)}
                  onBlur={() => setNameTouched(true)}
                />
                {nameError && <p className="text-[12px] text-[#F04438] mt-1">{nameError}</p>}
              </div>
              <div>
                <Label required>Project</Label>
                <CustomSelect
                  showSearch
                  className="w-full"
                  placeholder="Select project"
                  optionFilterProp="searchText"
                  value={form.projectId}
                  onChange={(value) => setField("projectId", value)}
                  options={projects.map((p) => ({
                    value: p.project_id,
                    searchText: p.name,
                    label: (
                      <div className="flex items-center gap-2">
                        <div
                          className="h-5 w-5 shrink-0 rounded-md flex items-center justify-center text-white text-[10px] font-medium"
                          style={{ backgroundColor: getAvatarColor(p.name) }}
                        >
                          {p.name?.[0]?.toUpperCase()}
                        </div>
                        {p.name}
                      </div>
                    ),
                  }))}
                />
              </div>
            </div>
            <div className="mt-4">
              <Label required>Availability zone</Label>
              <ZonePicker
                zones={zones}
                value={form.zone}
                counts={networksPerZone}
                onChange={chooseZone}
              />
            </div>
          </Section>

          <Section
            step={2}
            title="Image"
            description="The operating system the instance boots from."
            done={steps.image}
          >
            <Spin spinning={catalogLoading}>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                {images.map((img) => {
                  const selected = img.image_id === form.imageId;
                  return (
                    <button
                      type="button"
                      key={img.image_id}
                      onClick={() => setField("imageId", img.image_id)}
                      className={`relative flex flex-col items-start gap-3 p-4 rounded-xl text-left cursor-pointer border-solid border-[1px] transition-colors ${
                        selected
                          ? "border-[#5142D4] bg-[#F8F7FF] shadow-[0_0_0_3px_#5142D41A]"
                          : "border-[#EAECF0] bg-white hover:border-[#C7C2F3]"
                      }`}
                    >
                      {selected && (
                        <CheckCircleFilled className="absolute top-3 right-3 text-[#5142D4]" />
                      )}
                      <OsLogo family={img.family} name={img.name} />
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-[#101828] truncate">
                          {img.name}
                        </span>
                        <span className="text-[13px] text-[#667085] truncate">{img.version}</span>
                      </div>
                      <span className="text-[12px] text-[#98A2B3]">{img.size_gb} GB image</span>
                    </button>
                  );
                })}
              </div>
            </Spin>
          </Section>

          <Section
            step={3}
            title="Flavor"
            description="CPU, memory and disk for the instance."
            done={steps.flavor}
          >
            <div className="flex flex-wrap gap-2 mb-3">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`px-3 h-8 rounded-full text-[13px] font-medium cursor-pointer border-solid border-[1px] ${
                    category === c
                      ? "bg-[#5142D4] border-[#5142D4] text-white"
                      : "bg-white border-[#D0D5DD] text-[#344054] hover:border-[#5142D4]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <Spin spinning={catalogLoading}>
              <div className="rounded-xl border-solid border-[1px] border-[#EAECF0] overflow-hidden">
                <div className="grid grid-cols-[1.6fr_1fr_1fr_1fr_1.1fr] px-4 py-2 bg-[#F9FAFB] text-sm text-gray-500">
                  <span>Flavor</span>
                  <span>vCPU</span>
                  <span>RAM</span>
                  <span>Disk</span>
                  <span className="text-right">Price</span>
                </div>
                {visibleFlavors.map((f) => {
                  const selected = f.flavor_id === form.flavorId;
                  const disabled = tooSmall(f);
                  const row = (
                    <button
                      type="button"
                      key={f.flavor_id}
                      disabled={disabled}
                      onClick={() => setField("flavorId", f.flavor_id)}
                      className={`grid grid-cols-[1.6fr_1fr_1fr_1fr_1.1fr] items-center w-full px-4 py-3 text-left border-solid border-0 border-t-[1px] border-[#EAECF0] ${
                        disabled
                          ? "bg-white opacity-50 cursor-not-allowed"
                          : selected
                          ? "bg-[#F8F7FF] cursor-pointer"
                          : "bg-white hover:bg-[#F9FAFB] cursor-pointer"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-4 w-4 shrink-0 rounded-full border-solid ${
                            selected ? "border-[5px] border-[#5142D4]" : "border-[1px] border-[#D0D5DD]"
                          }`}
                        />
                        <span className="flex flex-col min-w-0">
                          <span className="text-sm font-semibold text-[#101828]">{f.name}</span>
                          <span className="text-[12px] text-[#667085] truncate">{f.category}</span>
                        </span>
                      </span>
                      <span className="text-sm text-[#344054]">{f.vcpus} vCPU</span>
                      <span className="text-sm text-[#344054]">{f.ram_gb} GB</span>
                      <span className="text-sm text-[#344054]">{f.disk_gb} GB</span>
                      <span className="text-right">
                        <span className="text-sm font-semibold text-[#101828]">
                          {formatAmount(f.amount)}
                        </span>
                        <span className="text-[12px] text-[#667085]"> /hr</span>
                      </span>
                    </button>
                  );
                  return disabled ? (
                    <Tooltip
                      key={f.flavor_id}
                      title={`${image.name} ${image.version} needs at least ${image.min_disk_gb} GB disk`}
                    >
                      {row}
                    </Tooltip>
                  ) : (
                    row
                  );
                })}
              </div>
            </Spin>
          </Section>

          <Section
            step={4}
            title="Networking"
            description="Where the instance connects and which traffic is allowed."
            done={steps.network}
          >
            <Spin spinning={projectLoading}>
              <div className="flex flex-col gap-4">
                <div>
                  <Label required>Network</Label>
                  {!form.zone ? (
                    <CustomSelect
                      className="w-full"
                      placeholder="Select an availability zone first"
                      disabled
                    />
                  ) : zoneNetworks.length || projectLoading ? (
                    <CustomSelect
                      showSearch
                      className="w-full"
                      placeholder={`Select network in ${zone?.name ?? "this zone"}`}
                      optionFilterProp="searchText"
                      value={form.networkId}
                      onChange={(value) => setField("networkId", value)}
                      options={zoneNetworks.map((n) => ({
                        value: n.network_id,
                        searchText: n.name,
                        label: (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">{n.name}</span>
                            <span className="text-[12px] text-[#98A2B3]">{n.cidr}</span>
                          </div>
                        ),
                      }))}
                    />
                  ) : (
                    <EmptyNote linkTo={PATH.Networks} linkLabel="Go to Networks">
                      {networks.length
                        ? `No networks in ${zone?.name}. Pick another zone or create one.`
                        : "This project has no networks yet."}
                    </EmptyNote>
                  )}
                </div>
                <div>
                  <Label required>Security groups</Label>
                  {securityGroups.length || projectLoading ? (
                    <CustomSelect
                      mode="multiple"
                      allowClear
                      className="w-full"
                      placeholder="Select one or more security groups"
                      optionFilterProp="searchText"
                      maxTagCount="responsive"
                      value={form.securityGroupIds}
                      onChange={(value) => setField("securityGroupIds", value)}
                      options={securityGroups.map((g) => ({
                        value: g.securitygroup_id,
                        searchText: g.name,
                        label: g.name,
                        description: g.description,
                      }))}
                      optionRender={(option) => (
                        <div className="flex flex-col">
                          <span>{option.data.label}</span>
                          {option.data.description && (
                            <span className="text-[12px] text-[#98A2B3] truncate">
                              {option.data.description}
                            </span>
                          )}
                        </div>
                      )}
                    />
                  ) : (
                    <EmptyNote linkTo={PATH.SecurityGroups} linkLabel="Go to Security Groups">
                      This project has no security groups yet.
                    </EmptyNote>
                  )}
                </div>
              </div>
            </Spin>
          </Section>

          <Section
            step={5}
            title="Access"
            description="The SSH keypair used to log in to the instance."
            done={steps.access}
          >
            <Spin spinning={projectLoading}>
              <Label required>Keypair</Label>
              {keypairs.length || projectLoading ? (
                <CustomSelect
                  showSearch
                  className="w-full"
                  placeholder="Select keypair"
                  optionFilterProp="searchText"
                  value={form.keypairId}
                  onChange={(value) => setField("keypairId", value)}
                  options={keypairs.map((k) => ({
                    value: k.keypair_id,
                    searchText: k.name,
                    label: (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">{k.name}</span>
                        <span className="text-[12px] text-[#98A2B3] uppercase">{k.type}</span>
                      </div>
                    ),
                  }))}
                />
              ) : (
                <EmptyNote linkTo={PATH.Keypairs} linkLabel="Go to Keypairs">
                  This project has no keypairs yet.
                </EmptyNote>
              )}
            </Spin>
          </Section>
        </div>

        {/* Summary */}
        <div className="w-full lg:w-[320px] shrink-0 lg:sticky lg:top-0 bg-white rounded-xl border-solid border-[1px] border-[#EAECF0] p-5 flex flex-col gap-4">
          <p className="text-[16px] font-semibold text-[#181D27]">Summary</p>
          <div className="flex flex-col">
            <SummaryRow label="Name">{NAME_REGEX.test(name) && name}</SummaryRow>
            <SummaryRow label="Project">{project?.name}</SummaryRow>
            <SummaryRow label="Zone">{zone && `${zone.name} (${zone.region})`}</SummaryRow>
            <SummaryRow label="Image">
              {image && (
                <span className="flex items-center justify-end gap-2">
                  <OsLogo family={image.family} name={image.name} size={14} />
                  {image.name} {image.version}
                </span>
              )}
            </SummaryRow>
            <SummaryRow label="Flavor">
              {flavor && (
                <div className="flex flex-col items-end gap-1">
                  <span>
                    {flavor.name}
                    <span className="text-[#5142D4]"> · {formatAmount(flavor.amount)}/hr</span>
                  </span>
                  <span className="flex flex-wrap justify-end gap-1">
                    <SpecChip>{flavor.vcpus} vCPU</SpecChip>
                    <SpecChip>{flavor.ram_gb} GB RAM</SpecChip>
                    <SpecChip>{flavor.disk_gb} GB disk</SpecChip>
                  </span>
                </div>
              )}
            </SummaryRow>
            <SummaryRow label="Network">{network?.name}</SummaryRow>
            <SummaryRow label="Security groups">
              {form.securityGroupIds.length > 0 &&
                securityGroups
                  .filter((g) => form.securityGroupIds.includes(g.securitygroup_id))
                  .map((g) => g.name)
                  .join(", ")}
            </SummaryRow>
            <SummaryRow label="Keypair">{keypair?.name}</SummaryRow>
          </div>
          {/* Cost of the chosen flavor, from the billamounts price list */}
          <div className="flex items-end justify-between gap-3 p-3 rounded-xl bg-[#F8F7FF] border-solid border-[1px] border-[#E4E1FB]">
            <div className="flex flex-col">
              <span className="text-[13px] text-[#667085]">Estimated cost</span>
              <span className="text-[12px] text-[#98A2B3]">
                {flavor ? `${flavor.name} flavor` : "Pick a flavor to see the price"}
              </span>
            </div>
            <span className="text-[22px] leading-7 font-semibold text-[#5142D4]">
              {flavor ? formatAmount(flavor.amount) : "—"}
              {flavor && <span className="text-[13px] font-normal text-[#667085]"> / hour</span>}
            </span>
          </div>
          {!ready && (
            <p className="flex items-center gap-2 text-[12px] text-[#667085]">
              <InfoCircleOutlined />
              Complete every step to create the instance.
            </p>
          )}
          <div className="flex flex-col gap-2">
            <CustomButton
              label="Create Instance"
              className="w-full"
              disabled={!ready}
              loading={saving}
              onClick={handleCreate}
            />
            <CustomSecondaryButton
              label="Cancel"
              className="w-full"
              disabled={saving}
              onClick={() => navigate(PATH.Instances)}
            />
          </div>
        </div>
      </div>
    </>
  );
}

export default CreateInstance;
