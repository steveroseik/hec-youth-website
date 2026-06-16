"use client";

import { SurfaceCard } from "@hec/ui";

import { useCheckinFlow } from "@/src/hooks/use-checkin-flow";

import { ConfirmScreen } from "./screens/confirm-screen";
import { IdleScreen } from "./screens/idle-screen";
import { LoadingScreen } from "./screens/loading-screen";
import { NewVisitorScreen } from "./screens/new-visitor-screen";
import { RemoteBlockedScreen } from "./screens/remote-blocked-screen";
import { SessionClosedScreen } from "./screens/session-closed-screen";
import { SuccessScreen } from "./screens/success-screen";
import { WrongDeviceScreen } from "./screens/wrong-device-screen";

export function CheckinShell({
  locale,
  sessionToken,
}: {
  locale: "ar" | "en";
  sessionToken: string;
}) {
  const { actions, state } = useCheckinFlow(sessionToken, locale);
  const copy =
    locale === "ar"
      ? {
          confirmButton: "تأكيد الحضور",
          confirmSubtitle: "تم التعرف على العضو",
          confirmTitle: "هل هذا أنت؟",
          continue: "متابعة",
          newVisitorSubtitle: "عضو جديد",
          newVisitorTitle: "لم يتم العثور على هذا الرقم",
          notMe: "لست أنا",
          idleSubtitle: "جاهز للتسجيل",
          idleTitle: "أدخل رقم الهاتف",
          loadingSubtitle: "جاري التحضير",
          loadingTitle: "تهيئة شاشة الحضور",
          closedSubtitle: "غير متاح",
          closedTitle: "الحضور غير متاح الآن",
          remoteBlockedSubtitle: "خارج النطاق",
          remoteBlockedTitle: "لا يمكن تأكيد الحضور من هذا الموقع",
          successSubtitle: "تم",
          successTitle: "اكتملت العملية",
          wrongDeviceSubtitle: "الجهاز مرتبط",
          wrongDeviceTitle: "هذا الجهاز مرتبط بعضو آخر",
        }
      : {
          confirmButton: "Confirm attendance",
          confirmSubtitle: "Member identified",
          confirmTitle: "Is this you?",
          continue: "Continue",
          newVisitorSubtitle: "New visitor",
          newVisitorTitle: "No matching member was found",
          notMe: "Not me",
          idleSubtitle: "Ready for check-in",
          idleTitle: "Enter your phone number",
          loadingSubtitle: "Loading",
          loadingTitle: "Preparing check-in",
          closedSubtitle: "Unavailable",
          closedTitle: "Check-in is unavailable right now",
          remoteBlockedSubtitle: "Outside the allowed area",
          remoteBlockedTitle: "Attendance cannot be confirmed from this location",
          successSubtitle: "Done",
          successTitle: "Action completed",
          wrongDeviceSubtitle: "Device linked",
          wrongDeviceTitle: "This device belongs to another member",
        };

  return (
    <SurfaceCard>
      {state.screen === "LOADING" && (
        <LoadingScreen
          subtitle={copy.loadingSubtitle}
          title={copy.loadingTitle}
        />
      )}
      {state.screen === "IDLE" && (
        <IdleScreen
          ctaLabel={copy.continue}
          deviceId={state.deviceId}
          error={state.error}
          onDelete={actions.deleteDigit}
          onDigit={actions.appendDigit}
          onSubmit={actions.submitPhone}
          phone={state.phone}
          subtitle={copy.idleSubtitle}
          title={copy.idleTitle}
        />
      )}
      {state.screen === "CONFIRM" && state.resolvedMember && (
        <ConfirmScreen
          confirmLabel={copy.confirmButton}
          member={state.resolvedMember}
          notMeLabel={copy.notMe}
          onConfirm={actions.confirm}
          onNotMe={actions.returnToIdle}
          subtitle={copy.confirmSubtitle}
          title={copy.confirmTitle}
        />
      )}
      {state.screen === "NEW_VISITOR" && (
        <NewVisitorScreen
          onBack={actions.returnToIdle}
          phone={state.phone}
          subtitle={copy.newVisitorSubtitle}
          title={copy.newVisitorTitle}
        />
      )}
      {state.screen === "WRONG_DEVICE" && (
        <WrongDeviceScreen
          linkedMember={state.linkedMember}
          onBack={actions.returnToIdle}
          subtitle={copy.wrongDeviceSubtitle}
          title={copy.wrongDeviceTitle}
        />
      )}
      {state.screen === "REMOTE_BLOCKED" && (
        <RemoteBlockedScreen
          message={state.error}
          onBack={actions.returnToIdle}
          subtitle={copy.remoteBlockedSubtitle}
          title={copy.remoteBlockedTitle}
        />
      )}
      {state.screen === "SUCCESS" && (
        <SuccessScreen
          message={state.successMessage}
          onReset={actions.returnToIdle}
          subtitle={copy.successSubtitle}
          title={copy.successTitle}
        />
      )}
      {state.screen === "SESSION_CLOSED" && (
        <SessionClosedScreen
          message={state.error}
          subtitle={copy.closedSubtitle}
          title={copy.closedTitle}
        />
      )}
    </SurfaceCard>
  );
}
