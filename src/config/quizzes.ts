export interface Quiz {
  id: string
  title: string
  sourceId: string
  where(row: Record<string, unknown>): boolean
  count: number
  minGuessZoom: number
}

/**
 * The 15 largest countries (by land area) in each FieldMaps region, hand-picked: the dataset has no area
 * column. Names are adm0_name exactly as in the data (iso3 isn't unique: e.g. the Canary Islands are ESP).
 * FieldMaps puts Russia in Europe and Türkiye and Kazakhstan in Asia.
 */
export const LARGE_COUNTRIES: Record<string, string[]> = {
  Africa: [
    'Algeria', 'Democratic Republic of the Congo', 'Sudan', 'Libya', 'Chad', 'Niger', 'Angola', 'Mali',
    'South Africa', 'Ethiopia', 'Mauritania', 'Egypt', 'United Republic of Tanzania', 'Nigeria', 'Namibia',
  ],
  Europe: [
    'Russian Federation', 'Ukraine', 'France', 'Spain', 'Sweden', 'Norway', 'Germany', 'Finland', 'Poland', 'Italy',
    'United Kingdom of Great Britain and Northern Ireland', 'Romania', 'Belarus', 'Greece', 'Bulgaria',
  ],
  Asia: [
    'China', 'India', 'Kazakhstan', 'Saudi Arabia', 'Indonesia', 'Iran (Islamic Republic of)', 'Mongolia', 'Pakistan',
    'Türkiye', 'Myanmar', 'Afghanistan', 'Yemen', 'Thailand', 'Turkmenistan', 'Uzbekistan',
  ],
  Americas: [
    'Canada', 'United States of America', 'Brazil', 'Argentina', 'Mexico', 'Peru', 'Colombia',
    'Bolivia (Plurinational State of)', 'Venezuela (Bolivarian Republic of)', 'Chile', 'Paraguay', 'Ecuador', 'Guyana',
    'Uruguay', 'Suriname',
  ],
}

function regionQuiz(id: string, title: string, region: string | null, count: number, names?: string[]): Quiz {
  const only = names && new Set(names)
  return {
    id,
    title,
    sourceId: 'fieldmaps-adm0',
    where: (row) =>
      row.status_nm === 'State' &&
      (region === null || row.region1_nm === region) &&
      (!only || only.has(String(row.adm0_name))),
    count,
    minGuessZoom: 6,
  }
}

export const QUIZZES: Quiz[] = [
  regionQuiz('africa-20', 'Africa (20)', 'Africa', 20),
  regionQuiz('europe-20', 'Europe (20)', 'Europe', 20),
  regionQuiz('asia-20', 'Asia (20)', 'Asia', 20),
  regionQuiz('americas-20', 'Americas (20)', 'Americas', 20),
  regionQuiz('world-50', 'World (50)', null, 50),
  ...['Africa', 'Europe', 'Asia', 'Americas'].map((r) =>
    regionQuiz(`${r.toLowerCase()}-large-15`, `${r}: largest 15`, r, 15, LARGE_COUNTRIES[r]),
  ),
]

export function getQuiz(id: string): Quiz | undefined {
  return QUIZZES.find((q) => q.id === id)
}
