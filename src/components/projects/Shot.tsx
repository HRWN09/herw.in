import Image, { type StaticImageData } from "next/image";

/** A screenshot of the real thing, with a line about what it shows. */
export function Shot({ src, alt, title, children, className = "", sizes = "(min-width: 900px) 50vw, 100vw" }: {
  src: StaticImageData;
  alt: string;
  title: string;
  children: React.ReactNode;
  className?: string;
  sizes?: string;
}) {
  return (
    <figure className={className}>
      <Image src={src} alt={alt} placeholder="blur" sizes={sizes} className="h-auto w-full rounded-[14px] border border-grid" />
      <figcaption className="mt-4 max-w-[52ch] leading-relaxed text-ink-soft">
        <span className="block font-semibold text-ink">{title}</span>
        {children}
      </figcaption>
    </figure>
  );
}
