"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { downloadReportPdf } from "@/lib/api/reports";
import { usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";

// Same rule as the server (`PDF_REPORTS` in reports.pdf.service.js).
export const REPORT_PDFS = {
  attendance: { label: "Attendance PDF", any: ["report:export"] },
  participants: { label: "Participants PDF", any: ["report:export", "registration:export"] },
  payments: { label: "Payments PDF", any: ["payment:read_assigned"] },
  summary: { label: "Summary PDF", any: ["report:export"] },
};

/** Downloads one report as a PDF. Renders nothing without access. */
export function ReportPdfButton({ kind, eventId, departmentId }) {
  const { canAnyForEvent } = usePermissions();
  const toast = useToast();
  const download = useMutation({
    mutationFn: () => downloadReportPdf(eventId, kind),
    onSuccess: (blob) => saveBlob(blob, `${kind}-${eventId.slice(0, 8)}.pdf`),
    onError: (error) => toast.error("Could not download the PDF", describeError(error)),
  });
  if (!canAnyForEvent(REPORT_PDFS[kind].any, eventId, departmentId)) return null;
  return (
    <Button variant="secondary" loading={download.isPending} onClick={() => download.mutate()}>
      <Icon name="download" size={15} />
      {REPORT_PDFS[kind].label}
    </Button>
  );
}
