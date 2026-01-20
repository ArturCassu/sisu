export type EnemScores = {
  cn: number; // Ciências da Natureza
  ch: number; // Ciências Humanas
  l: number; // Linguagens
  m: number; // Matemática
  r: number; // Redação
};

export type SisuOffer = {
  co_oferta: string;
  co_ies: string;
  no_ies: string;
  sg_ies: string;
  sg_uf_ies: string;
  co_curso: string;
  no_curso: string;
  co_campus: string;
  no_campus: string;
  sg_uf_campus: string;
  no_municipio_campus: string;
  no_turno: string;
  no_grau: string;
  qt_vagas_sem1: string;
  qt_vagas_sem2: string;
  nu_peso_cn: string;
  nu_peso_ch: string;
  nu_peso_l: string;
  nu_peso_m: string;
  nu_peso_r: string;
};

export type SisuOffersResponse = {
  search_rule?: string;
  [k: string]: unknown;
};

export type SisuInstitution = {
  co_ies: string;
  no_ies: string;
  sg_ies: string;
  sg_uf: string;
  no_municipio: string;
  no_sitio_ies?: string;
};

export type SisuInstitutionsByUfResponse = Record<string, SisuInstitution[]>;

export type SisuModalidade = {
  no_concorrencia?: string;
  titulo_modalidade?: string;
  qt_vagas?: number | string;
  qt_vagas_concorrencia?: number | string;
  nu_nota_corte?: number | string | null;
  dt_nota_corte?: string | null;
};

export type SisuModalidadesResponse = {
  oferta?: unknown;
  modalidades?: SisuModalidade[];
  ofertaModalidade?: {
    modalidades?: SisuModalidade[];
  };
  [k: string]: unknown;
};

export type SearchRequest = {
  ufs: string[];
  keywords: string[];
  keywordsExclude?: string[];
  enem: EnemScores;
  limit?: number;
};

export type SearchResultRow = {
  co_oferta: string;
  uf: string;
  municipio: string;
  instituicao: string;
  sigla: string;
  campus: string;
  curso: string;
  grau: string;
  turno: string;
  vagas_total: number;
  vagas_ampla: number | null;
  nota_corte_ampla: number | null;
  dt_nota_corte_ampla: string | null;
  pesos: {
    cn: number;
    ch: number;
    l: number;
    m: number;
    r: number;
  };
  nota_ponderada: number | null;
};

const SISU_API_BASE = "https://sisu-api.sisu.mec.gov.br/api/v1";

// CloudFront blocks requests without browser-ish headers.
const DEFAULT_HEADERS: HeadersInit = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0",
  Accept: "application/json, text/plain, */*",
  Origin: "https://sisu.mec.gov.br",
  Referer: "https://sisu.mec.gov.br/",
};

function assertOk(res: Response) {
  if (!res.ok) {
    throw new Error(`SISU request failed: ${res.status} ${res.statusText}`);
  }
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...DEFAULT_HEADERS,
      ...(init?.headers ?? {}),
    },
    // Avoid caching issues with CloudFront / ISR surprises.
    cache: "no-store",
  });
  assertOk(res);
  return (await res.json()) as T;
}

export async function fetchInstitutionsByUf(): Promise<SisuInstitutionsByUfResponse> {
  return fetchJson<SisuInstitutionsByUfResponse>(
    `${SISU_API_BASE}/oferta/instituicoes/uf`,
  );
}

export async function fetchOffersByInstitution(
  coIes: string,
): Promise<SisuOffer[]> {
  const raw = await fetchJson<SisuOffersResponse>(
    `${SISU_API_BASE}/oferta/instituicao/${encodeURIComponent(coIes)}`,
  );

  // The response is an object with numeric keys: { "0": {..offer..}, "1": {...} }
  const offers: SisuOffer[] = [];
  for (const [k, v] of Object.entries(raw)) {
    if (k === "search_rule") continue;
    if (!v || typeof v !== "object") continue;
    offers.push(v as SisuOffer);
  }
  return offers;
}

export async function fetchOfferModalidades(
  coOferta: string,
): Promise<SisuModalidadesResponse> {
  return fetchJson<SisuModalidadesResponse>(
    `${SISU_API_BASE}/oferta/${encodeURIComponent(coOferta)}/modalidades`,
  );
}

export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase();
}

export function offerMatchesKeywords(
  offer: Pick<SisuOffer, "no_curso">,
  includeKeywords: string[],
  excludeKeywords?: string[],
): boolean {
  const curso = normalizeText(offer.no_curso ?? "");
  const inc = includeKeywords
    .map(normalizeText)
    .filter(Boolean)
    .some((k) => curso.includes(k));

  if (!inc) return false;

  const exc = (excludeKeywords ?? [])
    .map(normalizeText)
    .filter(Boolean)
    .some((k) => curso.includes(k));

  return !exc;
}

function parseNum(v: string | number | undefined | null): number | null {
  if (v === undefined || v === null) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function computeVagasTotal(offer: Pick<SisuOffer, "qt_vagas_sem1" | "qt_vagas_sem2">): number {
  const s1 = parseNum(offer.qt_vagas_sem1) ?? 0;
  const s2 = parseNum(offer.qt_vagas_sem2) ?? 0;
  return s1 + s2;
}

export function computeWeightedScore(
  enem: EnemScores,
  pesos: { cn: number; ch: number; l: number; m: number; r: number },
): number | null {
  const sumPesos = pesos.cn + pesos.ch + pesos.l + pesos.m + pesos.r;
  if (!Number.isFinite(sumPesos) || sumPesos <= 0) return null;
  const value =
    (enem.cn * pesos.cn +
      enem.ch * pesos.ch +
      enem.l * pesos.l +
      enem.m * pesos.m +
      enem.r * pesos.r) /
    sumPesos;

  return Number.isFinite(value) ? value : null;
}

export function offerPesos(offer: Pick<SisuOffer, "nu_peso_cn" | "nu_peso_ch" | "nu_peso_l" | "nu_peso_m" | "nu_peso_r">): {
  cn: number;
  ch: number;
  l: number;
  m: number;
  r: number;
} {
  // SISU returns strings like "2.00".
  return {
    cn: parseNum(offer.nu_peso_cn) ?? 0,
    ch: parseNum(offer.nu_peso_ch) ?? 0,
    l: parseNum(offer.nu_peso_l) ?? 0,
    m: parseNum(offer.nu_peso_m) ?? 0,
    r: parseNum(offer.nu_peso_r) ?? 0,
  };
}

export function extractAmplaConcorrenciaVagas(
  modalidadesResponse: SisuModalidadesResponse,
): number | null {
  const list =
    modalidadesResponse.modalidades ??
    modalidadesResponse.ofertaModalidade?.modalidades ??
    [];

  const ampla = list.find((m) => {
    const name = normalizeText(m.no_concorrencia ?? m.titulo_modalidade ?? "");
    return name.includes("AMPLA");
  });

  if (!ampla) return null;

  // Prefer qt_vagas_concorrencia if present, else qt_vagas.
  const q1 = parseNum(ampla.qt_vagas_concorrencia);
  const q2 = parseNum(ampla.qt_vagas);
  return q1 ?? q2;
}

export function extractAmplaConcorrenciaNotaCorte(
  modalidadesResponse: SisuModalidadesResponse,
): { notaCorte: number | null; dt: string | null } {
  const list =
    modalidadesResponse.modalidades ??
    modalidadesResponse.ofertaModalidade?.modalidades ??
    [];

  const ampla = list.find((m) => {
    const name = normalizeText(m.no_concorrencia ?? m.titulo_modalidade ?? "");
    return name.includes("AMPLA");
  });

  if (!ampla) return { notaCorte: null, dt: null };

  return {
    notaCorte: parseNum(ampla.nu_nota_corte),
    dt: ampla.dt_nota_corte ? String(ampla.dt_nota_corte) : null,
  };
}
