"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Send, BellRing, ClipboardCheck } from "lucide-react";
import { resendAction, sendDraftAction } from "@/app/actions";
import { buttonClass } from "@/components/ui";
import type { RequestStatus } from "@/lib/types";

/** The one-tap next step shown on dashboard rows. */
export function QuickAction({ id, status, contactId, overdue }: { id: string; status: RequestStatus; contactId: string; overdue: boolean }) {
  const [pending, start] = useTransition();
  const spin = <Loader2 className="size-4 animate-spin" aria-hidden />;

  if (status === "records_sent") {
    return (
      <Link href={`/requests/${id}/review`} className={buttonClass("warning", "sm")}>
        <ClipboardCheck className="size-4" aria-hidden /> Review &amp; file
      </Link>
    );
  }
  if (status === "draft") {
    return (
      <button type="button" disabled={pending} onClick={() => start(() => sendDraftAction(id))} className={buttonClass("primary", "sm")}>
        {pending ? spin : <Send className="size-4" aria-hidden />} Send
      </button>
    );
  }
  if (status === "send_failed") {
    return (
      <button type="button" disabled={pending} onClick={() => start(() => resendAction(id, contactId, false))} className={buttonClass("danger", "sm")}>
        {pending ? spin : <RefreshCw className="size-4" aria-hidden />} Resend
      </button>
    );
  }
  if ((status === "sent" || status === "opened") && overdue) {
    return (
      <button type="button" disabled={pending} onClick={() => start(() => resendAction(id, contactId, true))} className={buttonClass("secondary", "sm")}>
        {pending ? spin : <BellRing className="size-4 text-orange-500" aria-hidden />} Send reminder
      </button>
    );
  }
  return null;
}
