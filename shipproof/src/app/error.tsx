"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="rounded-full bg-critical-soft p-4">
        <TriangleAlert className="size-8 text-[#f07373]" aria-hidden />
      </div>
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-secondary-fg">
        An unexpected error occurred while rendering this page. Your audit data
        is safe in local storage.
      </p>
      {error.digest && (
        <p className="text-xs text-muted-fg">Error reference: {error.digest}</p>
      )}
      <Button className="mt-2" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
