import React, { useState } from "react";
import FormModal from "../../../utils/form-modal";
import { FolderOpenOutlined } from "@ant-design/icons";
import {
  CustomButton,
  CustomInput,
  CustomSecondaryButton,
  CustomTextArea,
} from "../../../utils/custom-input";

const MAX_DESCRIPTION = 200;

function ProjectModal({ open, mode, project, existingNames = [], onClose, onSave }) {
  const isEdit = mode === "edit";
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) return setError("Project name is required.");
    if (existingNames.some((n) => n.toLowerCase() === trimmed.toLowerCase())) {
      return setError("A project with this name already exists.");
    }
    setSaving(true);
    try {
      await onSave({ ...project, name: trimmed, description: description.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      icon={FolderOpenOutlined}
      open={open}
      onCancel={onClose}
      width={480}
      title={<>{isEdit ? "Edit Project" : "Create Project"}</>}
      description={<>{isEdit
              ? "Update the project's name and description."
              : "Create a project to group your resources and members."}</>}
      footer={
        <div className="flex justify-end gap-2">
          <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
          <CustomButton
            label={isEdit ? "Save Changes" : "Create Project"}
            onClick={handleSave}
            loading={saving}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4 mt-3">
        <div>
          <p className="text-[13px] font-medium text-[#344054] mb-1">
            Project name <span className="text-[#F04438]">*</span>
          </p>
          <CustomInput
            autoFocus
            placeholder="e.g. Dev Project"
            maxLength={50}
            value={name}
            status={error ? "error" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            onPressEnter={handleSave}
          />
          {error && <p className="text-[12px] text-[#F04438] mt-1">{error}</p>}
        </div>
        <div>
          <p className="text-[13px] font-medium text-[#344054] mb-1">Description</p>
          <CustomTextArea
            rows={3}
            placeholder="What is this project for?"
            maxLength={MAX_DESCRIPTION}
            showCount
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>
    </FormModal>
  );
}

export default ProjectModal;
