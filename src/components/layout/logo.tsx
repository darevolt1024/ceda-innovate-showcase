import Image from "next/image";
import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3 no-underline" aria-label="CEDA Innovate home">
      <span className="rounded-[4px] p-0.5" style={{ background: "var(--logo-pad)" }}>
        <Image src="/brand/ceda-logo.png" alt="CEDA" width={160} height={98} priority className="h-9 w-auto" />
      </span>
      <span className="font-display text-[1.05rem] font-semibold leading-none">Innovate</span>
    </Link>
  );
}
