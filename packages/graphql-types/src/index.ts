export type GraphqlId = string;

export interface GraphqlNode {
  id: GraphqlId;
}

export interface GraphqlGroup {
  id: string;
  name: string;
}

export interface GraphqlMember extends GraphqlNode {
  currentGrade?: number | null;
  currentGradeLabel?: string | null;
  currentGradeLabelAr?: string | null;
  currentGroup?: GraphqlGroup | null;
  firstName: string;
  lastName: string;
  phone?: string | null;
}

export interface GraphqlDevice extends GraphqlNode {
  member?: GraphqlMember | null;
  memberId: string | null;
}

export interface GraphqlSession extends GraphqlNode {
  status: string;
  title: string;
}

export interface RecordAttendanceOpenPayload {
  allowAttendance?: boolean | null;
  device?: GraphqlDevice | null;
  locationSignal?: string | null;
  member?: GraphqlMember | null;
  session?: GraphqlSession | null;
  sessionStatus: string;
}

export interface ConfirmCheckinPayload extends GraphqlNode {
  confirmedAt: string | null;
  member?: Pick<GraphqlMember, "firstName" | "id" | "lastName"> | null;
  status: string;
}
