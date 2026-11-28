export interface Quiz {
  id: string
  title: string
  sourceId: string
  where(row: Record<string, unknown>): boolean
  count: number
  minGuessZoom: number
}

function regionQuiz(id: string, title: string, region: string | null, count: number): Quiz {
  return {
    id,
    title,
    sourceId: 'fieldmaps-adm0',
    where: (row) =>
      row.status_nm === 'State' &&
      (region === null || row.region1_nm === region),
    count,
    // Guess at any zoom; low-zoom tiles are simplified, so clicks near borders are less accurate zoomed out.
    minGuessZoom: 0,
  }
}

export const QUIZZES: Quiz[] = [
  regionQuiz('africa-20', 'Africa (20)', 'Africa', 20),
  regionQuiz('europe-20', 'Europe (20)', 'Europe', 20),
  regionQuiz('asia-20', 'Asia (20)', 'Asia', 20),
  regionQuiz('americas-20', 'Americas (20)', 'Americas', 20),
  regionQuiz('oceania-18', 'Oceania (18)', 'Oceania', 18),
  regionQuiz('world-20', 'World (20)', null, 20),
]

export function getQuiz(id: string): Quiz | undefined {
  return QUIZZES.find((q) => q.id === id)
}
