/**
 * Initial seed data. Used ONLY to initialize empty metadata tabs of the master
 * Google Spreadsheet (or the local dev store). After seeding, everything is
 * edited from the Admin Dashboard — nothing here is read at runtime.
 */
import type {
  AppSettings,
  Batch,
  Course,
  CourseTeacherAssignment,
  FormQuestion,
  QuestionCondition,
  QuestionScope,
  QuestionType,
  Teacher,
  TextValidation,
} from '../../types'
import { CORE_KEYS, DEFAULT_TIMEZONE } from '../../lib/core/constants'

export const DEFAULT_SETTINGS: AppSettings = {
  general: {
    siteTitle: "Fahad's Tutorial",
    formTitle: 'SSC Academic Course Feedback',
    logoUrl: '/logo/logo-256.webp',
    introText:
      'SSC 2027 ও SSC 2028 Academic Course নিয়ে তোমার অভিজ্ঞতা আমাদের সাথে শেয়ার করো। তোমার Feedback আমাদের ভবিষ্যৎ Academic Course আরও উন্নত করতে সাহায্য করবে।',
    thankYouText:
      'ধন্যবাদ! তোমার Feedback সফলভাবে জমা হয়েছে।\nতোমাদের মতামতের ভিত্তিতেই আমরা ভবিষ্যৎ Academic Course আরও ভালোভাবে সাজাবো।',
    estimatedTime: '৫–৮ মিনিট',
    privacyNote:
      'তোমার দেওয়া তথ্য শুধু Fahad\'s Tutorial-এর Academic টিম দেখবে। কোনো মতামত বা rating প্রকাশ্যে দেখানো হবে না — নির্ভয়ে সৎ মতামত দাও।',
  },
  form: {
    feedbackOpen: true,
    closedMessage: 'এই মুহূর্তে Feedback নেওয়া বন্ধ আছে। পরে আবার চেষ্টা করো।',
    duplicateMode: 'block',
    duplicateScope: 'course',
    duplicateCompareMobile: false,
    allowAdminReset: true,
    autosaveEnabled: true,
    showReviewPage: true,
    directFormsEnabled: true,
    liveCourseSheetAppend: true,
    timezone: DEFAULT_TIMEZONE,
  },
  google: {
    driveFolderId: '',
  },
  reports: {
    defaultPdfTitle: 'SSC Academic Feedback Report',
    institutionName: "Fahad's Tutorial",
    includeLogo: true,
    includeComments: true,
    includeCharts: true,
  },
}

const SEED_TIME = '2026-01-01T00:00:00.000Z'

export const SEED_BATCHES: Batch[] = [
  { batch_id: 'ssc-2027', batch_name: 'SSC 2027', active: true, order: 1, created_at: SEED_TIME, updated_at: SEED_TIME },
  { batch_id: 'ssc-2028', batch_name: 'SSC 2028', active: true, order: 2, created_at: SEED_TIME, updated_at: SEED_TIME },
]

const teacher = (teacher_id: string, name: string, order: number): Teacher => ({
  teacher_id,
  name,
  photo_url: '',
  active: true,
  order,
  created_at: SEED_TIME,
  updated_at: SEED_TIME,
})

export const SEED_TEACHERS: Teacher[] = [
  teacher('fahad', 'Fahad Sir', 1),
  teacher('shawon', 'Shawon Sir', 2),
  teacher('rubaiet', 'Rubaiet Sir', 3),
  teacher('sany', 'Sany Sir', 4),
  teacher('aminul', 'Aminul Sir', 5),
  teacher('ziad', 'Ziad Sir', 6),
  teacher('shakib', 'Shakib Sir', 7),
  teacher('shaiful', 'Shaiful Sir', 8),
  teacher('rasel', 'Rasel Sir', 9),
]

/** course_id → teacher_ids (same mapping for every seeded batch). */
const COURSE_TEACHERS: Array<[string, string, string, string[]]> = [
  ['physics', 'Physics', 'Physics', ['fahad']],
  ['chemistry', 'Chemistry', 'Chemistry', ['fahad', 'shawon']],
  ['biology', 'Biology', 'Biology', ['fahad', 'shawon']],
  ['math', 'Math', 'Math', ['rubaiet', 'sany', 'aminul', 'ziad']],
  ['higher-math', 'Higher Math', 'H. Math', ['rubaiet', 'sany', 'aminul', 'ziad']],
  ['bangla', 'Bangla', 'Bangla', ['shakib']],
  ['english', 'English', 'English', ['shaiful', 'rasel']],
  ['ict', 'ICT', 'ICT', ['sany']],
  ['bgs', 'Bangladesh & Global Studies', 'BGS', ['shakib', 'rasel']],
]

export const SEED_COURSES: Course[] = COURSE_TEACHERS.map(([course_id, course_name, short_name], i) => ({
  course_id,
  course_name,
  short_name,
  active: true,
  batches: SEED_BATCHES.map((b) => b.batch_id),
  custom_form_slug: course_id,
  form_enabled: true,
  allow_other_courses: false,
  order: i + 1,
  sheet_id: '',
  sheet_url: '',
  sheet_synced_at: '',
  created_at: SEED_TIME,
  updated_at: SEED_TIME,
}))

export function mappingId(course_id: string, teacher_id: string, batch_id: string): string {
  return `${course_id}__${teacher_id}__${batch_id}`
}

export const SEED_ASSIGNMENTS: CourseTeacherAssignment[] = COURSE_TEACHERS.flatMap(([course_id, course_name, , teacherIds]) =>
  SEED_BATCHES.flatMap((b) =>
    teacherIds.map((teacher_id) => ({
      mapping_id: mappingId(course_id, teacher_id, b.batch_id),
      course_id,
      course_name,
      teacher_id,
      teacher_name: SEED_TEACHERS.find((t) => t.teacher_id === teacher_id)!.name,
      batch_id: b.batch_id,
      active: true,
    })),
  ),
)

interface QuestionSeed {
  key: string
  label: string
  type: QuestionType
  required?: boolean
  options?: string[]
  condition?: QuestionCondition | null
  validation?: TextValidation
  help_text?: string
  placeholder?: string
  locked?: boolean
}

function questions(scope: QuestionScope, list: QuestionSeed[]): FormQuestion[] {
  return list.map((q, i) => ({
    question_id: `q-${scope}-${q.key}`.replace(/_/g, '-'),
    key: q.key,
    label: q.label,
    help_text: q.help_text ?? '',
    placeholder: q.placeholder ?? '',
    type: q.type,
    scope,
    required: q.required ?? true,
    options: q.options ?? [],
    condition: q.condition ?? null,
    validation: q.validation ?? 'none',
    active: true,
    order: i + 1,
    locked: q.locked ?? false,
    created_at: SEED_TIME,
    updated_at: SEED_TIME,
  }))
}

export const SEED_QUESTIONS: FormQuestion[] = [
  ...questions('student_info', [
    { key: CORE_KEYS.studentName, label: 'তোমার নাম', type: 'text', placeholder: 'পূর্ণ নাম লিখো', locked: true },
    { key: CORE_KEYS.batch, label: 'Batch', type: 'single_select', locked: true, help_text: 'তুমি কোন Batch-এর শিক্ষার্থী?' },
    { key: CORE_KEYS.school, label: 'School-এর নাম', type: 'text', placeholder: 'যেমন: Motijheel Govt. Boys\' High School', locked: true },
    {
      key: CORE_KEYS.mobile,
      label: 'মোবাইল নম্বর',
      type: 'text',
      validation: 'bd_mobile',
      placeholder: '01XXXXXXXXX',
      locked: true,
    },
    {
      key: CORE_KEYS.facebook,
      label: 'যে Facebook ID দিয়ে তুমি আমাদের Class/Group-এ যুক্ত আছো',
      type: 'text',
      validation: 'facebook',
      placeholder: 'facebook.com/your.profile অথবা Profile-এর নাম',
      help_text: 'Profile link অথবা Facebook-এ তোমার নাম/username লিখতে পারো',
      locked: true,
    },
    {
      key: CORE_KEYS.websiteLogin,
      label: "যে Number দিয়ে Fahad's Tutorial Website-এ Login করো",
      type: 'text',
      validation: 'phone_or_text',
      placeholder: '01XXXXXXXXX',
      locked: true,
    },
  ]),
  ...questions('course', [
    { key: 'clarity', label: 'Class-এ বিষয়গুলো কতটা সহজ ও পরিষ্কারভাবে বুঝতে পেরেছ?', type: 'rating' },
    { key: 'content_quality', label: 'Course-এর syllabus coverage ও content quality কেমন ছিল?', type: 'rating' },
    { key: 'materials', label: 'Notes, sheets ও study materials কতটা helpful ছিল?', type: 'rating' },
    { key: 'exam_support', label: 'Exam, practice এবং question solving তোমার preparation-এ কতটা সাহায্য করেছে?', type: 'rating' },
    { key: CORE_KEYS.courseOverall, label: 'সব মিলিয়ে এই Course-টিকে তুমি কত rating দেবে?', type: 'rating', locked: true },
    {
      key: CORE_KEYS.coursePace,
      label: 'Course-এর pace কেমন ছিল?',
      type: 'single_select',
      options: ['খুব দ্রুত', 'কিছুটা দ্রুত', 'ঠিক ছিল', 'কিছুটা ধীর', 'খুব ধীর'],
      locked: true,
    },
    {
      key: CORE_KEYS.courseImprovement,
      label: 'কোন জায়গায় সবচেয়ে বেশি improvement দরকার?',
      type: 'multi_select',
      options: [
        'Teaching / Explanation',
        'Course Content',
        'Notes / Materials',
        'Exam & Practice',
        'Class Pace',
        'Routine / Management',
        'অন্যান্য',
      ],
      condition: { key: CORE_KEYS.courseOverall, operator: 'lte', value: 3 },
      help_text: 'একাধিক বেছে নিতে পারো',
      locked: true,
    },
    {
      key: CORE_KEYS.courseComment,
      label: 'এই Course বা এর Teachers সম্পর্কে কোনো মতামত/পরামর্শ থাকলে লিখো',
      type: 'textarea',
      required: false,
      placeholder: 'ঐচ্ছিক — তোমার মতামত লিখো',
      locked: true,
    },
  ]),
  ...questions('teacher', [
    { key: 'explanation', label: 'বিষয় বোঝানোর দক্ষতা', type: 'rating' },
    { key: 'engagement', label: 'Class engagement ও presentation', type: 'rating' },
    { key: 'guidance', label: 'Question solving ও academic guidance', type: 'rating' },
    { key: CORE_KEYS.teacherOverall, label: 'Overall Teacher Rating', type: 'rating', locked: true },
    {
      key: CORE_KEYS.teacherImprovement,
      label: 'এই Teacher-এর কোন জায়গায় improvement দরকার?',
      type: 'multi_select',
      options: ['Explanation', 'Class Engagement', 'Question Solving', 'Academic Guidance', 'অন্যান্য'],
      condition: { key: CORE_KEYS.teacherOverall, operator: 'lte', value: 3 },
      help_text: 'একাধিক বেছে নিতে পারো',
      locked: true,
    },
  ]),
  ...questions('overall', [
    {
      key: CORE_KEYS.programOverall,
      label: "সব মিলিয়ে Fahad's Tutorial Academic Program-এর অভিজ্ঞতা কেমন ছিল?",
      type: 'rating',
      locked: true,
    },
    {
      key: CORE_KEYS.bestAspects,
      label: 'সবচেয়ে ভালো লেগেছে কোন দিকগুলো?',
      type: 'multi_select',
      options: [
        'Teaching Quality',
        'Notes & Materials',
        'Exam System',
        'Concept-based Teaching',
        'Academic Support',
        'Routine / Management',
      ],
      help_text: 'একাধিক বেছে নিতে পারো',
      locked: true,
    },
    {
      key: CORE_KEYS.improvementAreas,
      label: 'সবচেয়ে বেশি improvement দরকার কোন জায়গায়?',
      type: 'multi_select',
      options: ['Teaching', 'Notes', 'Exams', 'Routine', 'Academic Support', 'Online Class Experience', 'অন্যান্য'],
      help_text: 'একাধিক বেছে নিতে পারো',
      locked: true,
    },
    {
      key: CORE_KEYS.suggestion,
      label: 'আমাদের জন্য কোনো পরামর্শ থাকলে লিখো',
      type: 'textarea',
      required: false,
      placeholder: 'ঐচ্ছিক',
      locked: true,
    },
  ]),
]
