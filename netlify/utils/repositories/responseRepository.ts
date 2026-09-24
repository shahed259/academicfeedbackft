/** Typed access to the response tabs (01–06) of the master spreadsheet. */
import type {
  CourseComment,
  CourseResponse,
  FormQuestion,
  OverallFeedback,
  Student,
  Submission,
  SubmissionStatus,
  TeacherResponse,
} from '../../../src/types'
import { list, rowToAnswers, str } from '../cells'
import { RESPONSE_META, TABS, TAB_HEADERS } from '../schema'
import type { Row, StoredRow, TableStore } from '../tableStore'

export interface ResponseData {
  students: Array<Student & { __row: number }>
  submissions: Array<Submission & { __row: number }>
  courseResponses: CourseResponse[]
  teacherResponses: TeacherResponse[]
  comments: CourseComment[]
  overall: OverallFeedback[]
}

const SUBMISSION_META = new Set(TAB_HEADERS[TABS.submissions])
const COURSE_META = new Set(RESPONSE_META[TABS.courseResponses])
const TEACHER_META = new Set(RESPONSE_META[TABS.teacherResponses])
const OVERALL_META = new Set(RESPONSE_META[TABS.overall])

export function studentFromRow(r: StoredRow): Student & { __row: number } {
  const d = r.data
  return {
    __row: r.__row,
    student_uuid: str(d.student_uuid),
    name: str(d.name),
    batch_id: str(d.batch_id),
    batch_name: str(d.batch_name),
    school_name: str(d.school_name),
    mobile_number: str(d.mobile_number),
    facebook_id: str(d.facebook_id),
    website_login_number: str(d.website_login_number),
    first_submission_at: str(d.first_submission_at),
    latest_submission_at: str(d.latest_submission_at),
  }
}

export function studentToRow(s: Student): Row {
  return {
    student_uuid: s.student_uuid,
    name: s.name,
    batch_id: s.batch_id,
    batch_name: s.batch_name,
    school_name: s.school_name,
    mobile_number: s.mobile_number,
    facebook_id: s.facebook_id,
    website_login_number: s.website_login_number,
    first_submission_at: s.first_submission_at,
    latest_submission_at: s.latest_submission_at,
  }
}

function submissionFromRow(r: StoredRow, qmap: Map<string, FormQuestion>): Submission & { __row: number } {
  const d = r.data
  const status = str(d.status) as SubmissionStatus
  return {
    __row: r.__row,
    submission_id: str(d.submission_id),
    student_uuid: str(d.student_uuid),
    batch_id: str(d.batch_id),
    selected_course_ids: list(d.selected_course_ids),
    status: status === 'reset' || status === 'void' ? status : 'submitted',
    submitted_at: str(d.submitted_at),
    source_form: str(d.source_form) === 'direct' ? 'direct' : 'master',
    direct_course_id: str(d.direct_course_id),
    user_agent_optional: str(d.user_agent_optional),
    admin_notes_optional: str(d.admin_notes_optional),
    extra: rowToAnswers(d, SUBMISSION_META, qmap),
  }
}

export async function loadResponses(store: TableStore, questions: FormQuestion[]): Promise<ResponseData> {
  const tables = await store.read([
    TABS.students,
    TABS.submissions,
    TABS.courseResponses,
    TABS.teacherResponses,
    TABS.comments,
    TABS.overall,
  ])
  const byScope = (scope: FormQuestion['scope']) => new Map(questions.filter((q) => q.scope === scope).map((q) => [q.key, q]))
  const courseQ = byScope('course')
  const teacherQ = byScope('teacher')
  const overallQ = byScope('overall')
  const infoQ = byScope('student_info')

  return {
    students: tables[TABS.students].map(studentFromRow).filter((s) => s.student_uuid),
    submissions: tables[TABS.submissions].map((r) => submissionFromRow(r, infoQ)).filter((s) => s.submission_id),
    courseResponses: tables[TABS.courseResponses]
      .map(({ data: d }) => ({
        submission_id: str(d.submission_id),
        student_uuid: str(d.student_uuid),
        batch_id: str(d.batch_id),
        course_id: str(d.course_id),
        course_name: str(d.course_name),
        answers: rowToAnswers(d, COURSE_META, courseQ),
        submitted_at: str(d.submitted_at),
      }))
      .filter((r) => r.submission_id && r.course_id),
    teacherResponses: tables[TABS.teacherResponses]
      .map(({ data: d }) => ({
        submission_id: str(d.submission_id),
        student_uuid: str(d.student_uuid),
        batch_id: str(d.batch_id),
        course_id: str(d.course_id),
        course_name: str(d.course_name),
        teacher_id: str(d.teacher_id),
        teacher_name: str(d.teacher_name),
        answers: rowToAnswers(d, TEACHER_META, teacherQ),
        submitted_at: str(d.submitted_at),
      }))
      .filter((r) => r.submission_id && r.teacher_id),
    comments: tables[TABS.comments]
      .map(({ data: d }) => ({
        comment_id: str(d.comment_id),
        submission_id: str(d.submission_id),
        student_uuid: str(d.student_uuid),
        batch_id: str(d.batch_id),
        course_id: str(d.course_id),
        course_name: str(d.course_name),
        comment: str(d.comment),
        submitted_at: str(d.submitted_at),
      }))
      .filter((c) => c.submission_id && c.comment),
    overall: tables[TABS.overall]
      .map(({ data: d }) => ({
        submission_id: str(d.submission_id),
        student_uuid: str(d.student_uuid),
        batch_id: str(d.batch_id),
        answers: rowToAnswers(d, OVERALL_META, overallQ),
        submitted_at: str(d.submitted_at),
      }))
      .filter((o) => o.submission_id),
  }
}

/** Only the tabs needed for identity + duplicate checks (always read fresh). */
export async function loadIdentityData(store: TableStore, questions: FormQuestion[]) {
  const tables = await store.read([TABS.students, TABS.submissions])
  const infoQ = new Map(questions.filter((q) => q.scope === 'student_info').map((q) => [q.key, q]))
  return {
    students: tables[TABS.students].map(studentFromRow).filter((s) => s.student_uuid),
    submissions: tables[TABS.submissions].map((r) => submissionFromRow(r, infoQ)).filter((s) => s.submission_id),
  }
}
