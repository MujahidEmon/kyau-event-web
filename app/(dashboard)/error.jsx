"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { ErrorState } from "@/components/ui/state";

export default function DashboardError({ error, reset }) {
  const router = useRouter();

  return (
    <div style={{ padding: "48px 24px" }}>
      <ErrorState
        error={error}
        title="This screen could not load"
        className="card"
        onRetry={() => {
          reset();
          router.refresh();
        }}
      />
      <div className="row g10" style={{ justifyContent: "center", marginTop: 12 }}>
        <Button variant="secondary" size="s" onClick={() => router.push("/dashboard")}>
          <Icon name="arrowr" size={13} />
          Back to the dashboard
        </Button>
      </div>
    </div>
  );
}
