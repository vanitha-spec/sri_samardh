"use client";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  console.error("Website page failed to load.", error);

  return (
    <main className="content-section">
      <p className="eyebrow">WE COULDN’T LOAD THE MENU</p>
      <h1>Please try again</h1>
      <p className="muted-copy">
        Check the local SQLite database setup, then try loading the page again.
      </p>
      <button className="button hero-button" type="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
