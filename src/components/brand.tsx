import Image from "next/image";
import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="AMAJO — Essence of Africa, home"
      className="inline-flex w-fit shrink-0 items-center gap-3 rounded-md focus-visible:outline-current"
    >
      <Image
        src="/brand/amajo-logo.png"
        alt=""
        width={747}
        height={731}
        sizes={
          compact
            ? "(min-width: 1921px) 69px, 52px"
            : "(min-width: 1921px) 95px, 72px"
        }
        style={{ aspectRatio: "747 / 731" }}
        priority
        className={
          compact
            ? "h-auto w-[3.25rem] rounded-md"
            : "h-auto w-[4.5rem] rounded-md"
        }
      />
      <span className="flex flex-col">
        <span className="font-display text-2xl leading-tight tracking-wide">
          AMAJO
        </span>
        <span className="mt-1 text-[0.625rem] font-semibold tracking-[0.16em] uppercase">
          Essence of Africa
        </span>
      </span>
    </Link>
  );
}
