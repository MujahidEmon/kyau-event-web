"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/icons";

export function VerifyLookup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const trimmed = code.trim();

  return (
    <form
      className="landing-verify"
      onSubmit={(event) => {
        event.preventDefault();
        if (!trimmed) return;
        router.push(`/certifications/verify/${encodeURIComponent(trimmed)}`);
      }}
    >
      <label className="sr-only" htmlFor="verify-code">
        Certificate code
      </label>
      <input
        id="verify-code"
        className="input"
        placeholder="Paste a certificate code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <button className="btn primary" type="submit" disabled={!trimmed}>
        <Icon name="search" size={15} />
        Verify
      </button>
    </form>
  );
}
