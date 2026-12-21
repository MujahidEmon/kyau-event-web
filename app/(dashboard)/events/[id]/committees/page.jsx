"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  addCommitteeMember,
  createCommittee,
  createTask,
  deleteCommittee,
  deleteTask,
  getCommittee,
  listEventCommittees,
  listTasks,
  removeCommitteeMember,
  updateCommittee,
  updateTask,
} from "@/lib/api/committees";
import { listAssignableUsers, getEvent } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate, formatTitle, fromDateTimeInput, toDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const COMMITTEE_TYPES = [
  "ORGANIZING",
  "REGISTRATION",
  "TRANSPORT",
  "FINANCE",
  "HOSPITALITY",
  "DISCIPLINE",
  "MEDIA",
  "DECORATION",
  "TECHNICAL",
  "RECEPTION",
  "CULTURAL",
  "VOLUNTEER",
];
const TASK_STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];

const memberUserId = (member) => member?.user?.id ?? member?.userId ?? "";

export default function EventCommitteesPage() {
  return (
    <PermissionGate
      any={["committee:read_assigned", "committee:manage", "committee:update_own_task"]}
      title="Committees are not available to you"
      description="Event committees are visible to committee members and event managers."
    >
      <EventCommitteesContent />
    </PermissionGate>
  );
}

function EventCommitteesContent() {
  const params = useParams();
  const eventId = params?.id;
  const { canForEvent } = usePermissions();
  const { me } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId ?? me?.department?.id;
  const canManage = canForEvent("committee:manage", eventId, departmentId);
  const canManageTasks = canForEvent("committee:manage_tasks", eventId, departmentId);
  const canUpdateOwnTask = canForEvent("committee:update_own_task", eventId, departmentId);

  const [selected, setSelected] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [committeeForm, setCommitteeForm] = useState({ type: "ORGANIZING", name: "" });
  const [memberForm, setMemberForm] = useState({ userId: "", roleInCommittee: "MEMBER" });
  const [taskForm, setTaskForm] = useState({ title: "", assigneeId: "", dueAt: "" });
  const [taskEdit, setTaskEdit] = useState(null);
  const [taskEditError, setTaskEditError] = useState(null);
  const [committeeEdit, setCommitteeEdit] = useState(null);
  const [committeeEditError, setCommitteeEditError] = useState(null);

  const committees = useAuthedQuery({
    queryKey: queryKeys.committees(eventId),
    queryFn: () => listEventCommittees(eventId),
    enabled: Boolean(eventId),
  });

  const active = selected || committees.data?.[0]?.id || "";

  const committee = useAuthedQuery({
    queryKey: queryKeys.committee(active),
    queryFn: () => getCommittee(active),
    enabled: Boolean(active),
  });

  const tasks = useAuthedQuery({
    queryKey: queryKeys.tasks(active, { limit: 50 }),
    queryFn: () => listTasks(active, { limit: 50 }),
    enabled: Boolean(active),
  });

  const users = useAuthedQuery({
    queryKey: queryKeys.assignableUsers(eventId),
    queryFn: () => listAssignableUsers(eventId, { limit: 100 }),
    enabled: canManage && Boolean(eventId),
    staleTime: 60_000,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["committees", eventId] });
    if (active) {
      queryClient.invalidateQueries({ queryKey: queryKeys.committee(active) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(active, { limit: 50 }) });
    }
  };

  const create = useMutation({
    mutationFn: () =>
      createCommittee(eventId, {
        type: committeeForm.type,
        ...(committeeForm.name.trim() ? { name: committeeForm.name.trim() } : {}),
      }),
    onSuccess: (result) => {
      toast.ok("Committee created");
      setCreateOpen(false);
      setCommitteeForm({ type: "ORGANIZING", name: "" });
      setSelected(result.id);
      refresh();
    },
    onError: (mutationError) => toast.error("Could not create", describeError(mutationError)),
  });

  const remove = useMutation({
    mutationFn: (id) => deleteCommittee(id),
    onSuccess: () => {
      toast.ok("Committee deleted");
      setSelected("");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not delete", describeError(mutationError)),
  });

  const addMember = useMutation({
    mutationFn: () => addCommitteeMember(active, memberForm),
    onSuccess: () => {
      toast.ok("Member added");
      setMemberForm({ userId: "", roleInCommittee: "MEMBER" });
      refresh();
    },
    onError: (mutationError) => toast.error("Could not add member", describeError(mutationError)),
  });

  const addTask = useMutation({
    mutationFn: () =>
      createTask(active, {
        title: taskForm.title.trim(),
        ...(taskForm.assigneeId ? { assigneeId: taskForm.assigneeId } : {}),
        ...(taskForm.dueAt ? { dueAt: fromDateTimeInput(taskForm.dueAt) } : {}),
      }),
    onSuccess: () => {
      toast.ok("Task created");
      setTaskForm({ title: "", assigneeId: "", dueAt: "" });
      refresh();
    },
    onError: (mutationError) => toast.error("Could not create task", describeError(mutationError)),
  });

  const changeStatus = useMutation({
    mutationFn: ({ taskId, status }) => updateTask(taskId, { status }),
    onSuccess: () => {
      toast.ok("Task updated");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not update task", describeError(mutationError)),
  });

  const saveTask = useMutation({
    mutationFn: () =>
      updateTask(taskEdit.id, {
        title: taskEdit.title.trim(),
        status: taskEdit.status,
        assigneeId: taskEdit.assigneeId || null,
        dueAt: taskEdit.dueAt ? fromDateTimeInput(taskEdit.dueAt) : null,
        notes: taskEdit.notes.trim() || null,
      }),
    onSuccess: () => {
      toast.ok("Task saved");
      setTaskEdit(null);
      setTaskEditError(null);
      refresh();
    },
    onError: (mutationError) => setTaskEditError(describeError(mutationError)),
  });

  const saveCommittee = useMutation({
    mutationFn: () =>
      updateCommittee(committeeEdit.id, {
        name: committeeEdit.name.trim(),
        description: committeeEdit.description.trim() || null,
      }),
    onSuccess: () => {
      toast.ok("Committee updated");
      setCommitteeEdit(null);
      setCommitteeEditError(null);
      refresh();
    },
    onError: (mutationError) => setCommitteeEditError(describeError(mutationError)),
  });

  return (
    <>
      <PageHeader
        title="Committees"
        description="Committee membership grants event-scoped rights only; it never widens event administration."
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Icon name="plus" size={15} />
              New committee
            </Button>
          ) : null
        }
      />

      {eventId ? <EventTabs eventId={eventId} /> : null}

      {committees.isPending ? (
        <Card>
          <SkeletonText lines={4} />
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
                <div className="t-card">Committees</div>
                <div className="sub">{committees.data.length} for this event</div>
              </div>
            </div>
            <div className="col g2">
              {committees.data.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`qrow ${row.id === active ? "pick" : ""}`.trim()}
                  onClick={() => setSelected(row.id)}
                >
                  <span className="li-ic brand">
                    <Icon name="layers" size={14} />
                  </span>
                  <span className="grow" style={{ minWidth: 0, textAlign: "left" }}>
                    <span className="t-sm strong" style={{ display: "block" }}>
                      {row.name ?? formatTitle(row.type)}
                    </span>
                    <span className="t-cap muted">
                      {formatTitle(row.type)} · {row.memberCount ?? row.members?.length ?? 0} members
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <div className="col g16">
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">
                    {committee.data?.name ?? formatTitle(committee.data?.type ?? "Committee")}
                  </div>
                  <div className="sub">Members and leads.</div>
                </div>
                {canManage && active ? (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setCommitteeEdit({
                          id: committee.data?.id ?? active,
                          name: committee.data?.name ?? "",
                          description: committee.data?.description ?? "",
                        })
                      }
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove.mutate(active)}
                      loading={remove.isPending}
                    >
                      Delete committee
                    </Button>
                  </>
                ) : null}
              </div>

              {committee.isPending ? (
                <SkeletonText lines={3} />
              ) : committee.error ? (
                <ErrorState error={committee.error} onRetry={() => committee.refetch()} />
              ) : committee.data?.members?.length ? (
                <div className="col g2">
                  {committee.data.members.map((member) => (
                    <div className="row between panel" key={member.id ?? memberUserId(member)}>
                      <div>
                        <div className="t-sm strong">
                          {member.user?.fullName ?? memberUserId(member).slice(0, 8)}
                        </div>
                        <div className="t-cap muted">
                          {formatTitle(member.roleInCommittee ?? "MEMBER")}
                        </div>
                      </div>
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            removeCommitteeMember(active, memberUserId(member))
                              .then(() => {
                                toast.ok("Member removed");
                                refresh();
                              })
                              .catch((mutationError) =>
                                toast.error("Could not remove", describeError(mutationError)),
                              )
                          }
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="t-cap muted">No members yet.</p>
              )}

              {canManage && active ? (
                <div className="grid g-2 mt12">
                  <Field
                    label="Person"
                    htmlFor="committee-member"
                    error={users.error ? describeError(users.error) : undefined}
                  >
                    <Select
                      id="committee-member"
                      value={memberForm.userId}
                      onChange={(changeEvent) =>
                        setMemberForm((current) => ({ ...current, userId: changeEvent.target.value }))
                      }
                    >
                      <option value="">Select a person…</option>
                      {(users.data?.items ?? []).map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.fullName}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Role" htmlFor="committee-role">
                    <Select
                      id="committee-role"
                      value={memberForm.roleInCommittee}
                      onChange={(changeEvent) =>
                        setMemberForm((current) => ({
                          ...current,
                          roleInCommittee: changeEvent.target.value,
                        }))
                      }
                    >
                      <option value="MEMBER">Member</option>
                      <option value="LEAD">Lead</option>
                    </Select>
                  </Field>
                  <div className="row" style={{ gridColumn: "1 / -1" }}>
                    <Button
                      size="s"
                      variant="secondary"
                      disabled={!memberForm.userId}
                      loading={addMember.isPending}
                      onClick={() => addMember.mutate()}
                    >
                      <Icon name="plus" size={13} />
                      Add member
                    </Button>
                  </div>
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Tasks</div>
                  <div className="sub">
                    A plain member may update only status and notes on their own task.
                  </div>
                </div>
              </div>

              {tasks.isPending ? (
                <SkeletonText lines={3} />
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
                      <div className="row g6">
                        {canManageTasks || (task.assigneeId === me?.id && canUpdateOwnTask) ? (
                          <Select
                            aria-label={`Status for ${task.title}`}
                            value={task.status ?? "TODO"}
                            onChange={(changeEvent) =>
                              changeStatus.mutate({ taskId: task.id, status: changeEvent.target.value })
                            }
                          >
                            {TASK_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {formatTitle(status)}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Badge tone="neutral">{formatTitle(task.status ?? "TODO")}</Badge>
                        )}
                        {canManageTasks ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setTaskEdit({
                                id: task.id,
                                title: task.title ?? "",
                                assigneeId: task.assigneeId ?? task.assignee?.id ?? "",
                                dueAt: toDateTimeInput(task.dueAt),
                                notes: task.notes ?? "",
                                status: task.status ?? "TODO",
                              });
                              setTaskEditError(null);
                            }}
                          >
                            Edit
                          </Button>
                        ) : null}
                        {canManageTasks ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              deleteTask(task.id)
                                .then(() => {
                                  toast.ok("Task deleted");
                                  refresh();
                                })
                                .catch((mutationError) =>
                                  toast.error("Could not delete", describeError(mutationError)),
                                )
                            }
                          >
                            Delete
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="t-cap muted">No tasks yet.</p>
              )}

              {canManageTasks && active ? (
                <div className="col g8 mt12">
                  <div className="grid g-2">
                    <Field label="Title" htmlFor="task-title">
                      <Input
                        id="task-title"
                        value={taskForm.title}
                        onChange={(changeEvent) =>
                          setTaskForm((current) => ({ ...current, title: changeEvent.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Assignee" htmlFor="task-assignee">
                      <Select
                        id="task-assignee"
                        value={taskForm.assigneeId}
                        onChange={(changeEvent) =>
                          setTaskForm((current) => ({
                            ...current,
                            assigneeId: changeEvent.target.value,
                          }))
                        }
                      >
                        <option value="">Unassigned</option>
                        {(committee.data?.members ?? []).map((member) => (
                          <option key={member.id ?? memberUserId(member)} value={memberUserId(member)}>
                            {member.user?.fullName ?? memberUserId(member)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Due" htmlFor="task-due">
                      <Input
                        id="task-due"
                        type="datetime-local"
                        value={taskForm.dueAt}
                        onChange={(changeEvent) =>
                          setTaskForm((current) => ({ ...current, dueAt: changeEvent.target.value }))
                        }
                      />
                    </Field>
                    <div className="row" style={{ alignItems: "flex-end" }}>
                      <Button
                        size="s"
                        variant="secondary"
                        disabled={taskForm.title.trim().length < 2}
                        loading={addTask.isPending}
                        onClick={() => addTask.mutate()}
                      >
                        <Icon name="plus" size={13} />
                        Add task
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon="layers"
            title="No committees"
            description="Create a committee to coordinate registration, logistics, or media for this event."
            action={
              canManage ? (
                <Button size="s" onClick={() => setCreateOpen(true)}>
                  New committee
                </Button>
              ) : null
            }
          />
        </Card>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New committee"
        description="Committee types are fixed by the backend."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button loading={create.isPending} onClick={() => create.mutate()}>
              Create committee
            </Button>
          </>
        }
      >
        <Field label="Type" htmlFor="committee-type">
          <Select
            id="committee-type"
            value={committeeForm.type}
            onChange={(changeEvent) =>
              setCommitteeForm((current) => ({ ...current, type: changeEvent.target.value }))
            }
          >
            {COMMITTEE_TYPES.map((type) => (
              <option key={type} value={type}>
                {formatTitle(type)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Name (optional)" htmlFor="committee-name">
          <Input
            id="committee-name"
            value={committeeForm.name}
            onChange={(changeEvent) =>
              setCommitteeForm((current) => ({ ...current, name: changeEvent.target.value }))
            }
            placeholder="Registration Committee"
          />
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(taskEdit)}
        onClose={() => {
          setTaskEdit(null);
          setTaskEditError(null);
        }}
        title="Edit task"
        description="Assignees must already be committee members; the server rejects outside users."
        footer={
          <>
            <Button variant="secondary" onClick={() => setTaskEdit(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!taskEdit?.title?.trim()) return setTaskEditError("Add a title.");
                saveTask.mutate();
              }}
              loading={saveTask.isPending}
            >
              Save task
            </Button>
          </>
        }
      >
        {taskEditError ? (
          <div className="banner bad" role="alert">
            {taskEditError}
          </div>
        ) : null}
        <Field label="Title" htmlFor="task-edit-title">
          <Input
            id="task-edit-title"
            value={taskEdit?.title ?? ""}
            onChange={(changeEvent) =>
              setTaskEdit((current) => ({ ...current, title: changeEvent.target.value }))
            }
          />
        </Field>
        <div className="grid g-2">
          <Field label="Status" htmlFor="task-edit-status">
            <Select
              id="task-edit-status"
              value={taskEdit?.status ?? "TODO"}
              onChange={(changeEvent) =>
                setTaskEdit((current) => ({ ...current, status: changeEvent.target.value }))
              }
            >
              {TASK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatTitle(status)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assignee" htmlFor="task-edit-assignee">
            <Select
              id="task-edit-assignee"
              value={taskEdit?.assigneeId ?? ""}
              onChange={(changeEvent) =>
                setTaskEdit((current) => ({ ...current, assigneeId: changeEvent.target.value }))
              }
            >
              <option value="">Unassigned</option>
              {(committee.data?.members ?? []).map((member) => (
                <option key={member.id ?? memberUserId(member)} value={memberUserId(member)}>
                  {member.user?.fullName ?? memberUserId(member)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Due" htmlFor="task-edit-due">
          <Input
            id="task-edit-due"
            type="datetime-local"
            value={taskEdit?.dueAt ?? ""}
            onChange={(changeEvent) =>
              setTaskEdit((current) => ({ ...current, dueAt: changeEvent.target.value }))
            }
          />
        </Field>
        <Field label="Notes" htmlFor="task-edit-notes">
          <Textarea
            id="task-edit-notes"
            rows={3}
            value={taskEdit?.notes ?? ""}
            onChange={(changeEvent) =>
              setTaskEdit((current) => ({ ...current, notes: changeEvent.target.value }))
            }
          />
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(committeeEdit)}
        onClose={() => {
          setCommitteeEdit(null);
          setCommitteeEditError(null);
        }}
        title="Edit committee"
        description="The committee type is fixed; only its name and description change."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCommitteeEdit(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!committeeEdit?.name?.trim()) return setCommitteeEditError("Add a name.");
                saveCommittee.mutate();
              }}
              loading={saveCommittee.isPending}
            >
              Save committee
            </Button>
          </>
        }
      >
        {committeeEditError ? (
          <div className="banner bad" role="alert">
            {committeeEditError}
          </div>
        ) : null}
        <Field label="Name" htmlFor="committee-edit-name">
          <Input
            id="committee-edit-name"
            value={committeeEdit?.name ?? ""}
            onChange={(changeEvent) =>
              setCommitteeEdit((current) => ({ ...current, name: changeEvent.target.value }))
            }
          />
        </Field>
        <Field label="Description" htmlFor="committee-edit-description">
          <Textarea
            id="committee-edit-description"
            rows={3}
            value={committeeEdit?.description ?? ""}
            onChange={(changeEvent) =>
              setCommitteeEdit((current) => ({
                ...current,
                description: changeEvent.target.value,
              }))
            }
          />
        </Field>
      </Dialog>
    </>
  );
}
