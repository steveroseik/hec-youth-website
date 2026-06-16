export function AdminPlaceholder({ title }: { title: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-3xl rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] p-8 shadow-[0_24px_80px_rgba(19,46,61,0.12)]">
        <h1 className="text-4xl font-black tracking-tight">{title}</h1>
        <p className="mt-4 text-lg leading-8 text-black/70">
          This route is scaffolded and ready for the corresponding admin feature work.
        </p>
      </section>
    </main>
  );
}
