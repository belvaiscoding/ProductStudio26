import clsx from "clsx";

/**
 * Iridescent brand atmosphere from the pitch deck.
 * Use only on: header band, HSP2 hero, moment states (locked / empty / filed / 404), /styleguide.
 * If a deck background export is supplied later, pass it as `src`.
 */
export function Aurora({
  className,
  band = false,
  reveal = false,
  src,
}: {
  className?: string;
  /** Thin header crop — softer pink-to-periwinkle, fewer blobs. */
  band?: boolean;
  /** Fade/drift into place once (~600ms), then idle. */
  reveal?: boolean;
  /** Optional image fallback for an exported deck background. */
  src?: string;
}) {
  if (src) {
    return (
      <div className={clsx("aurora", band && "aurora--band", reveal && "animate-aurora-reveal", className)} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- optional brand asset, not content photography */}
        <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
      </div>
    );
  }

  return (
    <div className={clsx("aurora", band && "aurora--band", reveal && "animate-aurora-reveal", className)} aria-hidden>
      <span className="aurora__blob aurora__blob--a" />
      <span className="aurora__blob aurora__blob--b" />
      <span className="aurora__blob aurora__blob--c" />
      <span className="aurora__blob aurora__blob--d" />
      <span className="aurora__blob aurora__blob--e" />
    </div>
  );
}
