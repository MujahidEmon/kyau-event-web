"use client";

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#f6f7f4",
          color: "#12241a",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        <main style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>KYAU Events could not start</h1>
          <p style={{ margin: "0 0 20px", color: "#4b5a51", fontSize: 14, lineHeight: 1.6 }}>
            The application hit an unexpected error. Reload to try again; if it persists, contact the
            university IT desk.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              height: 42,
              padding: "0 20px",
              border: 0,
              borderRadius: 10,
              background: "#0f5c36",
              color: "#fff",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reload the application
          </button>
          {process.env.NODE_ENV !== "production" && error?.message ? (
            <pre
              style={{
                marginTop: 20,
                textAlign: "left",
                fontSize: 12,
                color: "#7a2d2d",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {error.message}
            </pre>
          ) : null}
        </main>
      </body>
    </html>
  );
}
