/**
 * Helpers for loading, matching, and filtering students in TeacherDashboard's
 * Students Directory tab.
 */

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Format a list of identifiers for a PostgREST `in.(...)` filter, quoting and
 * URI-encoding values that contain whitespace or non-identifier characters.
 */
export function buildPostgrestInList(values) {
  const unique = [];
  const seen = new Set();

  for (const raw of values || []) {
    const val = String(raw ?? '').trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    unique.push(val);
  }

  return unique
    .map((val) => {
      if (/^[A-Za-z0-9_-]+$/.test(val)) {
        return val;
      }
      const escaped = val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      return `"${encodeURIComponent(escaped)}"`;
    })
    .join(',');
}

function findMatchingCatalogId(course, catalogCourses, mapCatalogIdToDbId) {
  const courseId = String(course?.id ?? '').trim();
  const courseCode = String(course?.code ?? '').trim();
  const courseTitle = String(course?.title ?? '').trim();

  for (const cat of catalogCourses || []) {
    const catId = String(cat?.id ?? '').trim();
    if (!catId) continue;
    const mappedDbId = String(mapCatalogIdToDbId ? mapCatalogIdToDbId(catId) : catId).trim();
    if (
      courseId === catId ||
      courseId === mappedDbId ||
      courseCode === catId ||
      courseCode === mappedDbId
    ) {
      return catId;
    }
  }

  const haystacks = [courseCode, courseTitle].filter(Boolean).map((s) => s.toUpperCase());
  for (const cat of catalogCourses || []) {
    const catId = String(cat?.id ?? '').trim();
    if (!catId) continue;
    const tokenRegex = new RegExp(`(^|[^A-Z0-9])${escapeRegex(catId.toUpperCase())}([^A-Z0-9]|$)`);
    if (haystacks.some((text) => tokenRegex.test(text))) {
      return catId;
    }
  }

  return '';
}

/**
 * Build a PostgREST filter matching either the teacher's full email or its
 * local-part username (e.g. `kyle.dang@algo.edu.vn` or `kyle.dang`), matching
 * the main portal query format.
 */
export function buildTeacherEmailFilter(teacherEmail) {
  const normalized = String(teacherEmail ?? '').trim().toLowerCase();
  if (!normalized) return '';
  const atIndex = normalized.indexOf('@');
  if (atIndex > 0) {
    const usernamePart = normalized.slice(0, atIndex);
    if (usernamePart && usernamePart !== normalized) {
      return `or=(email.ilike.${encodeURIComponent(normalized)},email.ilike.${encodeURIComponent(usernamePart)})`;
    }
  }
  return `email=ilike.${encodeURIComponent(normalized)}`;
}

/**
 * Merge teacher course memberships with `classroom_courses` rows and match them
 * against the active LMS catalog (supporting real class codes such as
 * `NLB_VP2.75_SAT_OFF` as well as legacy exact IDs and `lms_course_id`).
 */
export function resolveDirectoryCourses({
  memberships = [],
  coursesList = [],
  catalogCourses = [],
  mapCatalogIdToDbId = (id) => id,
  savedCourseId = '',
} = {}) {
  const courseById = new Map();
  for (const c of coursesList || []) {
    const id = String(c?.id ?? '').trim();
    if (id && !courseById.has(id)) {
      courseById.set(id, c);
    }
  }

  const mergedById = new Map();
  for (const m of memberships || []) {
    const id = String(m?.course_id ?? '').trim();
    if (!id || mergedById.has(id)) continue;
    const dbCourse = courseById.get(id);
    const code = String(
      dbCourse?.code ??
      dbCourse?.course_code ??
      m?.course_code ??
      m?.course_display_name ??
      dbCourse?.course_display_name ??
      ''
    ).trim();
    const title = String(
      dbCourse?.title ??
      dbCourse?.name ??
      dbCourse?.course_name ??
      dbCourse?.course_display_name ??
      m?.course_display_name ??
      m?.course_code ??
      code ??
      id
    ).trim();
    mergedById.set(id, { id, code, title });
  }

  for (const c of coursesList || []) {
    const id = String(c?.id ?? '').trim();
    if (!id || mergedById.has(id)) continue;
    const code = String(c?.code ?? c?.course_code ?? c?.course_display_name ?? '').trim();
    const title = String(c?.title ?? c?.name ?? c?.course_name ?? c?.course_display_name ?? code ?? id).trim();
    mergedById.set(id, { id, code, title });
  }

  const merged = Array.from(mergedById.values());
  if (merged.length === 0) return [];

  const normalizedSavedId = String(savedCourseId ?? '').trim();
  const defaultCatalogId = String(catalogCourses?.[0]?.id ?? '').trim();
  const matched = [];

  for (const course of merged) {
    const matchedCatalogId = findMatchingCatalogId(course, catalogCourses, mapCatalogIdToDbId);
    if (matchedCatalogId) {
      matched.push({ ...course, catalogId: matchedCatalogId });
      continue;
    }
    if (normalizedSavedId && course.id === normalizedSavedId && defaultCatalogId) {
      matched.push({ ...course, catalogId: defaultCatalogId });
    }
  }

  if (matched.length > 0) {
    return matched;
  }

  // Fallback when neither classroom_courses nor course_code has metadata on a single-course LMS.
  const hasAnyCourseMetadata = merged.some(
    (c) => Boolean(c.code) || (Boolean(c.title) && c.title !== c.id)
  );
  if (!hasAnyCourseMetadata && catalogCourses?.length === 1 && defaultCatalogId) {
    return merged.map((course) => ({ ...course, catalogId: defaultCatalogId }));
  }

  return [];
}

/**
 * Filter Students Directory entries by student name, email, username, or enrolled class.
 */
export function filterDirectoryStudents(students = [], searchQuery = '') {
  const query = String(searchQuery ?? '').trim().toLowerCase();
  if (!query) return students;

  return (students || []).filter((s) => {
    const nameMatch = String(s?.name || '').toLowerCase().includes(query);
    const emailMatch = String(s?.email || '').toLowerCase().includes(query);
    const usernameMatch = String(s?.username || '').toLowerCase().includes(query);
    const courseMatch = Array.isArray(s?.courses) && s.courses.some((c) =>
      String(c?.id || '').toLowerCase().includes(query) ||
      String(c?.title || '').toLowerCase().includes(query) ||
      String(c?.catalogId || '').toLowerCase().includes(query)
    );
    return nameMatch || emailMatch || usernameMatch || courseMatch;
  });
}
