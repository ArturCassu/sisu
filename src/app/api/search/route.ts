import { NextResponse } from "next/server";
import {
  computeVagasTotal,
  computeWeightedScore,
  extractAmplaConcorrenciaNotaCorte,
  extractAmplaConcorrenciaVagas,
  fetchInstitutionsByUf,
  fetchOfferModalidades,
  fetchOffersByInstitution,
  offerMatchesKeywords,
  offerPesos,
  type SearchRequest,
  type SearchResultRow,
} from "@/lib/sisu";

export const runtime = "nodejs";

type CacheEntry<T> = { value: T; expiresAt: number };

const TTL_MS = 10 * 60 * 1000; // 10 minutes

// Module-level caches (best-effort; reset on deploy/restart).
let institutionsByUfCache: CacheEntry<Awaited<ReturnType<typeof fetchInstitutionsByUf>>> | null =
  null;
const offersByIesCache = new Map<string, CacheEntry<Awaited<ReturnType<typeof fetchOffersByInstitution>>>>();
const modalidadesByOfertaCache = new Map<string, CacheEntry<Awaited<ReturnType<typeof fetchOfferModalidades>>>>();

function now() {
  return Date.now();
}

function isValid<T>(entry: CacheEntry<T> | null | undefined): entry is CacheEntry<T> {
  return !!entry && entry.expiresAt > now();
}

async function withCache<T>(
  get: () => CacheEntry<T> | null | undefined,
  set: (entry: CacheEntry<T>) => void,
  fetcher: () => Promise<T>,
): Promise<T> {
  const existing = get();
  if (isValid(existing)) return existing.value;
  const value = await fetcher();
  set({ value, expiresAt: now() + TTL_MS });
  return value;
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function uniqUpper(xs: string[]): string[] {
  return Array.from(
    new Set(xs.map((x) => String(x).trim().toUpperCase()).filter(Boolean)),
  );
}

async function pooledMap<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const i = nextIndex;
      nextIndex += 1;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export async function POST(req: Request) {
  let body: SearchRequest;
  try {
    body = (await req.json()) as SearchRequest;
  } catch {
    return badRequest("Invalid JSON body");
  }

  const ufs = uniqUpper(body.ufs ?? []);
  if (ufs.length === 0) return badRequest("You must provide at least one UF");
  if (ufs.some((uf) => uf.length !== 2)) return badRequest("UF must be 2-letter codes (e.g. SP)");

  const keywords = (body.keywords ?? []).map((k) => String(k).trim()).filter(Boolean);
  if (keywords.length === 0) {
    return badRequest("You must provide at least one keyword");
  }

  const keywordsExclude = (body.keywordsExclude ?? [])
    .map((k) => String(k).trim())
    .filter(Boolean);

  const enem = body.enem;
  if (!enem) return badRequest("You must provide enem scores");
  for (const k of ["cn", "ch", "l", "m", "r"] as const) {
  const v = enem[k];
    if (typeof v !== "number" || !Number.isFinite(v)) {
      return badRequest(`enem.${k} must be a number`);
    }
  }

  const limit =
    typeof body.limit === "number" && Number.isFinite(body.limit) && body.limit > 0
      ? Math.min(500, Math.floor(body.limit))
      : 200;

  // 1) Get institutions by UF, then expand co_ies list.
  const byUf = await withCache(
    () => institutionsByUfCache,
    (entry) => {
  institutionsByUfCache = entry;
    },
    () => fetchInstitutionsByUf(),
  );
  const institutions = ufs.flatMap((uf) => byUf[uf] ?? []);
  const coIesList = institutions.map((i) => i.co_ies);

  // 2) Fetch offers per institution (bounded concurrency).
  const offersByIes = await pooledMap(coIesList, 4, async (coIes) => {
    try {
      return await withCache(
        () => offersByIesCache.get(coIes),
        (entry) => offersByIesCache.set(coIes, entry),
        () => fetchOffersByInstitution(coIes),
      );
    } catch {
      // Soft-fail: keep the search usable even if one IES fails.
      return [];
    }
  });

  const allOffers = offersByIes.flat();

  // 3) Pre-filter by UF campus and keywords to reduce /modalidades calls.
  const filteredOffers = allOffers
    .filter((o) => ufs.includes(String(o.sg_uf_campus).toUpperCase()))
    .filter((o) => offerMatchesKeywords(o, keywords, keywordsExclude))
    .slice(0, limit);

  // 4) For each offer, fetch modalidades (bounded concurrency).
  const rows = await pooledMap(filteredOffers, 6, async (offer): Promise<SearchResultRow> => {
    const pesos = offerPesos(offer);
    const nota = computeWeightedScore(enem, pesos);
    const vagasTotal = computeVagasTotal(offer);

    let vagasAmpla: number | null = null;
    let notaCorteAmpla: number | null = null;
    let dtNotaCorteAmpla: string | null = null;
    try {
      const modalidades = await withCache(
        () => modalidadesByOfertaCache.get(offer.co_oferta),
        (entry) => modalidadesByOfertaCache.set(offer.co_oferta, entry),
        () => fetchOfferModalidades(offer.co_oferta),
      );
      vagasAmpla = extractAmplaConcorrenciaVagas(modalidades);
      const nc = extractAmplaConcorrenciaNotaCorte(modalidades);
      notaCorteAmpla = nc.notaCorte;
      dtNotaCorteAmpla = nc.dt;
    } catch {
      vagasAmpla = null;
      notaCorteAmpla = null;
      dtNotaCorteAmpla = null;
    }

    return {
      co_oferta: offer.co_oferta,
      uf: offer.sg_uf_campus,
      municipio: offer.no_municipio_campus,
      instituicao: offer.no_ies,
      sigla: offer.sg_ies,
      campus: offer.no_campus,
      curso: offer.no_curso,
      grau: offer.no_grau,
      turno: offer.no_turno,
      vagas_total: vagasTotal,
      vagas_ampla: vagasAmpla,
  nota_corte_ampla: notaCorteAmpla,
  dt_nota_corte_ampla: dtNotaCorteAmpla,
      pesos,
      nota_ponderada: nota,
    };
  });

  // 5) Sort by score desc (nulls last).
  rows.sort((a, b) => {
    const av = a.nota_ponderada;
    const bv = b.nota_ponderada;
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return bv - av;
  });

  return NextResponse.json({ count: rows.length, rows });
}
