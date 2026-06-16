import { ActionButton } from "@hec/ui";

import type { GraphqlMember } from "@hec/graphql-types";

interface ConfirmScreenProps {
  confirmLabel: string;
  member: GraphqlMember;
  notMeLabel: string;
  onConfirm: () => void;
  onNotMe: () => void;
  subtitle: string;
  title: string;
}

export function ConfirmScreen({
  confirmLabel,
  member,
  notMeLabel,
  onConfirm,
  onNotMe,
  subtitle,
  title,
}: ConfirmScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>

      <div className="rounded-[1.5rem] border border-[var(--border)] bg-white/80 p-5">
        <p className="text-2xl font-black">
          {member.firstName} {member.lastName}
        </p>
        {member.currentGroup?.name ? (
          <p className="mt-2 text-black/70">{member.currentGroup.name}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <ActionButton fullWidth onClick={onConfirm}>
          {confirmLabel}
        </ActionButton>
        <ActionButton fullWidth onClick={onNotMe} tone="secondary">
          {notMeLabel}
        </ActionButton>
      </div>
    </div>
  );
}
