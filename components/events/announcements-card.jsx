"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listAnnouncements, postAnnouncement } from "@/lib/api/notifications";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatRelativeTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export function AnnouncementsCard({ eventId, departmentId }) {
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [formError, setFormError] = useState(null);

  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.announcements(eventId),
    queryFn: () => listAnnouncements(eventId),
    enabled: Boolean(eventId),
  });

  const announcements = Array.isArray(data) ? data : data?.items ?? [];

  const post = useMutation({
    mutationFn: () => postAnnouncement(eventId, { title: title.trim(), body: body.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.announcements(eventId) });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setTitle("");
      setBody("");
      setComposerOpen(false);
      setFormError(null);
      toast.ok("Announcement sent", "Confirmed registrants received an in-app notification.");
    },
    onError: (mutationError) => setFormError(describeError(mutationError)),
  });

  return (
    <Card>
      <CardHeader
        title="Announcements"
        description="In-app notices to confirmed registrants. No email is sent."
        action={
          canForEvent("event:update", eventId, departmentId) ? (
            <Button
              variant="secondary"
              size="s"
              onClick={() => {
                setComposerOpen((current) => !current);
                setFormError(null);
              }}
            >
              <Icon name={composerOpen ? "x" : "send"} size={14} />
              {composerOpen ? "Close" : "New announcement"}
            </Button>
          ) : null
        }
      />

      {composerOpen ? (
        <div className="col g12" style={{ marginBottom: 16 }}>
          {formError ? (
            <div className="banner bad" role="alert">
              {formError}
            </div>
          ) : null}
          <Field label="Title" htmlFor="announcement-title">
            <Input
              id="announcement-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Bus leaves at 7:00"
            />
          </Field>
          <Field label="Message" htmlFor="announcement-body">
            <Textarea
              id="announcement-body"
              rows={3}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          </Field>
          <div className="row g8">
            <Button
              onClick={() => {
                if (title.trim().length < 3) return setFormError("Add a title (3+ characters).");
                if (body.trim().length < 3) return setFormError("Add a message.");
                post.mutate();
              }}
              loading={post.isPending}
            >
              Send announcement
            </Button>
          </div>
        </div>
      ) : null}

      {isPending ? (
        <div className="skel" style={{ height: 44 }} aria-hidden="true" />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : announcements.length === 0 ? (
        <EmptyState
          icon="bell"
          title="No announcements yet"
          description="Confirmed registrants are notified in the app when you post one."
        />
      ) : (
        <div className="col g1">
          {announcements.map((item) => (
            <div className="landing-event" key={item.id}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t-sm strong">{item.title}</div>
                <div className="sub" style={{ whiteSpace: "pre-wrap" }}>
                  {item.body}
                </div>
              </div>
              <div className="t-cap muted" style={{ whiteSpace: "nowrap" }}>
                {formatRelativeTime(item.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
