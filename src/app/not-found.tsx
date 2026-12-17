import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-12">
      <div className="card mx-auto max-w-xl p-6">
        <h1 className="text-2xl">We can&apos;t find that page</h1>
        <p className="mt-2 text-muted">The link may be old, or the page may have moved.</p>
        <Link href="/" className="btn btn-primary mt-5">Go to the home page</Link>
      </div>
    </div>
  );
}
