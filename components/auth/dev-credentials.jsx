"use client";

import { parseTestAccounts } from "@/lib/test-accounts";

const IS_DEV = process.env.NODE_ENV !== "production";

// Accounts for a live test site. They come from the environment, never from the
// code, because the repository is public. Remove the setting and redeploy to
// take the panel off the login page.
const CONFIGURED = parseTestAccounts(process.env.NEXT_PUBLIC_TEST_ACCOUNTS);

// Kept inside a compile-time branch so the production bundle does not contain
// the seeded passwords. `npm run check:bundle` verifies this after a build.
const LOCAL_ACCOUNTS = IS_DEV
  ? [
      { role: "Super Admin", login: "admin@kyau.edu.bd", password: "ChangeMe12345" },
      { role: "Admin", login: "universityadmin@kyau.edu.bd", password: "DevPass12345" },
      { role: "HOD", login: "hod@kyau.edu.bd", password: "DevPass12345" },
      { role: "Faculty", login: "faculty@kyau.edu.bd", password: "DevPass12345" },
      { role: "Student", login: "DEV-2021001", password: "DevPass12345" },
    ]
  : [];

const ACCOUNTS = CONFIGURED.length ? CONFIGURED : LOCAL_ACCOUNTS;

export function DevCredentials({ onUse }) {
  if (!ACCOUNTS.length) return null;

  return (
    <div className="dev-creds">
      <div className="row between" style={{ marginBottom: 6 }}>
        <span className="t-cap strong">Test accounts</span>
        <span className="t-cap" style={{ color: "var(--accent-strong)", fontWeight: 600 }}>
          testing only
        </span>
      </div>

      <div className="roles">
        {ACCOUNTS.map((account) => (
          <button
            key={`${account.role}-${account.login}`}
            type="button"
            className="role-btn"
            onClick={() => onUse(account)}
          >
            <span className="id">
              <b>{account.role}</b>
              <span className="mono">{account.login}</span>
              <span className="mono">{account.password}</span>
            </span>
            <span className="use">Use</span>
          </button>
        ))}
      </div>
    </div>
  );
}
