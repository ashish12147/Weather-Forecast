import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="rounded-full bg-surface-3 p-4">
        <Compass className="size-8 text-muted-fg" aria-hidden />
      </div>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-sm text-secondary-fg">
        The page you&apos;re looking for doesn&apos;t exist or was moved. Head
        back to your dashboard to keep auditing.
      </p>
      <div className="mt-2 flex gap-3">
        <Link href="/dashboard" className={buttonVariants({})}>
          Go to dashboard
        </Link>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>
          Back home
        </Link>
      </div>
    </div>
  );
}
