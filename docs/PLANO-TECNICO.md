# Plano técnico, SISU 2027

Escrito em 28/11/2026. Este PR só adiciona este arquivo. Não muda a busca, a tela nem os dados.

O site continua de graça. A meta é estar no ar em 10/01/2027, antes do resultado do Enem em 18/01/2027. A entrada principal é um chat, por causa do marketing. Quem calcula nota, corte e chance é código determinístico. O modelo só ajuda a ler a frase do aluno.

Recomendação de leitura da frase: Jev (`jev-1.14.0`) para os campos fechados, regex para as 5 notas, busca fuzzy no catálogo para curso e instituição, e uma frase montada por template em volta da lista. O AI SDK com um modelo pequeno fica de reserva, e só entra quando a confiança é baixa. O formulário funciona com os dois desligados. A comparação e os números estão na seção 7.

## 1. Decisões já tomadas

Estas decisões substituem o que o plano de produto sugeria de diferente.

- O site é grátis. Sem Pix, sem plano pago, sem login.
- Renda prevista: AdSense e link de afiliado de cursinho. O AdSense ainda não foi aprovado. O pedido sai depois do lançamento, com privacidade, termos e contato no ar.
- O chat é a porta de entrada. Ele existe para a pessoa escrever do jeito que fala.
- Nota ponderada, busca, cenários de -30 e +30 e chance rodam em código. Nenhum modelo faz essa conta e nenhum modelo inventa corte.
- Também existe um formulário completo, que não chama modelo nenhum.
- Os relatórios oficiais de 2019/1 a 2025 e um snapshot da API atual já foram baixados fora do repo. O ETL lê essa pasta. Os XLSX não entram no git.
- O MVP de começo de janeiro tem simulador (5 notas, pesos, chance, -30/+30), cotas, visual bom no celular, página por curso e páginas legais (privacidade, termos, LGPD).

O plano de produto, de 28/11, pedia Pix de R$ 9,90 e um MVP em 20/12. Aqui a gente segue o que o Artur fechou: grátis, e no ar em 10/01.

## 2. O que o site é hoje

Repo `ArturCassu/sisu`, branch `main` em `6e8804e` ("deploy"). Demo: https://sisu-nine.vercel.app. Next.js 16.1.2, React 19, Tailwind 4. Sem banco, sem SDK de IA, sem teste automatizado.

O que já funciona e a gente reaproveita:

- `computeWeightedScore` em `src/lib/sisu.ts` já faz a média ponderada do MEC: soma de nota vezes peso, dividido pela soma dos pesos. A fórmula fica. Os pesos vêm de `nu_peso_cn`, `nu_peso_ch`, `nu_peso_l`, `nu_peso_m`, `nu_peso_r`.
- As notas ficam no `localStorage` (`sisu:enem`). Continuam no navegador.
- `AdSlot` existe e está comentado na home. A meta `google-adsense-account` com `ca-pub-2473296291210864` já está no `layout.tsx`. O script de anúncio continua desligado até a aprovação.
- O botão de apoio e o mailto `artur.cdj@gmail.com` estão atrás de `NEXT_PUBLIC_ENABLE_FEEDBACK`.

O que sai do caminho do usuário:

- `POST /api/search` fala com `https://sisu-api.sisu.mec.gov.br/api/v1` a cada busca. Para cada UF pega as instituições, para cada instituição as ofertas, para cada oferta as modalidades. Cache de 10 minutos na memória da função, que morre no cold start. Um teste do plano de produto, RJ mais COMPUTACAO, levou 1,7 s. A API não é documentada, o CloudFront responde 403 sem cara de navegador, e o conteúdo some quando o SISU 2027 abrir.
- A home é um formulário client-side. Palavras-chave padrão são todas de TI, UF padrão é SP, notas padrão são 650. `lang="en"`, título "Busca Faculdades Sisu", uma página só, sem SEO.
- Só existe ampla concorrência. A setinha compara a nota ponderada com o corte da ampla. Não há cotas, histórico nem chance.

Os helpers de fetch da API do MEC saem da rota do usuário e ficam só no script de snapshot de 2027.

## 3. Arquitetura

```mermaid
flowchart TD
  fala[Fala do aluno]
  form[Formulario]
  fala --> regex[Regex das 5 notas]
  fala --> jev[Jev: UF, cota, turno, grau, area, fora de assunto]
  fala --> fuzzy[Fuzzy de curso e instituicao no catalogo]
  regex --> params[SearchParams]
  jev --> params
  fuzzy --> params
  params --> gate{Confianca baixa?}
  gate -->|sim, e o Jev respondeu| llm[LLM pequeno: so preenche o schema]
  gate -->|nao| busca[Busca, nota e chance em codigo]
  llm --> busca
  form --> busca
  busca --> cards[Cards e frase template]
```

Dois caminhos chegam na mesma função `buscar(params)`:

1. Chat. Interpreta a frase, monta um `SearchParams`, busca, devolve cards e uma frase pronta.
2. Formulário. O aluno preenche os mesmos campos. Nenhuma chamada de modelo.

`buscar` lê o catálogo local. Não chama o MEC. A chance é função pura de nota ponderada e da série histórica daquela modalidade.

Quando o aluno mexe no cenário (-30, notas dele, +30), o navegador recalcula com as mesmas funções (`src/lib/nota.ts` e `src/lib/chance.ts`). Os cards já trazem os pesos e a série curta de cortes. Não tem segunda ida ao servidor e não tem modelo nessa hora.

Arquivos previstos, nos PRs seguintes:

- `scripts/etl/`, roda na máquina, com a pasta dos XLSX em `SISU_RAW_DIR`
- `data/catalogo.json`, gerado, commitado se couber no limite da seção 4
- `data/modalidades.json`, o mapa de código do MEC para os grupos da interface, escrito à mão uma vez
- `src/lib/nota.ts`, `src/lib/chance.ts`, `src/lib/buscar.ts`
- `src/lib/parse/scores.ts`, `fuzzy.ts`, `jev.ts`, `llm.ts`, `template.ts`, `interpretar.ts`
- `src/app/api/busca/route.ts` e `src/app/api/chat/route.ts`
- `src/app/curso/[slug]/page.tsx`
- `src/app/privacidade`, `termos`, `sobre`, `contato`
- `fixtures/frases.json`, umas 30 frases com o `SearchParams` esperado

O `.gitignore` ganha `data/raw/` e `*.xlsx`. Se algum arquivo tiver coluna `NU_CPF`, `CPF`, `NO_INSCRITO` ou `NOME_INSCRITO`, o ETL para. Microdado de candidato não entra, mesmo que esteja na pasta.

## 4. Dados e ETL

### De onde vem cada coisa

| Peça | Arquivo | Colunas que importam |
|---|---|---|
| Pesos, vagas, identidade do curso | Relatório "Vagas ofertadas", 2019/1 a 2025 | `PESO_CIENCIAS_NATUREZA`, `PESO_CIENCIAS_HUMANAS`, `PESO_LINGUAGENS`, `PESO_MATEMATICA`, `PESO_REDACAO`, mais IES, curso, campus, grau, turno, vagas |
| Corte, inscritos, modalidade | Relatório "Inscrições e notas de corte" | `NU_NOTACORTE`, `QT_INSCRICAO`, `TP_MOD_CONCORRENCIA`, e a descrição da modalidade quando existir |
| Edição 2026 | Snapshot da API, já baixado | O formato de `src/lib/sisu.ts`: `nu_peso_*`, `nu_nota_corte`, `co_oferta`, `co_curso`, `dt_nota_corte` |
| Edição 2027, quando abrir | A mesma API, um snapshot por dia | Corte parcial, pesos e vagas novos |

O nome da coluna muda de edição para edição. O dado aberto de anos antigos usa `NU_PESO_CN` ou `PESO_CN` no lugar de `PESO_CIENCIAS_NATUREZA`, e `CODIGO_IES` no lugar de `CO_IES`. O ETL tem um mapa de apelidos por edição. A primeira execução imprime as colunas que sobraram sem apelido e para, em vez de gravar peso zero calado.

Chave da oferta, estável entre anos. `co_oferta` da API muda todo ano e não serve de chave.

```text
offer_key = hash(
  CO_IES,
  CO_IES_CURSO,
  normaliza(campus),
  normaliza(grau),
  normaliza(turno)
)
```

`normaliza` tira acento, põe maiúscula, junta espaço e remove um "CAMPUS" solto no começo do nome.

A modalidade não entra nessa chave. Ela é outra dimensão: a oferta carrega os pesos, e cada linha de corte é oferta + edição + modalidade. Se, num arquivo, os pesos mudarem entre modalidades da mesma oferta, o peso fica na linha da modalidade e o relatório do ETL avisa. Se forem iguais, ficam uma vez só na oferta.

Join do corte com a vaga: `CO_IES + CO_IES_CURSO + campus + grau + turno`, e a modalidade só no lado do corte. Linha sem par vai para uma lista de quarentena no relatório do ETL, com a porcentagem de linhas casadas. A gente olha essa porcentagem antes de publicar o catálogo.

O snapshot de 2026 não tem `CO_IES_CURSO`. Ele tem `co_ies` e `co_curso`. O casamento com o histórico é por `co_ies` + nome do curso normalizado + campus + grau + turno. O que não casar fica na quarentena, com `co_oferta` do lado, para a gente decidir na mão os cursos grandes (medicina, direito, computação nas federais). A data do corte é a `dt_nota_corte` de cada linha, não uma data fixa. O plano de produto viu corte com data 20/06/2026. Junho é depois da inscrição de janeiro, então o ETL marca 2026 como `final_aparente` e a página cita a fonte ("snapshot da API, sem XLSX oficial ainda"). Se o XLSX de 2026 aparecer, ele substitui o snapshot.

### Modalidades

O primeiro passo do ETL lista os pares distintos de `TP_MOD_CONCORRENCIA` e a descrição, por edição. A gente grava o mapa em `data/modalidades.json`. Não vale chutar o código numérico da memória, porque ele não é estável entre anos.

Grupos da interface, e do chat:

- `ampla`
- `escola_publica`
- `baixa_renda`
- `ppi` (pretos, pardos e indígenas)
- `pcd`
- `quilombola`

Uma modalidade do MEC pode ter várias etiquetas. "Escola pública, renda até 1 salário, PPI" recebe as três. O filtro é por etiqueta: pedir PPI devolve toda modalidade que tem a etiqueta PPI. Se a pessoa não disse cota, o padrão é ampla, e a frase diz isso.

As descrições que a gente espera encontrar, para conferir o mapa, são as da Lei 12.711 e das atualizações (renda até 1 salário mínimo, independente de renda, PPI, PcD, quilombola, e as combinações). O mapa é dado, revisado no PR do ETL.

### Tamanho e onde mora

Conta de guardanapo, para decidir com o arquivo real na primeira semana de ETL. Algo como 12 edições (2019/1 e 2019/2 até 2023/2, mais 2024, 2025 e o snapshot 2026), na ordem de 6 a 8 mil ofertas por edição, vezes as modalidades da lei de cotas. Dá centenas de milhares de linhas de corte. Em JSON ingênuo isso passa de dezenas de MB. Compacto, com nota em centésimos e a série pendurada na oferta, a estimativa fica na faixa de alguns MB.

Regra:

- Se `catalogo.json` gzipado tiver até 8 MB, ele é o banco. Entra no repo, a função carrega uma vez por instância, a busca é em memória. Sem Postgres no MVP. SEO gera as páginas no build a partir desse arquivo.
- Se passar de 8 MB, sobe para Postgres no free tier (Supabase ou Neon), com o driver serverless. As páginas de curso saem de uma query no build. O free tier desses dois dorme ou demora no primeiro acesso, então ele só entra se o arquivo não couber.

A aposta, antes de medir, é que cabe no JSON. O PR do ETL traz o tamanho real e a porcentagem de join. A decisão se fecha ali, com o número, não aqui.

Nota mínima por área e média mínima, se a coluna existir (`NOTA_MINIMA_*`, `MEDIA_MINIMA`), ficam guardadas. Abaixo do mínimo, o card avisa "abaixo da nota mínima desta edição" e mesmo assim mostra a nota ponderada.

Bônus (`NU_PERCENTUAL_BONUS` ou equivalente): guarda o número e mostra "este curso teve bônus de X% nesta edição, a nota exibida não aplica o bônus". Aplicar bônus no MVP é fácil de errar, porque a regra é do curso. Fica de fora.

### SISU 2027 ao vivo

Quando a inscrição abrir, a API atual é sobrescrita. O histórico que a gente já gravou não se mexe.

Um cron na Vercel, uma vez por dia, com `CRON_SECRET`, roda o mesmo cliente de `src/lib/sisu.ts` (User-Agent e Origin de navegador, concorrência baixa, uma instituição de cada vez). Ele grava um snapshot datado: ofertas, pesos, vagas e corte parcial de cada modalidade.

O snapshot do dia vai para um Blob da Vercel, arquivo pequeno, lido pelo servidor e mesclado por cima do catálogo do build. Assim não precisa de deploy para atualizar o corte. Se o Blob não estiver disponível naquela semana, o plano B da janela de 5 dias é commitar `data/parcial-2027/AAAA-MM-DD.json`. Os dois formatos são o mesmo JSON.

Se o CloudFront devolver 403, o cron mantém o snapshot do dia anterior e a interface mostra a data. A busca do aluno nunca espera a API do MEC.

O corte parcial entra na tela com rótulo "corte parcial de DD/MM". Ele não entra na série que calcula a chance. No primeiro dia de inscrição o corte parcial é baixo, porque pouca gente se inscreveu. Usar esse número como se fosse o corte final deixaria todo mundo "muito alta".

Quando o MEC publicar o XLSX de vagas e o de notas de corte de 2027, o ETL troca o parcial pelo final e a série passa a valer para a chance.

Os pesos da nota exibida são os da edição em que a pessoa vai concorrer. Enquanto 2027 não existir, são os da edição mais nova do catálogo, e a página diz "pesos da última edição publicada". Corte antigo fica como foi publicado. A gente não recalcula corte velho com peso novo. Se o peso mudou de um ano para o outro, a página do curso diz isso.

## 5. Modelo do catálogo

Uma oferta:

```ts
type Oferta = {
  offerKey: string;
  slug: string;
  coIes: string;
  sigla: string;
  ies: string;
  coIesCurso: string | null;
  curso: string;
  campus: string;
  municipio: string;
  uf: string;
  grau: "bacharelado" | "licenciatura" | "tecnologico" | "outro";
  turno: "matutino" | "vespertino" | "noturno" | "integral" | "ead" | "outro";
  area: string | null;
  pesosPorEdicao: Record<string, Pesos>;
  cortes: Corte[];
};

type Pesos = { cn: number; ch: number; l: number; m: number; r: number };

type Corte = {
  edicao: string;
  modalidadeCodigo: string;
  etiquetas: Array<
    "ampla" | "escola_publica" | "baixa_renda" | "ppi" | "pcd" | "quilombola"
  >;
  notaCorte: number | null;
  inscritos: number | null;
  vagas: number | null;
  fonte: "xlsx" | "snapshot_api" | "parcial_2027";
  dataReferencia: string | null;
  final: boolean;
};
```

`slug` é `curso-sigla-campus-turno`, com um sufixo curto se colidir. Edição é string (`"2019/1"`, `"2024"`, `"2025"`, `"2026"`), porque nem todo ano tem semestre.

`SearchParams`, o objeto que o chat e o formulário produzem, e o único objeto que `buscar` aceita:

```ts
const ufs = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;

const searchParamsSchema = z.object({
  curso: z.string().nullable(),
  instituicao: z.string().nullable(),
  cidade: z.string().nullable(),
  uf: z.enum(ufs).nullable(),
  turno: z.enum(["matutino", "vespertino", "noturno", "integral", "ead"]).nullable(),
  grau: z.enum(["bacharelado", "licenciatura", "tecnologico"]).nullable(),
  modalidade: z.enum(["ampla", "escola_publica", "baixa_renda", "ppi", "pcd", "quilombola"]).nullable(),
  notas: z.object({
    cn: z.number().min(0).max(1000).nullable(),
    ch: z.number().min(0).max(1000).nullable(),
    l: z.number().min(0).max(1000).nullable(),
    m: z.number().min(0).max(1000).nullable(),
    r: z.number().min(0).max(1000).nullable(),
  }),
});
```

Não existe campo de corte nesse schema. Modelo nenhum tem onde escrever um corte.

## 6. Chance

A nota do aluno, para a edição corrente da oferta:

```text
nota = (cn*p.cn + ch*p.ch + l*p.l + m*p.m + r*p.r) / (p.cn + p.ch + p.l + p.m + p.r)
```

Soma de pesos zero ou peso ausente: nota nula, chance nula, o card diz "pesos não publicados". É o mesmo caso que a tela de hoje marca como "pesos n/d".

A série da chance usa só corte com `final: true` da modalidade filtrada. Um ano só com parcial vira `sem_historico`.

```text
ultimo = corte do ano mais recente
mediana = mediana da série
piso = menor corte
teto = maior corte
banda = max(10, desvio padrão amostral, com divisor n-1)
```

Com uma edição só, `banda = 15` e o texto diz "baseado em 1 edição". A banda mínima de 10 evita que um curso estável há anos trate 2 pontos como certeza.

A classificação olha de cima para baixo e fica na primeira que servir:

1. `muito_alta`: nota >= max(teto, ultimo) + banda
2. `alta`: nota >= ultimo e nota >= mediana
3. `na_disputa`: nota >= min(piso, ultimo) - banda
4. `baixa`: nota >= min(piso, ultimo) - 2 * banda
5. `muito_baixa`: o resto
6. `sem_historico`: nenhum corte final nessa modalidade

Exemplo inventado, para travar a conta no teste. Não é corte de curso nenhum. Série 780, 790, 800, 802.

- Média 793. Desvio amostral cerca de 10,13. Banda 10,13.
- Mediana 795. Último 802. Piso 780. Teto 802.
- Muito alta a partir de 812,13.
- Alta de 802 até 812,12.
- Na disputa de 769,87 até 801,99.
- Baixa de 759,74 até 769,86.
- Muito baixa abaixo de 759,74.

Um curso cravado em 650 todos os anos tem desvio 0, banda 10. Muito alta a partir de 660, alta a partir de 650, na disputa a partir de 640, baixa a partir de 630.

O card mostra o nível, a margem em pontos (nota menos o último corte), os anos usados e a frase "Estimativa a partir dos cortes finais desses anos. Não é garantia de aprovação." Não mostra porcentagem.

Cenário -30 e +30: soma o delta em cada uma das 5 notas, trava em 0 e em 1000, e refaz a média ponderada. Se nenhuma nota esbarrar no 1000 ou no 0, a média anda exatamente 30, porque o delta sai para fora dos pesos. Com redação 980, +30 vira 1000, e o ganho é menor que 30. O código sempre recalcula. Os três níveis aparecem no card.

Corte parcial, quando existir, aparece ao lado, com a data, e a legenda diz que a chance usou só os finais.

## 7. Ler a frase

### 7.1 Caminho que a gente vai construir: Jev mais código

Uma chamada, `POST https://api.typesafe.ai/v1/systemone`, modelo pinado `jev-1.14.0` (não usar o alias `jev-latest`, porque o alias muda de versão e a confiança calibrada aqui pode deixar de valer). Chave `TYPESAFE_API_KEY` só no servidor. SDK `@typesafe-ai/sdk`.

O Jev devolve decisão tipada. Os tipos que a gente usa são `choice` (uma opção, com `probabilities` e `confidence`), `score` (a gente não usa no MVP) e `noul` (probabilidade de sim, de 0 a 1, sem confidence separado). A API não devolve texto corrido. Preço publicado em 28/11/2026: US$ 0,042 por milhão de tokens de entrada. Token de saída não é cobrado. Contexto padrão de 64 mil tokens por request. Um `choice` aceita no máximo 255 opções, então curso e instituição, que são milhares, não são pergunta de choice.

A doc de jaggedness diz que contar, fazer conta e comparar data são pouco confiáveis, e que `score` não serve para interpolar um número exato entre dois níveis. Por isso as 5 notas não passam pelo Jev. O padrão é o do cookbook de valor pré-parseado: regex acha o número, o código copia o número, o modelo não redige dígito.

O que o Jev responde, tudo na mesma chamada. O estado é a fala do aluno, ou um objeto `{ filtrosAtuais, fala }` quando já existe uma busca na tela.

Para cada campo fechado, duas perguntas. Um `choice` sempre escolhe alguma opção, mesmo quando a frase não falou daquilo. A doc recomenda um `noul` companheiro ("a frase menciona isso?") e o código só aceita o choice quando o noul concorda. Não colocamos uma opção "nenhum" dentro do choice, porque ela compete com as opções de verdade.

| Pergunta | Tipo | Opções |
|---|---|---|
| A frase pede busca de curso no SISU ou estimativa com nota do Enem | noul | sim ou não |
| A frase cita uma UF | noul, e um choice com as 27 siglas | AC ... TO |
| A frase cita cota | noul, e um choice | ampla, escola_publica, baixa_renda, ppi, pcd, quilombola |
| A frase cita turno | noul, e um choice | matutino, vespertino, noturno, integral, ead |
| A frase cita grau | noul, e um choice | bacharelado, licenciatura, tecnologico |
| A frase cita uma área de curso | noul, e um choice | umas 15 áreas: medicina, enfermagem, direito, computacao, engenharia, e o resto da lista curta |

Limiares iniciais, para afinar na fixture, não para tratar como lei:

- Noul de "é sobre SISU" abaixo de 0,35: recusa com o template, sem busca.
- Noul companheiro abaixo de 0,40: o campo fica nulo. O choice é ignorado.
- Noul companheiro a partir de 0,70 e confidence do choice a partir de 0,75: aceita o campo.
- No meio: o campo fica nulo e, se a frase parece ter tentado dizer aquilo, cai no fallback da seção 7.2.

As 5 notas, em `src/lib/parse/scores.ts`, nesta ordem:

1. "780 em tudo", "média 780", "todas 780": preenche as cinco.
2. Rótulo colado no número, até umas 4 palavras de distância: linguagens, humanas, natureza, matemática, redação, e as abreviações óbvias (mat, red, cn, ch, ling).
3. "780 em matemática e 700 no resto": a área citada fica 780, as outras ficam 700.
4. Número fora de 0 a 1000 é descartado. Número de 0 a 100 não é multiplicado por 10. A frase pede confirmação ("vi 78 em matemática, a nota vai até 1000").
5. Número por extenso ("novecentos e vinte") não é interpretado pela regex. A presença dessas palavras marca a frase para o fallback. Sem fallback, o template pede os dígitos.

Curso e instituição, em código, no catálogo:

- Sigla é token inteiro contra a lista de siglas (`UFRJ`, `USP`, `CEFET`, `IFSP`). Sigla exata ganha de nome parecido.
- Apelidos curtos, numa tabela pequena: "federal do rio" para UFRJ, "federal fluminense" para UFF, "sampa" para a cidade, "rio" como estado quando a frase diz "no rio" ou "do rio". "No rio" não vira cidade Rio de Janeiro se o Jev já fechou UF RJ. O token é consumido pela UF.
- O resto é nome normalizado (sem acento, maiúscula). Ordem do ranking: nome igual, nome que começa com a busca, interseção de tokens. "Medicina" sozinho não pode cair em "medicina veterinária". Qualificador a mais (veterinária, do trabalho) só passa se a pessoa escreveu esse qualificador.
- A área que o Jev devolveu só aumenta a pontuação. Com o noul de área baixo, o fuzzy roda sem esse empurrão.
- Dois primeiros lugares quase empatados e de cursos diferentes: não escolhe. A frase pergunta qual dos dois.

Conversa seguinte: o navegador manda os filtros que já estão na tela junto com a fala nova. "E em Niterói?" só preenche cidade. O resto fica. Campo só é sobrescrito quando o noul companheiro dessa fala diz que ela falou daquilo.

A frase que o aluno lê é template. Exemplo:

```text
Com 780 em todas as áreas, cota de escola pública, achei 8 cursos de Medicina no RJ.

1. Medicina na UFRJ, Cidade Universitária (integral)
   Sua nota: 780,00. Corte 2025: 812,40. Margem: -32,40.
   Chance: na disputa. Com -30: baixa. Com +30: alta.
   Cortes finais usados: 2022, 2023, 2024, 2025.

Estimativa a partir desses cortes. Não é garantia de aprovação.
```

Os números e o nível desse bloco são ilustração de formato. A conta de verdade é a da seção 6. O template só imprime número que está nas notas interpretadas ou nas linhas que `buscar` devolveu. Um teste varre a string e falha se aparecer um número estranho.

Fora de assunto, noul baixo:

```text
Aqui eu só busco curso do SISU a partir das suas notas.
Manda o curso, a cidade ou a UF, e as 5 notas. Ou usa o formulário.
```

Lista vazia:

```text
Não achei curso com esses filtros. Tenta o nome completo ou tira a cidade.
```

Pedido de exemplo para a fixture de 30 frases:

| Fala | Resultado esperado |
|---|---|
| "quero medicina no rio, cota de escola pública, integral, 780 em tudo" | UF RJ, modalidade escola_publica, turno integral, cinco notas 780, curso medicina. "Rio" não vira cidade. |
| "ciência da computação na UFRJ, noturno, linguagens 640, humanas 700, natureza 680, matemática 790, redação 880" | Sigla UFRJ, UF RJ inferida da sigla se ela for única, turno noturno, as cinco notas nos campos certos. |
| "escreve minha redação do enem" | Recusa, sem busca. |
| "minha redação foi novecentos e vinte e o resto uns 700, direito em SP" | Regex não fecha a redação. Cai no fallback. O schema esperado é redação 920, o resto 700, curso direito, UF SP. |
| "e em Niterói?", com medicina, RJ e 780 já na tela | Cidade Niterói, o resto igual. |

Portão dessa fixture: se mais de 6 das 30 precisarem do fallback, ou se mais de 2 continuarem erradas depois do fallback, a gente para e conserta apelido e regex antes de construir a UI em cima.

### 7.2 Reserva: AI SDK e um modelo pequeno

Entra só nos casos de confiança baixa da seção 7.1: noul de assunto entre 0,35 e 0,65, campo que a frase parece ter dito (noul companheiro >= 0,55) com confidence do choice abaixo de 0,75, número por extenso, ou fuzzy empatado.

Não entra quando o Jev deu timeout, 429 ou 5xx. Aí a resposta é o formulário, na hora. Esperar um segundo fornecedor no meio de uma queda deixa o aluno olhando para spinner na semana que importa.

A chamada usa o AI SDK v6: `generateText` com `Output.object({ schema })`. `generateObject` está depreciado nessa versão. Modelo `google/gemini-2.5-flash-lite` pelo AI Gateway, que cobra o preço de lista sem markup. Preço publicado em 28/11/2026: US$ 0,10 por milhão de tokens de entrada e US$ 0,40 por milhão na saída. O `gpt-4.1-nano` tem o mesmo preço e serve de segunda tentativa se o lite devolver JSON inválido. Os dois anunciam structured output.

O flash-lite sabe fazer reasoning. Reasoning conta como token de saída e estoura a conta abaixo. A chamada desliga o thinking (budget 0). Se a versão não deixar desligar, troca para um modelo do mesmo preço sem reasoning.

Uma chamada só, `maxOutputTokens` 300. O schema é o `searchParamsSchema` da seção 5, mais `acao: "buscar" | "perguntar" | "recusar"` e `pergunta: string | null` para quando falta dado. O schema continua sem campo de corte.

Prompt de sistema, curto de propósito:

```text
Você transforma um pedido sobre o SISU num objeto JSON do schema.
Só preencha nota que a pessoa escreveu, em dígito ou por extenso.
Nota vai de 0 a 1000. Não estime nota que ela não deu.
Não invente corte, vaga, peso ou chance. O schema não tem esses campos.
Se o assunto não for busca de curso no SISU, acao = recusar.
Se faltar a nota ou o curso der duas leituras, acao = perguntar e diga o que falta em pergunta.
UF é a sigla de duas letras. Cota é um dos grupos do schema, ou null se ela não falou.
```

O texto que o aluno lê continua sendo o template, também nesse caminho. O modelo pequeno preenche o objeto. Quem fala o resultado é o código. Isso é de propósito: o plano original deixava o modelo redigir uma frase em volta da lista, e essa frase é o lugar onde um corte inventado escapa. O template fecha esse buraco. Se um dia a frase pronta ficar seca demais para o marketing, trocar o último passo por uma redação do modelo é uma função só, e a seção 7.3 mostra o que isso custa. Não é o padrão.

Validação: zod, uma retentativa, depois o formulário com o que já deu para preencher. Nota fora de 0 a 1000 é descartada no servidor de novo, mesmo que o schema tenha passado.

### 7.3 Comparação

Preços conferidos em 28/11/2026. Jev: US$ 0,042 por milhão de tokens de entrada, saída de graça ([models](https://docs.typesafe.ai/models)). Gateway: sem markup ([pricing](https://vercel.com/docs/ai-gateway/pricing)). Flash-lite e gpt-4.1-nano: US$ 0,10 e US$ 0,40 por milhão ([lista de modelos](https://vercel.com/ai-gateway/models)).

Conta do Jev, por conversa. Umas 12 perguntas (6 noul e 6 choice) na mesma chamada. O exemplo oficial de 3 perguntas ficou em 428 tokens de entrada. A nossa, com as 27 UFs e as descrições curtas, deve ficar em torno de 2.000 tokens, e em 4.000 se as descrições crescerem. Saída não é cobrada.

- 2.000 tokens vezes 1.000 conversas = 2 milhões. Vezes US$ 0,042 = US$ 0,08.
- 4.000 tokens: US$ 0,17.

Conta do modelo pequeno no desenho original, em que ele também escreve a frase. Duas chamadas na conversa que busca (ler a frase, depois redigir em volta de umas 8 linhas). Uma chamada quando é recusa ou pergunta. Mistura suposta: 70% busca, 30% o resto.

- Ler: cerca de 900 de entrada e 150 de saída.
- Redigir: cerca de 900 de entrada e 180 de saída.
- 1.000 conversas: cerca de 1,53 milhão de entrada e 267 mil de saída.
- 1,53 vezes US$ 0,10 mais 0,267 vezes US$ 0,40 = US$ 0,26.
- Com retentativa e prompt mais gordo, a faixa honesta é US$ 0,30 a US$ 0,50.
- Com reasoning ligado, na casa de 800 tokens a mais por chamada, passa de US$ 0,80. Por isso o thinking fica desligado.

Conta do desenho recomendado. Todo mundo paga o Jev. Até 15% das conversas pagam uma chamada extra do flash-lite, só o schema, uns 900 de entrada e 200 de saída, cerca de US$ 0,00017 por conversa. 150 conversas acrescentam uns US$ 0,03. Total: US$ 0,11 a US$ 0,20 por 1.000 conversas.

| | Jev mais código | LLM em toda conversa, com frase escrita por ele | Jev primeiro, LLM só na confiança baixa |
|---|---|---|---|
| Custo por 1.000 conversas | US$ 0,08 a 0,17 | US$ 0,30 a 0,50, e mais se o reasoning ligar | US$ 0,11 a 0,20, com o fallback em até 15% |
| Latência | Cerca de 100 ms na chamada, mais o fuzzy local. A doc descreve o Jev como decisão rápida e não publica um percentil nas páginas de modelo e de API lidas em 28/11. Os 100 ms são o número de planejamento. | Duas idas. O gateway lista o gemini-2.5-flash em torno de 0,4 s. O lite não tem o mesmo número nessa tabela. Na prática, 1 a 3 s. | Cerca de 100 ms no caso comum. 1 a 3 s só na frase difícil. |
| Qualidade | UF, cota, turno, grau e fora de assunto cabem bem em choice e noul. Número por extenso e curso mal escrito dependem da regex, do apelido e do fuzzy. | Aguenta frase torta e número por extenso. A frase escrita por ele é o ponto em que um corte inventado aparece, mesmo com schema. | O grosso fica no Jev. A cauda torta vai para o schema do LLM. A frase da tela é sempre o template. |
| Risco de fornecedor | Um fornecedor, primeiro modelo System One, versão 1.14 de 14/10/2026. Fora do AI Gateway. Limite de taxa por organização. 429 e 529 existem. | AI Gateway, mais de um provider no mesmo preço, failover do próprio gateway. | Queda do Jev manda para o formulário. Frase ambígua manda para o LLM. O formulário não depende de nenhum dos dois. |

O pedido tratava o Jev como early access. Na doc, o 1.14 é release oficial desde 14/10/2026, e o alias `jev-preview` aponta para o mesmo modelo. Não há preview separado agora. O risco que fica é o de produto novo, de um fornecedor só, fora do AI Gateway, com limite de taxa por organização.

100 mil conversas em janeiro, no caminho recomendado, ficam entre uns US$ 11 e US$ 20. No caminho do LLM para todo mundo, entre uns US$ 30 e US$ 50. Os dois são baratos perto de um domínio. A escolha não é por causa desses dólares. É porque o Jev não tem como escrever um corte, a conta fica no código, e a resposta volta rápido o bastante para a primeira tela.

O que o Jev faz pior, e a gente aceita com o fallback: "setecentos e oitenta", "a federal do rio" sem apelido na tabela, e duas leituras empatadas de curso. O que o LLM faz pior: uma frase bonita com um número que não está na lista. O teste do template existe para esse segundo caso não ter por onde sair.

### 7.4 Recomendação

Construir o Jev primeiro, com o LLM só na confiança baixa, e o template nos dois casos.

Motivos, em ordem:

1. Bate com a regra do produto. O modelo não calcula e não redige corte. A API do Jev nem devolve texto.
2. Uma chamada curta na primeira tela, em vez de duas.
3. O custo fica na faixa de centavos de dólar por mil conversas, e o orçamento estoura para o formulário, não para uma conta aberta.
4. O risco de ser um produto novo fica contido: modelo pinado, formulário sempre no ar, e um segundo modelo só para a frase que o Jev não fechou.

Antes da semana de 18/01 o Artur olha no console da TypeSafe o limite de tokens por segundo da organização e deixa um crédito pequeno. No AI Gateway, um teto de US$ 20 até 10/01 e US$ 40 em janeiro, com alerta na metade. No nosso lado, um contador compartilhado (Upstash Redis no free tier, ou uma tabela se o catálogo acabar no Postgres): no máximo 20 interpretações por IP por dia, no máximo 5 delas no LLM, e no máximo 2 milhões de tokens de entrada do Jev por dia no site inteiro. IP guardado como hash com sal, sem a frase e sem a nota. Estourou, a tela mostra o formulário. A busca continua.

Cookie sozinho não serve. Cada instância da Vercel tem a própria memória, e apagar cookie zera o limite.

## 8. Formulário

A mesma `buscar` e a mesma chance. Curso com autocomplete no índice magro (slug, nome, sigla, UF, município), UF, cidade, instituição, turno, grau, modalidade, 5 notas. Botão de buscar. Cenários -30 / notas / +30 no cliente.

Fica visível embaixo do chat, com um link "prefere preencher" no topo. Se a chave do Jev não existir, o chat mostra esse formulário e a busca segue. O lançamento não depende da TypeSafe estar de pé.

As notas continuam no `localStorage`, na chave que já existe.

## 9. Interface, SEO, páginas legais

Celular primeiro. A home abre no campo do chat, com resultado em card, não na tabela larga de hoje. Semáforo: muito alta e alta em verde, na disputa em âmbar, baixa e muito baixa em vermelho, sem histórico em cinza. Tipografia grande, uma cor de destaque, skeleton enquanto a busca roda. A tabela atual pode voltar como detalhe no desktop depois do lançamento. Não é parte do MVP.

`lang="pt-BR"`. Título e descrição de verdade. Some o padrão de palavras-chave de TI e o 650 em tudo.

Cada oferta ganha página em `/curso/[slug]`, gerada no build a partir do catálogo. Título no formato "Nota de corte de Medicina na UFRJ, Cidade Universitária". Pesos, tabela de corte por ano e modalidade, vagas, de qual edição veio o número, e um simulador já com o curso escolhido. FAQ curto: como a nota ponderada é calculada, o que o nível de chance significa, fonte MEC, site sem vínculo com o governo. JSON-LD de `FAQPage`. Sem schema que pareça página oficial da universidade.

Uma página por instituição, agrupando as ofertas, entra no mesmo PR se o agrupamento for só um group by. Ela pega busca do tipo "nota de corte UFRJ". Se o build estourar tempo, as páginas de curso ficam e a de instituição sai.

`sitemap.ts`, `robots`, canonical. Rodapé em toda página: "Site não oficial, sem vínculo com o MEC." Sem logo do governo. A fonte de cada número aparece na página do curso.

Páginas legais, no ar antes do pedido do AdSense:

- `/privacidade`, no tom da LGPD. O que fica no navegador (as notas). O que sai do navegador: a frase, que pode conter nota, vai para a TypeSafe na classificação, e para o provedor do AI Gateway só quando o fallback roda. A gente não grava a frase. O hash de IP do limite dura cerca de um dia e meio. A doc da TypeSafe diz que o pedido não entra no treino. ZDR lá é plano enterprise, então a página não promete retenção zero. Cookies de anúncio só existem a partir do dia em que o script do AdSense for ligado.
- `/termos`. A chance é estimativa com base em cortes antigos. Não é vaga garantida, não é o SISU, não é o MEC.
- `/sobre` e `/contato`. O contato usa `artur.cdj@gmail.com`, que já está no código, se o Artur confirmar que é o endereço público.

O texto legal o Artur lê antes de publicar. Isto aqui é o roteiro do que a página tem que cobrir, não o texto final de advogado.

## 10. Dinheiro

AdSense: a meta tag de verificação pode continuar. O `adsbygoogle.js` e o `AdSlot` só entram depois da aprovação, com as quatro páginas no ar. Aprovação de site novo demora, e subdomínio `vercel.app` é um motivo comum de recusa. Se o Artur quiser um `.com.br` (cerca de R$ 40 por ano, no CPF dele), o pedido fica mais forte. O lançamento não espera o domínio nem a aprovação. Janeiro pode passar sem anúncio na página, e o site mesmo assim cumpre o papel.

Afiliado de cursinho: link com `rel="sponsored"` e uma linha dizendo que é divulgação. O programa e a URL o Artur escolhe. O código deixa o componente pronto com a lista vazia. Sem link, o bloco não renderiza.

Fora do lançamento: Pix, premium, doação como meta. O botão de apoio que já existe pode voltar visível, sem ser o plano de renda.

## 11. Custo, resumido

Por 1.000 conversas, no desenho da seção 7.4: cerca de US$ 0,11 a US$ 0,20. O detalhe da conta está na 7.3.

Infra do MVP, se o catálogo couber no JSON: Vercel do jeito que o projeto já está, Blob para o snapshot diário de 2027, Upstash free para o contador, crédito pequeno na TypeSafe e teto no AI Gateway. Postgres free só se o JSON passar de 8 MB gzipado.

## 12. Marcos

O resultado do Enem 2026 sai em 18/01/2027. A inscrição do SISU 2027 ainda não tem data oficial. Em 2026 foi de 19 a 23/01. A previsão corrente é o fim de janeiro, e a gente reconfere o edital em dezembro em gov.br/mec.

| Quando | O que fica pronto |
|---|---|
| 28/11 | Este plano, neste PR. |
| 01/12 a 07/12 | ETL. Mapa de modalidade impresso e revisado. Relatório de join e tamanho do JSON. Decisão JSON ou Postgres com o número na mesa. 2026 casado com o histórico, quarentena dos que não casaram. |
| 08/12 a 14/12 | `nota`, `chance` e `buscar`, com teste. Formulário, cotas, cenários -30/+30. A home nova já não chama o MEC. O chat ainda não existe. |
| 15/12 a 21/12 | Regex, fuzzy, uma chamada Jev, template, fixture de 30 frases. Fallback do LLM atrás da mesma função, com o teto de uso. Chave da TypeSafe e teto do AI Gateway criados pelo Artur. |
| 22/12 a 28/12 | Visual do celular: chat, cards, semáforo. Semana de feriado, só interface. |
| 29/12 a 04/01 | Páginas de curso, sitemap, sobre, privacidade, termos, contato, `lang="pt-BR"`, rodapé de site não oficial. |
| 05/01 a 09/01 | Passar o fluxo no celular. Corrigir join errado que mostre corte de outro campus. Congelar feature. |
| 10/01 | No ar. Pedido do AdSense nessa semana, com as páginas legais já publicadas. Aprovação pode não chegar antes do pico. |
| 18/01 | Sai a nota do Enem. Muda texto se precisar. A fórmula não muda nesse dia. |
| Fim de janeiro, na data do edital | Cron do corte parcial, um snapshot por dia, chance intacta. |

O plano de produto comprimia simulador e visual para a semana de 08/12 a 14/12 e lançava em 20/12. Aqui o simulador determinístico continua naquela semana, e o chat, o SEO e o legal ocupam o resto de dezembro e a primeira semana de janeiro. O que não pode escorregar é a semana de 08/12: sem a busca local, o resto não tem em que sentar.

## 13. Riscos

| Risco | O que a gente faz |
|---|---|
| Nome de coluna diferente em cada ano | Mapa de apelidos. Coluna desconhecida faz o ETL parar. |
| Join de campus falha por causa de acento ou "CAMPUS" no nome | Normalização, relatório de porcentagem, quarentena. Curso grande sem par é decidido na mão. |
| 2026 só existe como snapshot, sem `CO_IES_CURSO` | Casa por nome. O que sobrar não entra mudo no histórico. |
| CloudFront bloqueia o cron em janeiro | Fica o snapshot do dia anterior, com a data na tela. O aluno não chama o MEC. |
| Chance lida como promessa | Texto fixo no card e nos termos. Sem porcentagem, sem "aprovado". |
| Corte parcial do dia 1 infla a chance | Parcial não entra na série. Só aparece com rótulo e data. |
| Jev erra número, conta ou data | Nota é regex. Chance é código. Data de corte é campo do arquivo. O Jev não vê essa conta. |
| Jev fora do ar na semana da inscrição | Timeout e 5xx caem no formulário. O lançamento de 10/01 já tem o formulário no ar há dias. |
| Limite de taxa da organização estoura | Conferir o console em dezembro. Contador diário do nosso lado. 429 não vira loop de retry na cara do aluno. |
| Modelo pequeno inventa corte | Ele não escreve a frase. O schema não tem corte. O teste do template barra número estranho. |
| Conta de API aberta | Teto no AI Gateway, crédito pequeno na TypeSafe, 20 interpretações por IP por dia, 5 no LLM, 2 milhões de tokens Jev por dia. |
| AdSense recusa subdomínio novo | O site não depende do anúncio para existir. Domínio é decisão do Artur, no CPF dele. |
| Postgres free dorme, se a gente acabar usando | Só usa se o JSON passar de 8 MB. O caminho principal não tem banco para acordar. |
| Peso de 2027 diferente do peso de 2025 | A nota usa o peso da edição corrente. O corte antigo fica como foi publicado. A página avisa quando o peso mudou. |
| Data de edital e de inscrição ainda é previsão | Rever gov.br em dezembro. O cron de parcial só liga quando a inscrição existir. |
| Microdado com CPF na pasta dos relatórios | ETL recusa o arquivo. |
| SEO não ranqueia "nota de corte medicina" em seis semanas | A página longa de curso e campus é o alvo. Termo curto de medicina fica com quem já está no ar há anos. |
| Fixture ruim e a gente descobre em janeiro | O portão da seção 7.1 trava a UI se a leitura da frase estiver fraca em dezembro. |

## 14. Fora deste lançamento

Login, ranking de usuário, estimativa de nota a partir do gabarito (TRI), alerta por e-mail ou WhatsApp, estratégia das duas opções, favoritos, comparar cursos, card de compartilhar, aplicar bônus de peso, Pix. Vários desses estavam no plano de produto para depois do MVP. Continuam depois. Não entram no cronograma da seção 12.

## Fontes conferidas em 28/11/2026

- Jev, modelo e preço: https://docs.typesafe.ai/models
- Chamada: https://docs.typesafe.ai/api/system-one e https://docs.typesafe.ai/introduction/quickstart
- Choice, score, noul: https://docs.typesafe.ai/primitives
- Noul companheiro do choice: https://docs.typesafe.ai/patterns/companion-noul
- Conta, contagem e data: https://docs.typesafe.ai/model-jaggedness
- Regex acha o valor, o modelo só escolhe o trecho, teto de 255 opções no choice: https://docs.typesafe.ai/cookbooks/pre_parsed_value_extraction_cookbook
- AI Gateway, sem markup: https://vercel.com/docs/ai-gateway/pricing
- Preço do flash-lite e do gpt-4.1-nano: https://vercel.com/ai-gateway/models
- Fórmula da nota com pesos, FAQ do MEC: https://www.gov.br/mec/pt-br/acesso-a-informacao/perguntas-frequentes/sisu/notas-do-enem/quando-as-instituicoes-atribuem-pesos
- Relatórios oficiais: https://www.gov.br/mec/pt-br/sisu/documentos
