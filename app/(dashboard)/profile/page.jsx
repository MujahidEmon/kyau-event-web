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
        description="Update your own name and phone, or change your password. University IT manages email addresses and roles."
      />

      <div className="grid g-2">
        <Card>
          <CardHeader
            title="Your details"
            description="Only name and phone can be changed from here."
          />
          <ProfileForm key={me?.id ?? "pending"} me={me} />
        </Card>

        <div className="col g14">
          <Card>
            <CardHeader title="Account" description="Issued by the university." />
            <div className="col g1">
              <div className="kv">
                <span className="k">Email</span>
                <span className="v">{me?.email ?? "—"}</span>
              </div>
              {me?.studentId ? (
                <div className="kv">
                  <span className="k">Student ID</span>
                  <span className="v mono">{me.studentId}</span>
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
