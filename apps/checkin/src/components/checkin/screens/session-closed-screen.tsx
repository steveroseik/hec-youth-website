interface SessionClosedScreenProps {
  message: string | null;
  subtitle: string;
  title: string;
}

export function SessionClosedScreen({
  message,
  subtitle,
  title,
}: SessionClosedScreenProps) {
  return (
    <section className="rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-8 shadow-[var(--shadow-card)]">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
        {subtitle}
      </p>
      <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      <p className="mt-4 max-w-xl text-lg leading-8 text-black/70">
        {message ?? "The session cannot be initialized yet."}
      </p>
    </section>
  );
}
