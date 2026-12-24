"use client";

// TEMPORARY, for testing and the presentation: live accounts, visible to anyone
// who opens the login page. Before the final release, delete this file and its
// use in login-form.jsx, then change the password of every seeded account
// (it stays in the git history).
const PASSWORD = "2026@kyau-staff";
const ACCOUNTS = [
  { role: "Super Admin", login: "admin@kyau.edu.bd", password: "2026@kyau-admin" },
  { role: "Admin", login: "universityadmin@kyau.edu.bd", password: PASSWORD },
  { role: "HOD", login: "shamrat.cse@kyau.edu.bd", password: PASSWORD },
  { role: "Faculty", login: "ismail.cse@kyau.edu.bd", password: PASSWORD },
  { role: "Student", login: "0622220105101033", password: PASSWORD },
];

export function DevCredentials({ onUse }) {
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
