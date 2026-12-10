import Image from "next/image";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-xl rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <Image
            src="/kyau-events-logo.svg"
            alt="KYAU Events logo"
            width={40}
            height={40}
            priority
          />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              KYAU Event Management
            </h1>
            <p className="text-sm text-foreground/60">
              Admin &amp; organizer dashboard
            </p>
          </div>
        </div>

        <p className="mt-6 text-sm leading-6 text-foreground/70">
          The frontend scaffold is running. Screens for events, registrations,
          payments, attendance, reports, feedback, and certificates will be
          built against the existing API.
        </p>

        <dl className="mt-6 space-y-2 border-t border-line pt-6 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/60">API base URL</dt>
            <dd className="font-mono text-xs">
              {apiBaseUrl ?? "not configured"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-foreground/60">API docs</dt>
            <dd className="font-mono text-xs">
              {apiBaseUrl
                ? `${apiBaseUrl.replace(/\/api\/v1\/?$/, "")}/api/v1/docs`
                : "not configured"}
            </dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
