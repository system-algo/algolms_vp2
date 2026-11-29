import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildPostgrestInList,
  buildTeacherEmailFilter,
  filterDirectoryStudents,
  resolveDirectoryCourses,
} from '../src/lib/teacherStudentsDirectory.js';

const mapCatalogIdToDbId = (id) => {
  if (id === 'PTSY1') return '863374997183';
  if (id === 'PTPY1') return '870430906310';
  if (id === 'VP2' || id === 'VP') return 'VP2';
  return id;
};

test('resolveDirectoryCourses matches real Odoo/Classroom class codes such as NLB_VP2.75_SAT_OFF', () => {
  const result = resolveDirectoryCourses({
    memberships: [
      { course_id: '101', course_code: 'NLB_PTSY1.143_SAT_OFF' },
      { course_id: '102', course_code: 'NLB_VP2.67.1_FRI_OFF' },
      { course_id: '103', course_code: 'NLB_VP2.75_SAT_OFF' },
    ],
    coursesList: [
      { id: '101', code: 'NLB_PTSY1.143_SAT_OFF', title: 'NLB_PTSY1.143_SAT_OFF' },
      { id: '102', code: 'NLB_VP2.67.1_FRI_OFF', title: 'NLB_VP2.67.1_FRI_OFF' },
      { id: '103', code: 'NLB_VP2.75_SAT_OFF', title: 'NLB_VP2.75_SAT_OFF' },
    ],
    catalogCourses: [{ id: 'VP2', title: 'Visual Programming 2' }],
    mapCatalogIdToDbId,
  });

  assert.deepEqual(
    result.map((c) => ({ id: c.id, catalogId: c.catalogId })),
    [
      { id: '102', catalogId: 'VP2' },
      { id: '103', catalogId: 'VP2' },
    ]
  );
});

test('resolveDirectoryCourses falls back to memberships and savedCourseId when classroom_courses is empty or custom-named', () => {
  const result = resolveDirectoryCourses({
    memberships: [
      { course_id: '201', course_code: 'VP_Phan Quốc Đạt_ENG' },
      { course_id: '202', course_code: 'NLB_VP2.143_SAT_OFF' },
    ],
    coursesList: [],
    catalogCourses: [{ id: 'VP2', title: 'Visual Programming 2' }],
    mapCatalogIdToDbId,
    savedCourseId: '201',
  });

  assert.deepEqual(
    result.map((c) => ({ id: c.id, catalogId: c.catalogId })),
    [
      { id: '201', catalogId: 'VP2' },
      { id: '202', catalogId: 'VP2' },
    ]
  );
});

test('resolveDirectoryCourses falls back to single catalog syllabus when metadata is absent', () => {
  const result = resolveDirectoryCourses({
    memberships: [{ course_id: '999001' }],
    coursesList: [{ id: '999001', code: '', title: '' }],
    catalogCourses: [{ id: 'VP2', title: 'Visual Programming 2' }],
    mapCatalogIdToDbId,
  });

  assert.deepEqual(result, [
    { id: '999001', code: '', title: '999001', catalogId: 'VP2' },
  ]);
});

test('buildPostgrestInList deduplicates and quotes non-identifier values safely', () => {
  const list = buildPostgrestInList([
    '863374997183',
    '863374997183',
    'PTS_Phan Quốc Đạt_ENG',
    ' ',
  ]);

  assert.equal(
    list,
    '863374997183,"PTS_Phan%20Qu%E1%BB%91c%20%C4%90%E1%BA%A1t_ENG"'
  );
});

test('filterDirectoryStudents matches name, email, username, and enrolled class codes', () => {
  const students = [
    {
      name: 'Nguyen Van A',
      email: 'a.stu@algo.edu.vn',
      username: 'a.stu',
      courses: [{ id: 'NLB_VP2.75_SAT_OFF', catalogId: 'VP2', title: 'NLB_VP2.75_SAT_OFF' }],
    },
    {
      name: 'Tran Thi B',
      email: 'b.stu@algo.edu.vn',
      username: 'b.stu',
      courses: [{ id: 'NLB_PTSY1.143_SAT_OFF', catalogId: 'PTSY1', title: 'NLB_PTSY1.143_SAT_OFF' }],
    },
  ];

  assert.equal(filterDirectoryStudents(students, '').length, 2);
  assert.equal(filterDirectoryStudents(students, '  vp2 ').length, 1);
  assert.equal(filterDirectoryStudents(students, '143_SAT').length, 1);
  assert.equal(filterDirectoryStudents(students, 'a.stu').length, 1);
});

test('buildTeacherEmailFilter matches both full email and username local-part', () => {
  assert.equal(
    buildTeacherEmailFilter('Kyle.Dang@algo.edu.vn'),
    'or=(email.ilike.kyle.dang%40algo.edu.vn,email.ilike.kyle.dang)'
  );
  assert.equal(
    buildTeacherEmailFilter('kyle.dang'),
    'email=ilike.kyle.dang'
  );
});

test('resolveDirectoryCourses picks up course_display_name when classroom_courses is empty', () => {
  const result = resolveDirectoryCourses({
    memberships: [
      { course_id: '301', course_code: 'abc123', course_display_name: 'NLB_VP2.143_SAT_OFF' },
    ],
    coursesList: [],
    catalogCourses: [{ id: 'VP2', title: 'Visual Programming 2' }],
    mapCatalogIdToDbId,
  });

  assert.deepEqual(result, [
    { id: '301', code: 'abc123', title: 'NLB_VP2.143_SAT_OFF', catalogId: 'VP2' },
  ]);
});

test('index.html persists incoming LMS credentials into sessionStorage before tab-isolated storage wipes localStorage', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /localStorage\.setItem\(/);
  assert.match(html, /sessionStorage\.setItem\('lms_course_id'/);
  assert.match(html, /sessionStorage\.setItem\('lms_supabase_url'/);
  assert.match(html, /sessionStorage\.setItem\('lms_supabase_key'/);
  assert.match(html, /sessionStorage\.setItem\('lms_access_token'/);
  assert.match(html, /sessionStorage\.setItem\('lms_user_email'/);
});
