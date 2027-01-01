export interface ProjectItem {
  id: string;
  data: {
    title: string;
    status: 'draft' | 'incoming' | 'published';
    featured?: boolean;
    order: number;
  };
}

export interface ExperimentItem {
  id: string;
  data: {
    title: string;
    status: 'draft' | 'incoming' | 'published';
    order: number;
  };
}

const byOrder = <T extends { data: { order: number } }>(a: T, b: T) =>
  a.data.order - b.data.order;

export function selectFeaturedProjects<T extends ProjectItem>(
  projects: readonly T[],
): T[] {
  return projects
    .filter((p) => p.data.status === 'published' && p.data.featured === true)
    .sort(byOrder);
}

export function partitionCatalogProjects<T extends ProjectItem>(
  projects: readonly T[],
): { published: T[]; incoming: T[] } {
  const visible = projects
    .filter((p) => p.data.status !== 'draft')
    .sort(byOrder);
  return {
    published: visible.filter((p) => p.data.status === 'published'),
    incoming: visible.filter((p) => p.data.status === 'incoming'),
  };
}

export function selectPublishedExperiments<T extends ExperimentItem>(
  experiments: readonly T[],
): T[] {
  return experiments.filter((e) => e.data.status === 'published').sort(byOrder);
}
