"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PermissionGate } from "@/components/ui/permission-gate";
import { Select } from "@/components/ui/select";
import { Icon } from "@/components/ui/icons";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listMyCommittees, listTasks, updateTask } from "@/lib/api/committees";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate, formatTitle } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const TASK_STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];

export default function MyCommitteesPage() {
  return (
    <PermissionGate
      any={["committee:read_assigned", "committee:manage", "committee:update_own_task"]}
      title="Committees are not available to you"
      description="Committee duties are shown to members and event managers."
    >
      <MyCommitteesContent />
    </PermissionGate>
  );
}

function MyCommitteesContent() {
  const [selected, setSelected] = useState("");
  const { me } = useAuth();
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const committees = useAuthedQuery({
    queryKey: queryKeys.myCommittees,
    queryFn: () => listMyCommittees(),
  });

  const active = selected || committees.data?.[0]?.id || "";

  const tasks = useAuthedQuery({
    queryKey: queryKeys.tasks(active, { limit: 50 }),
    queryFn: () => listTasks(active, { limit: 50 }),
    enabled: Boolean(active),
  });

  const activeCommittee = committees.data?.find((committee) => committee.id === active);
  const isLead = activeCommittee?.myRole === "LEAD";
  const updateStatus = useMutation({
    mutationFn: ({ taskId, status }) => updateTask(taskId, { status }),
    onSuccess: () => {
      toast.ok("Task updated");
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(active, { limit: 50 }) });
      queryClient.invalidateQueries({ queryKey: queryKeys.myCommittees });
    },
    onError: (mutationError) => toast.error("Could not update task", describeError(mutationError)),
  });

  return (
    <>
      <PageHeader
        title="Committees"
        description="Your committee memberships and the tasks assigned to them."
        actions={
          <Link className="btn secondary" href="/events">
            <Icon name="events" size={15} />
            Events
          </Link>
        }
      />

      {committees.isPending ? (
        <Card>
          <SkeletonList rows={3} />
        </Card>
      ) : committees.error ? (
        <Card>
          <ErrorState error={committees.error} onRetry={() => committees.refetch()} />
        </Card>
      ) : committees.data?.length ? (
        <div className="split-l">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">My committees</div>
                <div className="sub">{committees.data.length} membership(s)</div>
              </div>
            </div>
            <div className="col g2">
              {committees.data.map((committee) => (
                <button
                  key={committee.id}
                  type="button"
                  className={`qrow ${committee.id === active ? "pick" : ""}`.trim()}
                  onClick={() => setSelected(committee.id)}
                >
                  <span className="li-ic brand">
                    <Icon name="layers" size={14} />
                  </span>
                  <span className="grow" style={{ minWidth: 0, textAlign: "left" }}>
                    <span className="t-sm strong" style={{ display: "block" }}>
                      {committee.name ?? formatTitle(committee.type)}
                    </span>
                    <span className="t-cap muted">{formatTitle(committee.myRole ?? committee.roleInCommittee ?? committee.role ?? "MEMBER")}</span>
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Tasks</div>
                <div className="sub">A plain member can update only status and notes of their own task.</div>
              </div>
            </div>
            {tasks.isPending ? (
              <SkeletonList rows={3} />
            ) : tasks.error ? (
              <ErrorState error={tasks.error} onRetry={() => tasks.refetch()} />
            ) : tasks.data?.items?.length ? (
              <div className="col g2">
                {tasks.data.items.map((task) => (
                  <div className="row between panel" key={task.id}>
                    <div style={{ minWidth: 0 }}>
                      <div className="t-sm strong">{task.title}</div>
                      <div className="t-cap muted">
                        {task.assignee?.fullName ?? "Unassigned"}
                        {task.dueAt ? ` · due ${formatDate(task.dueAt)}` : ""}
                      </div>
                    </div>
                    {can("committee:manage_tasks") || isLead || task.assigneeId === me?.id ? (
                      <Select
                        aria-label={`Status for ${task.title}`}
                        style={{ width: 150 }}
                        value={task.status ?? "TODO"}
                        onChange={(changeEvent) =>
                          updateStatus.mutate({ taskId: task.id, status: changeEvent.target.value })
                        }
                      >
                        {TASK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {formatTitle(status)}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <Badge
                        tone={task.status === "DONE" ? "ok" : task.status === "IN_PROGRESS" ? "warn" : "neutral"}
                      >
                        {formatTitle(task.status ?? "TODO")}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="clipboard"
                title="No tasks"
                description="Tasks created for this committee appear here."
              />
            )}
          </Card>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon="layers"
            title="No committee memberships"
            description="You are not a member of any event committee yet."
          />
        </Card>
      )}
    </>
  );
}
