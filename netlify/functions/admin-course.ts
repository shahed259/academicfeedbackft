import type { Config } from '@netlify/functions'
import { courseActionSchema } from '../../src/schemas/admin'
import {
  createCourse,
  deleteCourse,
  duplicateCourse,
  patchCourse,
  reorderCourses,
  updateCourse,
} from '../utils/adminConfigService'
import { createCourseSheet } from '../utils/courseSheetService'
import { defineHandler, readJson } from '../utils/http'
import { getMasterStore } from '../utils/storage'

/**
 * Admin course management. "Create Course & Feedback Form" = action `create`:
 * course config + unique slug + teacher links + form route + analytics/report
 * (automatic by course_id) + sheet mapping (optionally a dedicated sheet).
 */
export default defineHandler({ methods: ['POST'], admin: true }, async ({ req }) => {
  const input = await readJson(req, courseActionSchema)
  const store = await getMasterStore()
  switch (input.action) {
    case 'create': {
      const course = await createCourse(store, input.data)
      const sheet = input.create_sheet ? await createCourseSheet(course.course_id) : null
      return { ok: true, course, sheet }
    }
    case 'update':
      return { ok: true, course: await updateCourse(store, input.course_id, input.data) }
    case 'patch':
      await patchCourse(store, input.course_id, input.data)
      return { ok: true }
    case 'duplicate':
      return { ok: true, course: await duplicateCourse(store, input.course_id) }
    case 'delete':
      await deleteCourse(store, input.course_id)
      return { ok: true }
    case 'reorder':
      await reorderCourses(store, input.ids)
      return { ok: true }
  }
})

export const config: Config = { path: '/api/admin-course' }
