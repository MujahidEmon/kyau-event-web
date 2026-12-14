"use client";

import { Crest } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/skeleton";

export function Splash({ label = "Loading…" }) {
  return (
    <div className="splash" role="status" aria-live="polite">
      <div className="inner">
        <span className="crest" style={{ width: 52, height: 52, borderRadius: 16 }}>
          <Crest size={30} />
        </span>
        <Spinner />
        <span className="t-cap">{label}</span>
      </div>
    </div>
  );
}
