"use client";

import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { FacultyDashboard } from "@/components/dashboard/faculty-dashboard";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { SuperAdminDashboard } from "@/components/dashboard/super-admin-dashboard";
import { usePermissions } from "@/lib/auth-context";
import { dashboardKind } from "@/lib/roles";

export default function DashboardPage() {
  const { can } = usePermissions();
  const kind = dashboardKind(null, can);

  if (kind === "super-admin") return <SuperAdminDashboard />;
  if (kind === "admin") return <AdminDashboard />;
  if (kind === "faculty") return <FacultyDashboard />;
  return <StudentDashboard />;
}
