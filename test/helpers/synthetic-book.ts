// Synthetic BookOrbit payloads that satisfy upstream's response schemas.

export function syntheticDetailFile(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    format: "epub",
    role: "primary",
    sizeBytes: 1000,
    filename: "synthetic.epub",
    absolutePath: "/synthetic/synthetic.epub",
    durationSeconds: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function syntheticDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    title: "Synthetic",
    authors: [],
    files: [],
    libraryId: 1,
    updatedAt: null,
    publishedYear: null,
    language: null,
    seriesName: null,
    seriesIndex: null,
    subtitle: null,
    publisher: null,
    description: null,
    genres: [],
    tags: [],
    ...overrides,
  };
}
