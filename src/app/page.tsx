import Link from "next/link";
import { primaryButtonClass, secondaryButtonClass } from "@/components/screen";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-mint text-2xl font-semibold text-ink shadow-lg shadow-ink/40">
        K
      </div>
      <h1 className="text-3xl font-semibold tracking-tight text-mint">Kaamboard</h1>
      <p className="mt-3 text-lg leading-8 text-teal">
        A self-hosted team issue tracker. The first account becomes the workspace owner.
      </p>
      <div className="mt-8 flex flex-col gap-3 rounded-3xl border border-teal/30 bg-mint p-6 text-ink shadow-[0_24px_60px_-28px_rgba(19,27,43,0.85)]">
        <Link className={primaryButtonClass} href="/login">
          Sign in
        </Link>
        <Link className={secondaryButtonClass} href="/register">
          Create the workspace
        </Link>
      </div>
    </main>
  );
}
