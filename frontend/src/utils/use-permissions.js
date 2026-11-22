import { useSelector } from "react-redux";
import { getPermissionKey } from "./permissions";

// What the logged-in person may do in the current project.
// The root user can do everything; a sub-user gets the permissions of their role in
// the current project (sent with each project by the project list API).
// Usage: const { can } = usePermissions(); can("instance", "create")
export function usePermissions() {
  const isSuperuser = useSelector((state) => state.auth.user?.is_superuser) !== false;
  const { projects, currentProject } = useSelector((state) => state.project);
  const permissions =
    projects.find((p) => p.project_id === currentProject?.project_id)?.permissions ?? [];

  const can = (module, action) =>
    isSuperuser || permissions.includes(getPermissionKey(module, action));

  return { can, isSuperuser, hasProject: !!currentProject };
}
