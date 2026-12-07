// The activity manifest is the authoritative source of task totals.
export function getManifestTasks(manifest) {
  return Array.isArray(manifest?.tasks) ? manifest.tasks : [];
}

export async function loadActivityManifest(manifestUrl, fetcher = fetch) {
  const candidates = [manifestUrl];
  if (manifestUrl.includes('/VP2_')) candidates.push(manifestUrl.replace('/VP2_', '/VP_'));
  else if (manifestUrl.includes('/VP_')) candidates.push(manifestUrl.replace('/VP_', '/VP2_'));
  if (manifestUrl.includes('/VP2_M3L2_1/')) candidates.push(manifestUrl.replace('/VP2_M3L2_1/', '/VP2_M3L2_1_track1/'));
  let manifest = null;
  let url = manifestUrl;
  for (const candidate of candidates) {
    try {
      const response = await fetcher(candidate, { cache: 'no-cache' });
      if (!response.ok) continue;
      const parsed = await response.json();
      if (!Array.isArray(parsed?.tasks)) continue;
      if (getManifestTasks(parsed).length || !manifest) {
        manifest = parsed;
        url = candidate;
      }
      if (getManifestTasks(parsed).length) break;
    } catch (error) {
      console.warn('Cannot load activity manifest:', candidate, error);
    }
  }
  return { manifest, url };
}

// Bound concurrency avoids issuing a request for every page simultaneously.
export async function resolveModuleTaskCounts(courseId, modules, fetcher = fetch) {
  const jobs = new Map();
  for (const mod of modules) {
    for (const page of [...(mod.pages || []), ...(mod.lessons || []).flatMap(l => l.pages || [])]) {
      const id = page.id || page.pageId;
      if (!id) continue;
      const key = mod.id + '/' + id;
      if (!jobs.has(key)) jobs.set(key, { mod, id });
    }
  }
  const results = new Map();
  const queue = Array.from(jobs.entries());
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, async () => {
    while (cursor < queue.length) {
      const [key, { mod, id }] = queue[cursor++];
      const path = '/courses/' + encodeURIComponent(courseId) + '/' + encodeURIComponent(mod.id) + '/pages/' + encodeURIComponent(id) + '/manifest.json';
      const { manifest } = await loadActivityManifest(path, fetcher);
      results.set(key, manifest ? getManifestTasks(manifest).length : null);
    }
  }));
  return modules.map(mod => {
    const normalize = page => {
      const count = results.get(mod.id + '/' + (page.id || page.pageId));
      return { ...page, taskCount: count ?? 0, taskCountUnavailable: count == null };
    };
    const pages = Array.isArray(mod.pages) ? mod.pages.map(normalize) : undefined;
    const lessons = Array.isArray(mod.lessons) ? mod.lessons.map(lesson => {
      if (!Array.isArray(lesson.pages)) return lesson;
      const lessonPages = lesson.pages.map(normalize);
      return { ...lesson, pages: lessonPages, taskCount: lessonPages.reduce((sum, p) => sum + p.taskCount, 0) };
    }) : undefined;
    const unique = new Map();
    for (const page of [...(pages || []), ...(lessons || []).flatMap(l => l.pages || [])]) unique.set(page.id || page.pageId, page);
    return { ...mod, ...(pages ? { pages } : {}), ...(lessons ? { lessons } : {}), taskCount: Array.from(unique.values()).reduce((sum, p) => sum + p.taskCount, 0) };
  });
}
