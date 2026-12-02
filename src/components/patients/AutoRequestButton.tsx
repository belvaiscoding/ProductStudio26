"use client";

import { useFormStatus } from "react-dom";
import { Loader2, RefreshCw } from "lucide-react";
import { autoRequestCorrectAction } from "@/app/actions";
import { buttonClass } from "@/components/ui";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass("primary", "sm")}>
      {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
      Auto-request correct report
    </button>
  );
}

/** Sends a follow-up for what was actually needed, in one tap. */
export function AutoRequestButton({ requestId }: { requestId: string }) {
  return (
    <form action={autoRequestCorrectAction.bind(null, requestId)}>
      <Submit />
    </form>
  );
}
