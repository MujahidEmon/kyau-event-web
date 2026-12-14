"use client";

const IS_DEV = process.env.NODE_ENV !== "production";

// Kept inside a compile-time branch so the production bundle does not contain
// the seeded passwords. `npm run check:bundle` verifies this after a build.
const ACCOUNTS = IS_DEV
  ? [
      { role: "Super Admin", email: "admin@kyau.edu.bd", password: "ChangeMe12345" },
      { role: "HOD", email: "hod@kyau.edu.bd", password: "DevPass12345" },
      { role: "Faculty", email: "faculty@kyau.edu.bd", password: "DevPass12345" },
      { role: "Faculty Staff", email: "facultystaff@kyau.edu.bd", password: "DevPass12345" },
      {
        role: "Student",
        email: "student@kyau.edu.bd",
        studentId: "DEV-2021001",
        password: "DevPass12345",
      },
    ]
  : [];

export function DevCredentials({ onUse }) {
  if (!IS_DEV) return null;

  return (
    <div className="dev-creds">
      <div className="row between" style={{ marginBottom: 6 }}>
        <span className="t-cap strong">Development accounts</span>
        <span className="t-cap" style={{ color: "var(--accent-strong)", fontWeight: 600 }}>
          dev only
        </span>
      </div>

      <div className="roles">
        {ACCOUNTS.map((account) => (
          <button
            key={account.email}
            type="button"
            className="role-btn"
            onClick={() => onUse(account)}
          >
            <span className="id">
              <b>{account.role}</b>
              <span className="mono">{account.email}</span>
            </span>
            <span className="use">Use</span>
          </button>
        ))}
      </div>

      <div className="t-cap muted2" style={{ marginTop: 8 }}>
        Student ID login: <span className="mono">DEV-2021001</span> ·{" "}
        <span className="mono">DevPass12345</span>
      </div>
    </div>
  );
}