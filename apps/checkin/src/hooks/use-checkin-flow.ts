"use client";

import { useEffect, useState } from "react";

import type { GraphqlMember } from "@hec/graphql-types";
import { getDeviceId } from "@hec/device-id";

import {
  confirmAttendance,
  recordAttendanceOpen,
} from "@/src/lib/graphql/operations/attendance";

export type CheckinScreen =
  | "LOADING"
  | "SESSION_CLOSED"
  | "IDLE"
  | "CONFIRM"
  | "NEW_VISITOR"
  | "WRONG_DEVICE"
  | "REMOTE_BLOCKED"
  | "SUCCESS";

export interface CheckinFlowState {
  deviceId: string | null;
  error: string | null;
  linkedMember: GraphqlMember | null;
  phone: string;
  resolvedMember: GraphqlMember | null;
  screen: CheckinScreen;
  successMessage: string | null;
}

async function captureGps(): Promise<{
  accuracy: number;
  lat: number;
  lng: number;
} | null> {
  if (!navigator.geolocation) {
    return null;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          accuracy: position.coords.accuracy,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      () => resolve(null),
      { maximumAge: 30000, timeout: 5000 },
    );
  });
}

export function useCheckinFlow(sessionToken: string, locale: "ar" | "en") {
  const [state, setState] = useState<CheckinFlowState>({
    deviceId: null,
    error: null,
    linkedMember: null,
    phone: "",
    resolvedMember: null,
    screen: "LOADING",
    successMessage: null,
  });

  useEffect(() => {
    let active = true;

    async function boot() {
      try {
        const deviceId = await getDeviceId();
        const gps = await captureGps();
        const result = await recordAttendanceOpen({
          sessionToken,
          deviceToken: deviceId,
          gps,
          userAgent: navigator.userAgent,
        });

        if (!active) {
          return;
        }

        const payload = result.data?.recordAttendanceOpen;
        if (result.errors?.length || !payload) {
          setState({
            deviceId,
            error:
              locale === "ar"
                ? "تعذر الوصول إلى الخادم الآن. يمكنك متابعة إدخال الرقم عند توفر الاتصال."
                : "The API is unavailable right now. You can continue entering the phone number once connectivity is restored.",
            linkedMember: null,
            phone: "",
            resolvedMember: null,
            screen: "IDLE",
            successMessage: null,
          });
          return;
        }

        if (payload.sessionStatus !== "OPEN") {
          setState({
            deviceId,
            error: null,
            linkedMember: null,
            phone: "",
            resolvedMember: null,
            screen: "SESSION_CLOSED",
            successMessage: null,
          });
          return;
        }

        if (payload.allowAttendance === false) {
          setState({
            deviceId,
            error:
              locale === "ar"
                ? "الموقع الحالي خارج نطاق الخدمة. يمكن التسجيل بدون تأكيد حضور."
                : "This location appears to be outside the allowed area. Signup without attendance is still available.",
            linkedMember: payload.member ?? null,
            phone: payload.member?.phone ?? "",
            resolvedMember: payload.member ?? null,
            screen: "REMOTE_BLOCKED",
            successMessage: null,
          });
          return;
        }

        if (payload.member) {
          setState({
            deviceId,
            error: null,
            linkedMember: payload.member,
            phone: payload.member.phone ?? "",
            resolvedMember: payload.member,
            screen: "CONFIRM",
            successMessage: null,
          });
          return;
        }

        setState({
          deviceId,
          error: null,
          linkedMember: payload.device?.member ?? null,
          phone: "",
          resolvedMember: null,
          screen: "IDLE",
          successMessage: null,
        });
      } catch {
        if (!active) {
          return;
        }

        setState({
          deviceId: null,
          error:
            locale === "ar"
              ? "تعذر تهيئة شاشة الحضور."
              : "Unable to initialize the check-in screen.",
          linkedMember: null,
          phone: "",
          resolvedMember: null,
          screen: "SESSION_CLOSED",
          successMessage: null,
        });
      }
    }

    void boot();

    return () => {
      active = false;
    };
  }, [locale, sessionToken]);

  const appendDigit = (digit: string) => {
    setState((current) => ({
      ...current,
      error: null,
      phone: current.phone.length >= 11 ? current.phone : `${current.phone}${digit}`,
    }));
  };

  const deleteDigit = () => {
    setState((current) => ({
      ...current,
      error: null,
      phone: current.phone.slice(0, -1),
    }));
  };

  const submitPhone = async () => {
    if (!state.deviceId) {
      setState((current) => ({
        ...current,
        error:
          locale === "ar"
            ? "لم يتم التعرف على الجهاز بعد."
            : "The device has not been initialized yet.",
      }));
      return;
    }

    if (state.phone.length < 11) {
      setState((current) => ({
        ...current,
        error:
          locale === "ar"
            ? "أدخل رقم الهاتف كاملًا للمتابعة."
            : "Enter the full phone number to continue.",
      }));
      return;
    }

    try {
      const result = await recordAttendanceOpen({
        sessionToken,
        deviceToken: state.deviceId,
        phone: state.phone,
      });

      const payload = result.data?.recordAttendanceOpen;
      if (result.errors?.length || !payload) {
        setState((current) => ({
          ...current,
          error:
            locale === "ar"
              ? "تعذر البحث عن الرقم الآن."
              : "Unable to look up the phone number right now.",
        }));
        return;
      }

      const linkedMember = payload.device?.member ?? null;
      const member = payload.member ?? null;

      if (member) {
        if (!linkedMember || linkedMember.id === member.id) {
          setState((current) => ({
            ...current,
            error: null,
            linkedMember,
            resolvedMember: member,
            screen: "CONFIRM",
          }));
          return;
        }

        setState((current) => ({
          ...current,
          error: null,
          linkedMember,
          resolvedMember: member,
          screen: "WRONG_DEVICE",
        }));
        return;
      }

      setState((current) => ({
        ...current,
        error: null,
        resolvedMember: null,
        screen: "NEW_VISITOR",
      }));
    } catch {
      setState((current) => ({
        ...current,
        error:
          locale === "ar"
            ? "الخادم غير متاح حاليًا."
            : "The server is currently unavailable.",
      }));
    }
  };

  const confirm = async () => {
    if (!state.deviceId) {
      return;
    }

    try {
      const result = await confirmAttendance({
        sessionToken,
        deviceToken: state.deviceId,
      });

      if (result.errors?.length || !result.data?.confirmCheckin) {
        setState((current) => ({
          ...current,
          error:
            locale === "ar"
              ? "تعذر تأكيد الحضور الآن."
              : "Unable to confirm attendance right now.",
        }));
        return;
      }

      const firstName = state.resolvedMember?.firstName;
      setState((current) => ({
        ...current,
        error: null,
        screen: "SUCCESS",
        successMessage:
          locale === "ar"
            ? `تم تأكيد الحضور${firstName ? `، ${firstName}` : ""}.`
            : `Attendance confirmed${firstName ? `, ${firstName}` : ""}.`,
      }));
    } catch {
      setState((current) => ({
        ...current,
        error:
          locale === "ar"
            ? "تعذر تأكيد الحضور الآن."
            : "Unable to confirm attendance right now.",
      }));
    }
  };

  const returnToIdle = () => {
    setState((current) => ({
      ...current,
      error: null,
      resolvedMember: null,
      screen: "IDLE",
      successMessage: null,
    }));
  };

  return {
    state,
    actions: {
      appendDigit,
      confirm,
      deleteDigit,
      returnToIdle,
      submitPhone,
    },
  };
}
