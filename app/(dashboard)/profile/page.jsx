"use client";

import { ChangePasswordForm } from "@/components/account/change-password-form";
import { ProfileForm } from "@/components/account/profile-form";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { formatTitle } from "@/lib/format";
import { useAuth } from "@/lib/auth-context";

export default function ProfilePage() {
  const { me } = useAuth();

  return (
    <>
      <PageHeader
        title="Profile"
        description="Update your name, contact no or university email. Student ID, department, status and roles are managed by the university."
      />

      <div className="grid g-2" style={{ alignItems: "start" }}>
        <Card>
          <CardHeader
            title="Your details"
            description="Name, contact no and university email can be updated here."
          />
          <ProfileForm key={me?.id ?? "pending"} me={me} />
        </Card>

        <div className="col g16">
          <Card>
            <CardHeader title="Account" description="Issued and managed by the university." />
            <div className="col g1">
              {me?.studentId ? (
                <div className="kv">
                  <span className="k">Student ID</span>
                  <span className="v mono">{me.studentId}</span>
                </div>
              ) : null}
              {me?.employeeId ? (
                <div className="kv">
                  <span className="k">Employee ID</span>
                  <span className="v mono">{me.employeeId}</span>
                </div>
              ) : null}
              <div className="kv">
                <span className="k">Department</span>
                <span className="v">{me?.department?.name ?? "—"}</span>
              </div>
              <div className="kv">
                <span className="k">Status</span>
                <span className="v">{me?.status ? formatTitle(me.status) : "—"}</span>
              </div>
              <div className="kv">
                <span className="k">Roles</span>
                <span className="v row wrap g6">
                  {me?.roles?.length
                    ? me.roles.map((role, index) => (
                        <Badge key={`${role.name}-${index}`} tone="brand">
                          {formatTitle(role.name)}
                        </Badge>
                      ))
                    : "—"}
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Password"
              description="Changing your password signs out every other session."
            />
            <ChangePasswordForm />
          </Card>
        </div>
      </div>
    </>
  );
}
