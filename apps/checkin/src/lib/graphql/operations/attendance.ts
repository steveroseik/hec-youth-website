import type {
  ConfirmCheckinPayload,
  GraphqlMember,
  RecordAttendanceOpenPayload,
} from "@hec/graphql-types";

import { graphqlRequest } from "../client";

export interface GpsInput {
  accuracy: number;
  lat: number;
  lng: number;
}

interface RecordOpenInput {
  deviceToken: string;
  gps?: GpsInput | null;
  phone?: string;
  sessionToken: string;
  userAgent?: string;
}

interface ConfirmCheckinInput {
  deviceToken: string;
  sessionToken: string;
}

interface RecordOpenResponse {
  recordAttendanceOpen: RecordAttendanceOpenPayload;
}

interface ConfirmCheckinResponse {
  confirmCheckin: ConfirmCheckinPayload;
}

interface RelinkDeviceResponse {
  relinkDevice: {
    id: string;
    member: GraphqlMember | null;
    memberId: string | null;
  };
}

interface RelinkDeviceInput {
  deviceToken: string;
  phone: string;
}

const RECORD_OPEN = `
  mutation RecordAttendanceOpen($input: RecordOpenInput!) {
    recordAttendanceOpen(input: $input) {
      sessionStatus
      locationSignal
      allowAttendance
      session { id title status }
      member {
        id
        firstName
        lastName
        phone
        currentGrade
        currentGradeLabel
        currentGradeLabelAr
        currentGroup { id name }
      }
      device {
        id
        memberId
        member { id firstName lastName phone }
      }
    }
  }
`;

const CONFIRM_CHECKIN = `
  mutation ConfirmCheckin($input: ConfirmCheckinInput!) {
    confirmCheckin(input: $input) {
      id
      status
      confirmedAt
      member { id firstName lastName }
    }
  }
`;

const RELINK_DEVICE = `
  mutation RelinkDevice($input: RelinkDeviceInput!) {
    relinkDevice(input: $input) {
      id
      memberId
      member { id firstName lastName phone }
    }
  }
`;

export async function recordAttendanceOpen(input: RecordOpenInput) {
  return graphqlRequest<RecordOpenResponse, { input: RecordOpenInput }>({
    query: RECORD_OPEN,
    variables: { input },
  });
}

export async function confirmAttendance(input: ConfirmCheckinInput) {
  return graphqlRequest<ConfirmCheckinResponse, { input: ConfirmCheckinInput }>({
    query: CONFIRM_CHECKIN,
    variables: { input },
  });
}

export async function relinkDevice(input: RelinkDeviceInput) {
  return graphqlRequest<RelinkDeviceResponse, { input: RelinkDeviceInput }>({
    query: RELINK_DEVICE,
    variables: { input },
  });
}
