// Public URL aliases only. All persistence and authorization use legacy IDs.
const aliases = Object.freeze({
  'M1-Visual-Programming-Basics': 'M1-Introduction',
  'M2-Control-Structures': 'M2-Space',
  'M3-Functions-and-Modules': 'M3-Game',
  'M4-Math-and-Logic': 'M4-Logic',
  'M5-Game-Development': 'M5-Variables',
  'M6-Advanced-Projects': 'M6-Clones',
  'M7-Hackathon-Series': 'M7-Final-Project',
});
export function internalLessonId(value, courseId = 'VP2') {
  if (courseId !== 'VP2' || value == null) return value;
  return Object.keys(aliases).find(key => aliases[key] === value || key.split('-')[0] === value) || value;
}
export function publicLessonId(value, courseId = 'VP2') {
  if (courseId !== 'VP2' || value == null) return value;
  const key = internalLessonId(value, courseId);
  return Object.prototype.hasOwnProperty.call(aliases, key) ? key.split('-')[0] : key;
}
export function readLessonParam(params) {
  return internalLessonId(params.get('lesson'), params.get('course') || 'VP2');
}
