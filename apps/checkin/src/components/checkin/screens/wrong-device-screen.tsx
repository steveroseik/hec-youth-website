import { ActionButton } from "@hec/ui";

import type { GraphqlMember } from "@hec/graphql-types";

interface WrongDeviceScreenProps {
  linkedMember: GraphqlMember | null;
  onBack: () => void;
  subtitle: string;
  title: string;
}

export function WrongDeviceScreen({
  linkedMember,
  onBack,
  subtitle,
  title,
}: WrongDeviceScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          {subtitle}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight">{title}</h1>
      </div>
      <div className="rounded-[1.5rem] border border-[var(--border)] bg-white/80 p-5 text-black/75">
        {linkedMember ? (
          <>
            This device is already linked to{" "}
            <span className="font-bold">
              {linkedMember.firstName} {linkedMember.lastName}
            </span>
            .
          </>
        ) : (
          "This device appears to be linked to another member."
        )}
      </div>
      <ActionButton fullWidth onClick={onBack} tone="secondary">
        Back
      </ActionButton>
    </div>
  );
}
