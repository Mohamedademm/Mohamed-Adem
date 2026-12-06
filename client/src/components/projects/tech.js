/** Utilitaires de filtre par techno (purs, testables). "React 19" compte comme "React" (version retiree). */
export const techKey = (name) => name.replace(/\s+\d+(\.\d+)*$/, '').trim();

export const projectTechs = (project) => [...new Set(project.stack.map(techKey))];

/** Technos distinctes, triees alphabetiquement (insensible a la casse). */
export function collectTechs(projects) {
  const all = new Set(projects.flatMap(projectTechs));
  return [...all].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

/** Filtres combines en ET : un projet doit utiliser TOUTES les technos choisies. Aucun filtre = tout. */
export function filterProjects(projects, selected) {
  if (!selected.length) return projects;
  return projects.filter((p) => {
    const techs = projectTechs(p);
    return selected.every((s) => techs.includes(s));
  });
}

export const parseTechParam = (raw) => (raw ? [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))] : []);
export const serializeTechParam = (list) => list.join(',');
