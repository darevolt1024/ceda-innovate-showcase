"use client";
import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page py-12">
      <div className="card mx-auto max-w-xl p-6" role="alert">
        <h1 className="text-2xl">Something went wrong on our side</h1>
        <p className="mt-2 text-muted">Nothing you typed has been lost. Try again, and if it keeps happening, come back in a few minutes.</p>
        <button type="button" className="btn btn-primary mt-5" onClick={() => retry()}>Try again</button>
      </div>
    </div>
  );
}
