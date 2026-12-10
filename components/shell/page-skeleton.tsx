// Placeholder for a page whose content depends on a route param (/tema/[slug], /provinsi/[kode]).
// It is the shared App Shell for client navigation: it keeps the page layout while the content streams in.

const BLOCK = "rounded-md bg-muted motion-safe:animate-pulse";

export function PageSkeleton({ eyebrow }: { eyebrow: string }) {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">{eyebrow}</p>
        <div className={`h-9 w-2/3 max-w-md ${BLOCK}`} />
        <div className={`h-5 w-full max-w-prose ${BLOCK}`} />
        <div className={`h-5 w-4/5 max-w-prose ${BLOCK}`} />
        <p role="status" className="sr-only">
          Memuat halaman…
        </p>
      </div>
      <div className="grid grid-cols-12 gap-6">
        <div className={`col-span-12 h-96 xl:col-span-6 ${BLOCK}`} />
        <div className={`col-span-12 h-96 xl:col-span-6 ${BLOCK}`} />
      </div>
    </div>
  );
}
