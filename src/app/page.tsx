"use client";

import { useMemo, useState } from "react";
import type { EnemScores, SearchResultRow } from "@/lib/sisu";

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
];

function numOrZero(v: string): number {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export default function Home() {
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

  const [limit, setLimit] = useState(200);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<SearchResultRow[]>([]);

  const keywordsText = useMemo(() => keywords.join(" | "), [keywords]);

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
    } catch (e: any) {
      setError(e?.message ?? "Unexpected error");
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
          <h1 className="text-3xl font-semibold tracking-tight">
            SISU — filtros + nota ponderada
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Selecione estados, palavras-chave e suas notas do ENEM. Ao buscar,
            montamos uma tabela com vagas e nota ponderada pelos pesos do curso.
          </p>
        </header>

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
                  ["CN", "cn"],
                  ["CH", "ch"],
                  ["L", "l"],
                  ["M", "m"],
                  ["R", "r"],
                ] as const
              ).map(([label, key]) => (
                <label
                  key={key}
                  className="flex flex-col gap-1 text-sm text-zinc-700"
                >
                  <span>{label}</span>
                  <input
                    value={enem[key]}
                    onChange={(e) =>
                      setEnem((prev) => ({
                        ...prev,
                        [key]: numOrZero(e.target.value),
                      }))
                    }
                    className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900"
                    inputMode="decimal"
                  />
                </label>
              ))}

              <label className="flex flex-col gap-1 text-sm text-zinc-700">
                <span>Limite de resultados</span>
                <input
                  value={limit}
                  onChange={(e) => setLimit(Math.max(1, Math.floor(numOrZero(e.target.value))))}
                  className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-900"
                  inputMode="numeric"
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Palavras-chave (incluir)</h2>
            <p className="mt-1 text-xs text-zinc-500">
              O default fica no front (você pode editar). O BFF sempre recebe a
              lista.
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

            <div className="mt-4 rounded-md bg-zinc-50 p-3 text-xs text-zinc-600">
              <span className="font-medium text-zinc-700">Resumo:</span> {keywordsText}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-medium">Palavras-chave (excluir)</h2>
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
            Resultados: <span className="font-medium text-zinc-800">{rows.length}</span>
          </p>
        </div>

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
                <th className="px-4 py-3">Nota</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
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
                  <td className="px-4 py-3 font-medium">
                    {r.nota_ponderada === null ? "—" : r.nota_ponderada.toFixed(2)}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-zinc-500"
                  >
                    Nenhum resultado ainda. Selecione filtros e clique em “Buscar”.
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
