-- Answer keys for VP2_M2L3_2 "Additional task. Artist", levels 1-5.
-- Level 6 (task-6-rating, "Did you like the task?") is a feedback survey with
-- no correct answer, so it gets no key.
--
-- Inserts new rows only. ON CONFLICT DO NOTHING leaves any existing row
-- untouched.
--
-- Coordinates: origin = pen start, x to the right, y DOWN, heading in degrees
-- clockwise from east. 86.60254037844386 = 50*sqrt(3), 43.30127018922193 = 25*sqrt(3).
--
-- Source (all five levels): target drawings and start pose observed on the
-- original page learn.alg.academy (Course > 2. Space > Lesson 3 > "Additional
-- task. Artist", task 21715, levels 1-5) on 2026-12-08, view only; identical to
-- ARTIST_LEVELS in the clone at commit af72af8. The original shows no
-- command limit ("commands used: N" with no maximum). answer_key_source is a
-- reference solution written for the clone and verified against this grader;
-- it was not run on the original page.

insert into public.activity_answer_keys
  (course_id, lesson_id, page_id, task_id, activity_type, language,
   answer_key, grading_config, answer_key_title, answer_key_source, answer_key_notes)
values
  ('VP2', 'M2-Control-Structures', 'VP2_M2L3_2', 'task-1-1', 'artist-drawing', 'blocks',
   '{"start":{"x":0,"y":0,"heading":0},
     "target":[[[0,0],[100,0],[100,100],[0,100],[0,0]],
               [[100,100],[100,150],[150,150],[150,100],[100,100]]]}'::jsonb,
   '{"method":"segment-coverage","tolerance":2,"sampleStep":2,"minSegmentLength":0.01,"maxCommands":5000,"maxDrawLength":20000,"commandLimit":null}'::jsonb,
   'What might this symbol mean?',
   'repeat 4 {move forward 100; turn right 90}; move forward 100; turn right 90; move forward 100; repeat 4 {move forward 50; turn left 90}',
   'Source: original learn.alg.academy task 21715 level 1 (observed 2026-12-08). Square 100 below the start line plus square 50 hanging off its bottom-right corner; pen at top-left corner facing east. No command limit.'),

  ('VP2', 'M2-Control-Structures', 'VP2_M2L3_2', 'task-2-21715', 'artist-drawing', 'blocks',
   '{"start":{"x":0,"y":0,"heading":0},
     "target":[[[0,0],[-100,0],[-50,-86.60254037844386],[0,0]]]}'::jsonb,
   '{"method":"segment-coverage","tolerance":2,"sampleStep":2,"minSegmentLength":0.01,"maxCommands":5000,"maxDrawLength":20000,"commandLimit":null}'::jsonb,
   'Triangle!',
   'repeat 3 {turn left 120; move forward 100}',
   'Source: original learn.alg.academy task 21715 level 2 (observed 2026-12-08). Equilateral triangle side 100 to the left of the pen; pen at bottom-right vertex facing east; intro hint shows the 120 degree exterior angle. No command limit.'),

  ('VP2', 'M2-Control-Structures', 'VP2_M2L3_2', 'task-3-21715', 'artist-drawing', 'blocks',
   '{"start":{"x":0,"y":0,"heading":0},
     "target":[[[0,0],[100,0],[50,-86.60254037844386],[0,0]],
               [[0,0],[-50,-86.60254037844386],[50,-86.60254037844386]]]}'::jsonb,
   '{"method":"segment-coverage","tolerance":2,"sampleStep":2,"minSegmentLength":0.01,"maxCommands":5000,"maxDrawLength":20000,"commandLimit":null}'::jsonb,
   'You already learned how to draw one triangle, now draw two!',
   'repeat 3 {move forward 100; turn left 120}; turn left 120; repeat 3 {move forward 100; turn right 120}',
   'Source: original learn.alg.academy task 21715 level 3 (observed 2026-12-08). Two equilateral triangles side 100 forming a parallelogram; pen at the shared bottom vertex facing east. No command limit.'),

  ('VP2', 'M2-Control-Structures', 'VP2_M2L3_2', 'task-4-21715', 'artist-drawing', 'blocks',
   '{"start":{"x":0,"y":0,"heading":0},
     "target":[[[0,0],[100,0],[100,100],[0,100],[0,0]],
               [[0,0],[50,-86.60254037844386],[100,0]]]}'::jsonb,
   '{"method":"segment-coverage","tolerance":2,"sampleStep":2,"minSegmentLength":0.01,"maxCommands":5000,"maxDrawLength":20000,"commandLimit":null}'::jsonb,
   'Well, the meaning of this sign is clear',
   'repeat 4 {move forward 100; turn right 90}; turn left 60; move forward 100; turn right 120; move forward 100',
   'Source: original learn.alg.academy task 21715 level 4 (observed 2026-12-08). House: square 100 below the start line with an equilateral roof on top; pen at top-left corner of the square facing east. No command limit.'),

  ('VP2', 'M2-Control-Structures', 'VP2_M2L3_2', 'task-5-21715', 'artist-drawing', 'blocks',
   '{"start":{"x":0,"y":0,"heading":30},
     "target":[[[0,0],[43.30127018922193,25],[86.60254037844386,0],[86.60254037844386,-50],[43.30127018922193,-75],[0,-50],[0,0]],
               [[43.30127018922193,-75],[43.30127018922193,25]],
               [[0,0],[86.60254037844386,-50]],
               [[86.60254037844386,0],[0,-50]]]}'::jsonb,
   '{"method":"segment-coverage","tolerance":2,"sampleStep":2,"minSegmentLength":0.01,"maxCommands":5000,"maxDrawLength":20000,"commandLimit":null}'::jsonb,
   'A Martian jewel! Draw it. You deserve it!',
   'repeat 6 {move forward 50; turn left 60}; turn left 60; move forward 100; turn left 120; move forward 50; turn left 120; move forward 100; turn left 120; move forward 50; turn left 120; move forward 100',
   'Source: original learn.alg.academy task 21715 level 5 (observed 2026-12-08). Pointy-top hexagon side 50 with its three long diagonals; pen at lower-left vertex facing 30 degrees (down-right). No command limit.')
on conflict (course_id, lesson_id, page_id, task_id) do nothing;
