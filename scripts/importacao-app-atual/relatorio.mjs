const numero = new Intl.NumberFormat('pt-BR');
const dataEHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

const MOTIVOS_DE_CONSULTOR = {
  sem_fazenda: 'controller sem fazenda',
  fazenda_nao_importada: 'fazenda do perfil não importada',
  sem_email: 'login sem e-mail',
  sem_nome: 'perfil sem nome',
  email_em_uso: 'e-mail já usado por outro usuário',
  usuario_de_fazenda: 'a pessoa já é usuário de fazenda',
  varios_na_fazenda: 'mais de um controller na fazenda: o dono escolhe o responsável',
  cliente_com_responsavel: 'o cliente já tem responsável: entrou sem virar responsável',
};

const celula = (texto) =>
  String(texto ?? '—')
    .replace(/\s+/g, ' ')
    .replaceAll('|', '\\|')
    .trim();

const tabela = (cabecalho, linhas) => [
  `| ${cabecalho.join(' | ')} |`,
  `| ${cabecalho.map(() => '---').join(' | ')} |`,
  ...linhas.map((linha) => `| ${linha.map(celula).join(' | ')} |`),
];

const plural = (total, singular, plural) => `${numero.format(total)} ${total === 1 ? singular : plural}`;

const daFazenda = (itens, fazendaId) => itens.filter((item) => item.fazendaId === fazendaId);

const semPesoDoSaco = (fazenda) => !(Number(fazenda.pesoDoSacoKg) > 0);

const motivoDoPasto = (pasto) => {
  if (!pasto.forrageiraSugerida) return 'capim sem par no catálogo: escolher a forrageira';
  if (!pasto.temAee) return 'sem AEE no app atual: informar a AEE';
  return 'conferir a forrageira sugerida';
};

export function montarPendencias(lido) {
  const fazendas = lido.fazendas.map((fazenda) => {
    const lotesSemCategoria = daFazenda(lido.lotesSemCategoria, fazenda.id);
    const lotesSemPasto = daFazenda(lido.lotesSemPasto, fazenda.id);
    const pastosSemForrageira = daFazenda(lido.pastosSemForrageira, fazenda.id);
    const insumosSemCusto = daFazenda(lido.insumosSemCusto, fazenda.id);
    const suplementosSemTipo = daFazenda(lido.suplementosSemTipo, fazenda.id);
    const consultoresEmRevisao = daFazenda(lido.consultoresEmRevisao, fazenda.id);
    const pesoDoSacoFaltando = semPesoDoSaco(fazenda);
    const total =
      lotesSemCategoria.length +
      lotesSemPasto.length +
      pastosSemForrageira.length +
      insumosSemCusto.length +
      suplementosSemTipo.length +
      consultoresEmRevisao.reduce((soma, revisao) => soma + revisao.total, 0) +
      (pesoDoSacoFaltando ? 1 : 0);
    return {
      fazenda,
      lotesSemCategoria,
      lotesSemPasto,
      pastosSemForrageira,
      insumosSemCusto,
      suplementosSemTipo,
      consultoresEmRevisao,
      pesoDoSacoFaltando,
      total,
    };
  });
  return {
    fazendas,
    total: fazendas.reduce((soma, f) => soma + f.total, 0),
    consultoresSemFazenda: lido.consultoresEmRevisao.filter((revisao) => revisao.fazendaId === null),
    foraDaImportacao: lido.foraDaImportacao,
  };
}

const linhasDaConferencia = (conferencias) => [
  ...tabela(
    ['Conferência', 'Resultado', 'Detalhe'],
    conferencias.map((c) => [`${c.codigo} · ${c.nome}`, c.ok ? 'ok' : '**falhou**', c.detalhe]),
  ),
  ...conferencias
    .filter((c) => c.divergencias.length > 0)
    .flatMap((c) => ['', `**${c.codigo} · o que não bateu**`, '', ...c.divergencias.map((d) => `- ${celula(d)}`)]),
];

const linhasDoResumo = (fazendas) =>
  tabela(
    [
      'Fazenda',
      'Lotes sem categoria',
      'Lotes sem pasto',
      'Pastos sem forrageira',
      'Peso do saco',
      'Insumos sem custo',
      'Pendências',
    ],
    fazendas.map((f) => [
      f.fazenda.nome,
      f.lotesSemCategoria.length,
      f.lotesSemPasto.length,
      f.pastosSemForrageira.length,
      f.pesoDoSacoFaltando ? 'falta' : 'ok',
      f.insumosSemCusto.length,
      f.total,
    ]),
  );

const secao = (titulo, linhas) => (linhas.length === 0 ? [] : ['', `#### ${titulo}`, '', ...linhas]);

function linhasDaFazenda(f) {
  const { fazenda } = f;
  const entrou = [
    plural(fazenda.retiros, 'retiro', 'retiros'),
    plural(fazenda.pastos, 'pasto', 'pastos'),
    plural(fazenda.lotes, 'lote ativo', 'lotes ativos'),
    plural(fazenda.cabecas, 'cabeça', 'cabeças'),
    plural(fazenda.suplementos, 'suplemento', 'suplementos'),
    plural(fazenda.insumos, 'insumo', 'insumos'),
  ].join(' · ');
  const ficouFora =
    fazenda.lotesArquivados > 0
      ? `${plural(fazenda.lotesArquivados, 'lote arquivado', 'lotes arquivados')} no app atual (não entra)`
      : 'nada';
  return [
    '',
    `### ${celula(fazenda.nome)}`,
    '',
    `- **Entrou:** ${entrou}`,
    `- **Ficou fora:** ${ficouFora}`,
    `- **Espera revisão:** ${f.total === 0 ? 'nada; a fazenda pode entrar no núcleo' : plural(f.total, 'pendência', 'pendências')}`,
    ...secao(
      'Lotes sem categoria (D-830)',
      f.lotesSemCategoria.length === 0
        ? []
        : tabela(
            ['Lote', 'Nome', 'Cabeças', 'Categoria no app atual', 'Motivo'],
            f.lotesSemCategoria.map((l) => [
              l.codigo,
              l.nome,
              numero.format(l.cabecas),
              l.categoriaNoAppAtual ?? 'em branco',
              'escolher categoria, sexo e era',
            ]),
          ),
    ),
    ...secao(
      'Lotes sem pasto (D-844)',
      f.lotesSemPasto.length === 0
        ? []
        : tabela(
            ['Lote no app atual', 'Cabeças', 'Motivo'],
            f.lotesSemPasto.map((l) => [l.nome, numero.format(l.cabecas), 'sem pasto na origem: escolher o pasto']),
          ),
    ),
    ...secao(
      'Pastos sem forrageira (D-830, D-043)',
      f.pastosSemForrageira.length === 0
        ? []
        : tabela(
            ['Pasto', 'Retiro', 'Capim no app atual', 'Motivo'],
            f.pastosSemForrageira.map((p) => [p.nome, p.retiro, p.capimNoAppAtual ?? 'em branco', motivoDoPasto(p)]),
          ),
    ),
    ...secao(
      'Peso do saco (D-905, D-921)',
      f.pesoDoSacoFaltando
        ? [
            `O app atual não tem o peso do saco desta fazenda: ${plural(fazenda.suplementosSemEmbalagem, 'suplemento ficou', 'suplementos ficaram')} sem embalagem. Informe o peso do saco de cada suplemento.`,
          ]
        : [],
    ),
    ...secao(
      'Insumos sem custo (P-05, D-921)',
      f.insumosSemCusto.length === 0
        ? []
        : tabela(
            ['Insumo', 'Motivo'],
            f.insumosSemCusto.map((i) => [i.nome, 'sem custo no app atual: informar o R$/kg']),
          ),
    ),
    ...secao(
      'Suplementos sem tipo (D-043)',
      f.suplementosSemTipo.length === 0
        ? []
        : tabela(
            ['Suplemento', 'Motivo'],
            f.suplementosSemTipo.map((s) => [s.nome, 'o nome não diz o tipo: escolher o tipo']),
          ),
    ),
    ...secao(
      'Consultores em revisão (D-715, D-832)',
      f.consultoresEmRevisao.map(
        (r) => `- ${plural(r.total, 'perfil', 'perfis')}: ${MOTIVOS_DE_CONSULTOR[r.motivo] ?? r.motivo}`,
      ),
    ),
  ];
}

function linhasForaDaImportacao({ foraDaImportacao, consultoresSemFazenda }) {
  const fora = [
    ['retirosSemFazenda', 'retiro sem fazenda', 'retiros sem fazenda'],
    ['pastosSemRetiro', 'pasto sem retiro', 'pastos sem retiro'],
    ['lotesSemFazenda', 'lote sem fazenda', 'lotes sem fazenda'],
    ['suplementosSemFazendaOuNome', 'suplemento sem fazenda ou nome', 'suplementos sem fazenda ou nome'],
    ['insumosSemFazendaOuNome', 'insumo sem fazenda ou nome', 'insumos sem fazenda ou nome'],
    ['inclusoesForaDaFormula', 'inclusão de fórmula inválida', 'inclusões de fórmula inválidas'],
  ]
    .filter(([chave]) => Number(foraDaImportacao[chave] ?? 0) > 0)
    .map(([chave, singular, plurais]) => `- ${plural(Number(foraDaImportacao[chave]), singular, plurais)}`);
  const consultores = consultoresSemFazenda.map(
    (r) => `- ${plural(r.total, 'perfil controller', 'perfis controller')} em revisão: ${MOTIVOS_DE_CONSULTOR[r.motivo] ?? r.motivo}`,
  );
  const linhas = [...fora, ...consultores];
  return ['', '## Fora de qualquer fazenda', '', ...(linhas.length === 0 ? ['Nada ficou fora.'] : linhas)];
}

export function escreverRelatorio({ conferencias, pendencias, ambiente, agora }) {
  const falhas = conferencias.filter((c) => !c.ok);
  return [
    '# Conferência e pendências da importação do app atual',
    '',
    `Ambiente: ${ambiente} · gerado em ${dataEHora.format(new Date(agora))} (horário de Brasília) · spec 0004, seção 6`,
    '',
    falhas.length === 0
      ? '**Todas as conferências passaram.**'
      : `**Conferências que falharam: ${falhas.map((c) => c.codigo).join(', ')}.** Não siga para o núcleo antes de corrigir.`,
    '',
    '## Conferências',
    '',
    ...linhasDaConferencia(conferencias),
    '',
    `## Pendências por fazenda (${plural(pendencias.total, 'pendência', 'pendências')})`,
    '',
    'A virada só acontece com todos os lotes revisados (D-830). Pasto sem forrageira fica fora da conta de suporte até a revisão (D-043).',
    '',
    ...linhasDoResumo(pendencias.fazendas),
    ...pendencias.fazendas.flatMap(linhasDaFazenda),
    ...linhasForaDaImportacao(pendencias),
    '',
  ].join('\n');
}
