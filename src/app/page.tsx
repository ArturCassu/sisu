"use client";

import { useEffect, useMemo, useState } from "react";
import type { EnemScores, SearchResultRow } from "@/lib/sisu";
import AdSlot from "@/components/AdSlot";

const UF_OPTIONS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

const DEFAULT_KEYWORDS = [
  "CIENCIA E TECNOLOGIA",
  "CIENCIAS E TECNOLOGIA",
  "COMPUT",
  "SISTEMAS DE INFORMACAO",
  "ANALISE E DESENVOLVIMENTO",
  "ENGENHARIA DE COMPUTACAO",
  "CIENCIA DE DADOS",
  "REDES",
  "SEGURANCA",
  "INFORMATICA",
  "SOFTWARE",
];

const DEFAULT_EXCLUDE = [
  "GESTAO",
  "MARKETING",
  "LOGISTICA",
  "RECURSOS HUMANOS",
  "DO MAR"
];

function numOrZero(v: string): number {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function clamp01k(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1000, Math.max(0, n));
}

const LS_ENEM_KEY = "sisu:enem";
const LS_KEYWORDS_KEY = "sisu:keywords";
const LS_KEYWORDS_EXCLUDE_KEY = "sisu:keywordsExclude";

function isValidEnemScores(v: unknown): v is EnemScores {
  if (!v || typeof v !== "object") return false;
  const s = v as EnemScores;
  return (
    Number.isFinite(s.cn) &&
    Number.isFinite(s.ch) &&
    Number.isFinite(s.l) &&
    Number.isFinite(s.m) &&
    Number.isFinite(s.r)
  );
}

function parseStringArray(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const arr = parsed.map((x) => String(x).trim()).filter(Boolean);
    return arr;
  } catch {
    return null;
  }
}

export default function Home() {
  const enableFeedback = process.env.NEXT_PUBLIC_ENABLE_FEEDBACK === "true";

  const [ufs, setUfs] = useState<string[]>(["SP"]);
  const [keywords, setKeywords] = useState<string[]>(DEFAULT_KEYWORDS);
  const [keywordsExclude, setKeywordsExclude] = useState<string[]>(DEFAULT_EXCLUDE);

  const [keywordInput, setKeywordInput] = useState("");
  const [excludeInput, setExcludeInput] = useState("");

  const [enem, setEnem] = useState<EnemScores>({
    cn: 650,
    ch: 650,
    l: 650,
    m: 650,
    r: 650,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_ENEM_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (isValidEnemScores(parsed)) {
        setEnem({
          cn: clamp01k(parsed.cn),
          ch: clamp01k(parsed.ch),
          l: clamp01k(parsed.l),
          m: clamp01k(parsed.m),
          r: clamp01k(parsed.r),
        });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ENEM_KEY, JSON.stringify(enem));
    } catch {
      // ignore
    }
  }, [enem]);

  useEffect(() => {
    const savedKeywords = parseStringArray(localStorage.getItem(LS_KEYWORDS_KEY));
    if (savedKeywords && savedKeywords.length > 0) {
      setKeywords(savedKeywords);
    }

    const savedExclude = parseStringArray(
      localStorage.getItem(LS_KEYWORDS_EXCLUDE_KEY),
    );
    if (savedExclude) {
      setKeywordsExclude(savedExclude);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYWORDS_KEY, JSON.stringify(keywords));
    } catch {
      // ignore
    }
  }, [keywords]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYWORDS_EXCLUDE_KEY, JSON.stringify(keywordsExclude));
    } catch {
      // ignore
    }
  }, [keywordsExclude]);

  const [limit, setLimit] = useState(200);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<SearchResultRow[]>([]);

  const [filterCurso, setFilterCurso] = useState("");
  const [filterInstituicao, setFilterInstituicao] = useState("");
  const [filterCampus, setFilterCampus] = useState("");
  const [filterMunicipio, setFilterMunicipio] = useState("");
  const [filterUf, setFilterUf] = useState<"" | string>("");
  const [filterTurnos, setFilterTurnos] = useState<string[]>([]);
  const [filterGraus, setFilterGraus] = useState<string[]>([]);
  const [filterOnlyApproved, setFilterOnlyApproved] = useState(false);

  const [sortBy, setSortBy] = useState<
    "nota" | "vagas" | "ampla" | "corte" | "diff"
  >("nota");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const filteredRows = useMemo(() => {
    const curso = filterCurso.trim().toUpperCase();
    const inst = filterInstituicao.trim().toUpperCase();
    const campus = filterCampus.trim().toUpperCase();
    const municipio = filterMunicipio.trim().toUpperCase();
    const turnos = new Set(filterTurnos.map((t) => t.toUpperCase()));
  const graus = new Set(filterGraus.map((g) => g.toUpperCase()));

    const filtered = rows.filter((r) => {
      if (filterOnlyApproved) {
        // Approved means user's weighted score >= wide-open cutoff.
        // If we don't have either value, we can't decide -> exclude.
        if (r.nota_ponderada === null) return false;
        if (r.nota_corte_ampla === null) return false;
        if (r.nota_ponderada < r.nota_corte_ampla) return false;
      }

      if (filterUf && r.uf !== filterUf) return false;

      if (curso && !r.curso.toUpperCase().includes(curso)) return false;
      if (
        inst &&
        !`${r.sigla} ${r.instituicao}`.toUpperCase().includes(inst)
      ) {
        return false;
      }
      if (campus && !r.campus.toUpperCase().includes(campus)) return false;
      if (municipio && !r.municipio.toUpperCase().includes(municipio)) return false;

      if (turnos.size > 0 && !turnos.has(r.turno.toUpperCase())) return false;

  if (graus.size > 0 && !graus.has(r.grau.toUpperCase())) return false;

      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    const sorted = [...filtered].sort((a, b) => {
      const aDiff =
        a.nota_ponderada === null || a.nota_corte_ampla === null
          ? null
          : a.nota_ponderada - a.nota_corte_ampla;
      const bDiff =
        b.nota_ponderada === null || b.nota_corte_ampla === null
          ? null
          : b.nota_ponderada - b.nota_corte_ampla;

      const av =
        sortBy === "nota"
          ? a.nota_ponderada
          : sortBy === "vagas"
            ? a.vagas_total
            : sortBy === "ampla"
              ? a.vagas_ampla
              : sortBy === "corte"
                ? a.nota_corte_ampla
                : aDiff;
      const bv =
        sortBy === "nota"
          ? b.nota_ponderada
          : sortBy === "vagas"
            ? b.vagas_total
            : sortBy === "ampla"
              ? b.vagas_ampla
              : sortBy === "corte"
                ? b.nota_corte_ampla
                : bDiff;

      // Nulls always last.
      const aNull = av === null || av === undefined;
      const bNull = bv === null || bv === undefined;
      if (aNull && bNull) return 0;
      if (aNull) return 1;
      if (bNull) return -1;

      if (av! < bv!) return -1 * dir;
      if (av! > bv!) return 1 * dir;
      return 0;
    });

    return sorted;
  }, [
    rows,
  filterOnlyApproved,
    filterCurso,
    filterInstituicao,
    filterCampus,
    filterMunicipio,
    filterUf,
    filterTurnos,
  filterGraus,
    sortBy,
    sortDir,
  ]);


  async function onSearch() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ufs,
          keywords,
          keywordsExclude,
          enem,
          limit,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? `Request failed: ${res.status}`);
        setRows([]);
        return;
      }
      setRows(data.rows ?? []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : undefined;
      setError(msg ?? "Unexpected error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  function toggleUf(uf: string) {
    setUfs((prev) =>
      prev.includes(uf) ? prev.filter((x) => x !== uf) : [...prev, uf],
    );
  }

  function addKeyword() {
    const v = keywordInput.trim();
    if (!v) return;
    setKeywords((prev) => (prev.includes(v) ? prev : [...prev, v]));
    setKeywordInput("");
  }

  function addExclude() {
    const v = excludeInput.trim();
    if (!v) return;
    setKeywordsExclude((prev) => (prev.includes(v) ? prev : [...prev, v]));
    setExcludeInput("");
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">
                <span className="block sm:hidden">SISU</span>
                <span className="block sm:hidden">Busca + Nota ponderada</span>
                <span className="hidden sm:inline">
                  SISU Busca + Nota ponderada
                </span>
              </h1>
              <p className="mt-2 text-sm text-zinc-600">
                Selecione estados, palavras-chave e suas notas do ENEM. Ao buscar,
                montamos uma tabela com vagas e nota ponderada pelos pesos do curso.
              </p>
            </div>

            <div className="shrink-0 self-center sm:self-center flex w-full max-w-[260px] flex-col gap-2">
              {enableFeedback ? (
                <a
                  href="https://www.buymeacoffee.com/arturcdjo"
                  target="_blank"
                  rel="noreferrer"
                >
                <img
                  className="h-[48px] w-auto"
                  alt="Suporte o criador"
                  src="https://img.buymeacoffee.com/button-api/?text=Suporte%20o%20criador!%20%20:)&emoji=&slug=arturcdjo&button_colour=FFDD00&font_colour=000000&font_family=Lato&outline_colour=000000&coffee_colour=ffffff"
                  />
              </a>
              ) : null}

              {enableFeedback ? (
                <a
                  href="mailto:artur.cdj@gmail.com?subject=SISU%20-%20Sugest%C3%A3o"
                  className="inline-flex h-[48px] w-full items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-[15px] font-bold text-white shadow-sm transition hover:brightness-95"
                >
                  <span>✉️ Envie uma sugestão</span>
                </a>
              ) : null}
            </div>
          </div>
        </header>

        {/* <AdSlot
          className="mb-8 rounded-xl border border-zinc-200 bg-white p-4"
          // Replace with your AdSense slot id.
          slot={process.env.NEXT_PUBLIC_ADSENSE_TOP_SLOT ?? ""}
          format="auto"
          responsive
          style={{ minHeight: 90 }}
        /> */}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Estados (UF)</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {UF_OPTIONS.map((uf) => {
                const active = ufs.includes(uf);
                return (
                  <button
                    key={uf}
                    type="button"
                    onClick={() => toggleUf(uf)}
                    className={`rounded-full border px-3 py-1 text-sm transition ${
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50"
                    }`}
                  >
                    {uf}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Notas do ENEM</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(
                [
                  ["Linguagens", "l"],
                  ["Ciências Humanas", "ch"],
                  ["Ciências da Natureza", "cn"],
                  ["Matemática", "m"],
                  ["Redação", "r"],
                ] as const
              ).map(([label, key]) => (
                <label
                  key={key}
                  className="flex flex-col gap-1 text-sm text-zinc-700"
                >
                  <span>{label}</span>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={enem[key]}
                    onChange={(e) =>
                      setEnem((prev) => ({
                        ...prev,
                        [key]: clamp01k(numOrZero(e.target.value)),
                      }))
                    }
                    onBlur={(e) => {
                      const clamped = clamp01k(numOrZero(e.target.value));
                      e.currentTarget.value = String(clamped);
                    }}
                    className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900"
                    inputMode="decimal"
                  />
                </label>
              ))}

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
                <span>Limite de resultados</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={limit}
                  onChange={(e) =>
                    setLimit(
                      Math.max(1, Math.floor(clamp01k(numOrZero(e.target.value)))),
                    )
                  }
                  className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900"
                  inputMode="numeric"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Palavras-chave (incluir)</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Mostramos apenas cursos que <span className="font-medium">contêm</span> pelo menos uma destas palavras no nome.
              Dica: use trechos (ex: <span className="font-medium">COMPUT</span>) para pegar variações.
            </p>

            <div className="mt-3 flex gap-2">
              <input
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder="Ex: ENGENHARIA DE SOFTWARE"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addKeyword}
                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
              >
                Add
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {keywords.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKeywords((prev) => prev.filter((x) => x !== k))}
                  className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-800 hover:bg-zinc-50"
                  title="Clique para remover"
                >
                  {k}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Palavras-chave (excluir)</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Removemos cursos que <span className="font-medium">contêm</span> algum destes termos no nome (útil para cortar “GESTÃO”, “MARKETING”, etc.).
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
                placeholder="Ex: GESTAO"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addExclude}
                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
              >
                Add
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {keywordsExclude.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKeywordsExclude((prev) => prev.filter((x) => x !== k))}
                  className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-800 hover:bg-zinc-50"
                  title="Clique para remover"
                >
                  {k}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onSearch}
            disabled={loading}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Buscando…" : "Buscar"}
          </button>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <p className="ml-auto text-sm text-zinc-600">
            Resultados: <span className="font-medium text-zinc-800">{filteredRows.length}</span>
          </p>
        </div>

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
          <div className="grid gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="flex flex-col gap-1 text-sm text-zinc-700">
              <span>Curso</span>
              <input
                value={filterCurso}
                onChange={(e) => setFilterCurso(e.target.value)}
                placeholder="ex: ciência da computação"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              </label>

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
              <span>Instituição</span>
              <input
                value={filterInstituicao}
                onChange={(e) => setFilterInstituicao(e.target.value)}
                placeholder="ex: UFABC"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              </label>

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
              <span>Campus</span>
              <input
                value={filterCampus}
                onChange={(e) => setFilterCampus(e.target.value)}
                placeholder="ex: santo andré"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              </label>

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
              <span>Município</span>
              <input
                value={filterMunicipio}
                onChange={(e) => setFilterMunicipio(e.target.value)}
                placeholder="ex: são paulo"
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              />
              </label>

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
              <span>UF</span>
              <select
                value={filterUf}
                onChange={(e) => setFilterUf(e.target.value)}
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value="">Todas</option>
                {ufs.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
              </label>

            </div>

            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
              <div className="flex flex-col gap-1 text-sm text-zinc-700 lg:col-span-7">
                <span>Turno</span>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-zinc-300 bg-white px-3 py-2 sm:grid-cols-4">
                  {["Matutino", "Vespertino", "Noturno", "Integral"].map((turno) => (
                    <label key={turno} className="inline-flex select-none items-center gap-2">
                      <input
                        type="checkbox"
                        checked={filterTurnos.includes(turno)}
                        onChange={(e) =>
                          setFilterTurnos((prev) =>
                            e.target.checked
                              ? [...prev, turno]
                              : prev.filter((t) => t !== turno),
                          )
                        }
                      />
                      {turno}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 text-sm text-zinc-700 lg:col-span-5">
                <span>Grau</span>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-zinc-300 bg-white px-3 py-2">
                  {["Bacharelado", "Tecnológico"].map((grau) => (
                    <label key={grau} className="inline-flex select-none items-center gap-2">
                      <input
                        type="checkbox"
                        checked={filterGraus.includes(grau)}
                        onChange={(e) =>
                          setFilterGraus((prev) =>
                            e.target.checked
                              ? [...prev, grau]
                              : prev.filter((g) => g !== grau),
                          )
                        }
                      />
                      {grau}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-4">
                <label className="flex flex-col gap-1 text-sm text-zinc-700">
                  <span>Ordenar por</span>
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (
                        v === "nota" ||
                        v === "vagas" ||
                        v === "ampla" ||
                        v === "corte" ||
                        v === "diff"
                      ) {
                        setSortBy(v);
                      }
                    }}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                  >
                    <option value="nota">Nota</option>
                    <option value="diff">Diferença (Nota - Corte)</option>
                    <option value="corte">Nota de corte</option>
                    <option value="vagas">Vagas</option>
                    <option value="ampla">Ampla</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-sm text-zinc-700">
                  <span>Direção</span>
                  <select
                    value={sortDir}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "asc" || v === "desc") {
                        setSortDir(v);
                      }
                    }}
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                  >
                    <option value="desc">Maior → Menor</option>
                    <option value="asc">Menor → Maior</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-1 text-sm text-zinc-700 lg:col-span-3">
                <span>Resultado</span>
                <label className="inline-flex h-[42px] w-full select-none items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-2">
                  <input
                    type="checkbox"
                    checked={filterOnlyApproved}
                    onChange={(e) => setFilterOnlyApproved(e.target.checked)}
                  />
                  Somente aprovados
                </label>
              </div>

              <div className="flex self-end lg:col-span-1 lg:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setFilterCurso("");
                    setFilterInstituicao("");
                    setFilterCampus("");
                    setFilterMunicipio("");
                    setFilterUf("");
                    setFilterTurnos([]);
                    setFilterGraus([]);
                    setFilterOnlyApproved(false);
                    setSortBy("nota");
                    setSortDir("desc");
                  }}
                  className="h-[42px] w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-800 hover:bg-zinc-50 lg:w-auto"
                  title="Limpar filtros"
                >
                  Limpar Filtros
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-600">
              <tr>
                <th className="px-4 py-3">Curso</th>
                <th className="px-4 py-3">Instituição</th>
                <th className="px-4 py-3">Campus</th>
                <th className="px-4 py-3">UF</th>
                <th className="px-4 py-3">Turno</th>
                <th className="px-4 py-3">Vagas</th>
                <th className="px-4 py-3">Ampla</th>
                <th className="px-4 py-3">Corte (AC)</th>
                <th className="px-4 py-3">Nota</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.co_oferta} className="border-t border-zinc-100">
                  <td className="px-4 py-3">
                    <div className="font-medium text-zinc-900">{r.curso}</div>
                    <div className="text-xs text-zinc-500">{r.grau}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.sigla}</div>
                    <div className="text-xs text-zinc-500">{r.instituicao}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{r.campus}</div>
                    <div className="text-xs text-zinc-500">{r.municipio}</div>
                  </td>
                  <td className="px-4 py-3 font-medium">{r.uf}</td>
                  <td className="px-4 py-3">{r.turno}</td>
                  <td className="px-4 py-3">{r.vagas_total}</td>
                  <td className="px-4 py-3">
                    {r.vagas_ampla === null ? "—" : r.vagas_ampla}
                  </td>
                  <td className="px-4 py-3">
                    {r.nota_corte_ampla === null ? (
                      "—"
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span className="font-medium">
                          {r.nota_corte_ampla.toFixed(2)}
                        </span>
                        {r.nota_ponderada === null ? null : r.nota_ponderada >= r.nota_corte_ampla ? (
                          <span
                            className="font-semibold text-emerald-700"
                            title="Sua nota ponderada está acima da nota de corte"
                          >
                            ↑
                          </span>
                        ) : (
                          <span
                            className="font-semibold text-red-700"
                            title="Sua nota ponderada está abaixo da nota de corte"
                          >
                            ↓
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {r.nota_ponderada === null ? (
                      "—"
                    ) : (
                      (() => {
                        const pesosSum =
                          r.pesos.cn +
                          r.pesos.ch +
                          r.pesos.l +
                          r.pesos.m +
                          r.pesos.r;
                        const missingPesos = !(pesosSum > 0);

                        return (
                      <span className="inline-flex items-center gap-2">
                        <span>{r.nota_ponderada.toFixed(2)}</span>
                        {missingPesos ? (
                          <span
                            className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800"
                            title="Este curso não informou pesos do ENEM na oferta. A nota exibida pode não representar a ponderação real do curso."
                          >
                            pesos n/d
                          </span>
                        ) : null}
                        <span className="relative inline-flex items-center">
                          <span
                            className="group inline-flex h-5 w-5 cursor-help select-none items-center justify-center rounded-full border border-zinc-300 bg-white text-[11px] font-semibold leading-none text-zinc-700"
                            aria-label="Ver pesos do curso"
                            role="img"
                          >
                            i
                            <span className="pointer-events-none absolute right-0 top-full z-20 mt-2 w-80 rounded-md border border-zinc-200 bg-white p-3 text-xs font-normal text-zinc-700 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                              <div className="font-medium text-zinc-900">
                                Pesos do curso
                              </div>
                              <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
                                <div>
                                  CN: <span className="font-medium">{r.pesos.cn}</span>
                                </div>
                                <div>
                                  CH: <span className="font-medium">{r.pesos.ch}</span>
                                </div>
                                <div>
                                  Linguagens: <span className="font-medium">{r.pesos.l}</span>
                                </div>
                                <div>
                                  Matemática: <span className="font-medium">{r.pesos.m}</span>
                                </div>
                                <div>
                                  Redação: <span className="font-medium">{r.pesos.r}</span>
                                </div>
                              </div>
                              <div className="mt-2 text-zinc-600">
                                Nota ponderada = Σ(nota×peso) / Σ(pesos)
                              </div>
                            </span>
                          </span>
                        </span>
                      </span>
                        );
                      })()
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-zinc-500"
                  >
                    Nenhum resultado ainda. Selecione filtros e clique em “Buscar”.
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-sm text-zinc-500"
                  >
                    Nenhum resultado com os filtros atuais da tabela.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
