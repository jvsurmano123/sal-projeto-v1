import type {
  CelulaDoPadrao,
  DocumentoDoPadrao,
  SeloDaCelula,
  TabelaDoPadraoDeExemplo,
} from '../../../funcionalidades/padroes-maxima/portas.ts';

const normal = (texto: string): CelulaDoPadrao => ({ texto, situacao: 'normal', selo: 'nenhum' });
const alterada = (texto: string): CelulaDoPadrao => ({ texto, situacao: 'alterada', selo: 'nenhum' });
const discreta = (texto: string): CelulaDoPadrao => ({ texto, situacao: 'discreta', selo: 'nenhum' });
const selo = (texto: string, tom: SeloDaCelula): CelulaDoPadrao => ({ texto, situacao: 'normal', selo: tom });

function documento(
  versaoPublicada: number,
  modoInicial: DocumentoDoPadrao['modoInicial'],
  alteracoesIniciais: number,
): DocumentoDoPadrao {
  return { versaoPublicada, baseadoEm: `v${String(versaoPublicada)}`, modoInicial, alteracoesIniciais, detalhe: '' };
}

export const insumosDeExemplo: TabelaDoPadraoDeExemplo = {
  documento: { ...documento(11, 'publicado', 0), detalhe: 'em uso desde 18/11/2026' },
  colunas: [
    { rotulo: 'Insumo', alinhamento: 'esquerda' },
    { rotulo: 'Tipo', alinhamento: 'esquerda' },
    { rotulo: 'Embalagem (kg/saco)', alinhamento: 'direita' },
    { rotulo: 'Fabricante', alinhamento: 'esquerda' },
    { rotulo: 'Situação', alinhamento: 'esquerda' },
  ],
  linhas: [
    {
      id: 'i1',
      celulas: [
        normal('Núcleo Máxima Recria 40'),
        normal('Núcleo'),
        normal('25'),
        normal('Máxima (próprio)'),
        selo('Ativo', 'ok'),
      ],
    },
    {
      id: 'i2',
      celulas: [
        normal('Mineral 80 P'),
        normal('Mineral'),
        normal('30'),
        normal('Fabricante parceiro'),
        selo('Ativo', 'ok'),
      ],
    },
    {
      id: 'i3',
      celulas: [
        normal('Proteinado Seca 45'),
        normal('Proteinado'),
        normal('30'),
        normal('Máxima (próprio)'),
        selo('Ativo', 'ok'),
      ],
    },
    {
      id: 'i4',
      celulas: [
        discreta('Ureia pecuária'),
        discreta('Ingrediente'),
        discreta('50'),
        discreta('—'),
        discreta('Desativado · usado em 9 batidas antigas, não pode apagar'),
      ],
    },
  ],
  nota: 'Insumo usado não se apaga: só desativa.',
};

export const modelosSanitariosDeExemplo: TabelaDoPadraoDeExemplo = {
  documento: documento(5, 'rascunho', 1),
  colunas: [
    { rotulo: 'Vacina / procedimento', alinhamento: 'esquerda' },
    { rotulo: 'Categoria · idade', alinhamento: 'esquerda' },
    { rotulo: 'Mês', alinhamento: 'esquerda' },
    { rotulo: 'Obrigatória por lei (UF)', alinhamento: 'esquerda' },
  ],
  linhas: [
    {
      id: 'm1',
      celulas: [
        normal('Brucelose (B19)'),
        normal('Bezerra · 3 a 8 meses'),
        normal('mai e nov'),
        normal('GO, MT · com atestado'),
      ],
    },
    {
      id: 'm2',
      celulas: [
        normal('Raiva'),
        normal('Todo o rebanho · reforço anual'),
        alterada('abr'),
        discreta('Não (recomendada)'),
      ],
    },
    {
      id: 'm3',
      celulas: [
        normal('Clostridioses'),
        normal('Bezerro(a) · desmama + 30 d'),
        normal('conforme a desmama'),
        discreta('Não'),
      ],
    },
    {
      id: 'm4',
      celulas: [
        normal('Vermifugação estratégica'),
        normal('Garrote e novilha'),
        normal('mai · jul · set'),
        discreta('Não'),
      ],
    },
  ],
  nota: 'Modelo: Cria GO/MT. O modelo vale para as fazendas da UF; a obrigatoriedade por lei vem da UF.',
};

export const alertasDeExemplo: TabelaDoPadraoDeExemplo = {
  documento: documento(3, 'publicado', 0),
  colunas: [
    { rotulo: 'Alerta', alinhamento: 'esquerda' },
    { rotulo: 'Limite', alinhamento: 'esquerda' },
    { rotulo: 'Gravidade', alinhamento: 'esquerda' },
    { rotulo: 'Prazo para agir (dias)', alinhamento: 'direita' },
  ],
  linhas: [
    {
      id: 'a1',
      celulas: [normal('Consumo abaixo do PAN'), normal('−20 % por 7 dias'), selo('Atenção', 'warning'), normal('7')],
    },
    {
      id: 'a2',
      celulas: [
        normal('Mortalidade acima da meta'),
        normal('> 2 % ao ano (12 meses)'),
        selo('Crítico', 'danger'),
        normal('3'),
      ],
    },
    {
      id: 'a3',
      celulas: [
        normal('Estoque acaba antes da compra'),
        normal('dura < 10 dias'),
        selo('Atenção', 'warning'),
        normal('5'),
      ],
    },
    {
      id: 'a4',
      celulas: [
        normal('Entrega do consultor atrasada'),
        normal('passou da data combinada'),
        selo('Atenção', 'warning'),
        normal('PAN 15 · fechamento 10'),
      ],
    },
  ],
  nota: 'Gravidade sempre com cor, ícone e palavra.',
};

export const recomendacoesDeExemplo: TabelaDoPadraoDeExemplo = {
  documento: documento(8, 'rascunho', 4),
  colunas: [
    { rotulo: 'Recomendação', alinhamento: 'esquerda' },
    { rotulo: 'Área', alinhamento: 'esquerda' },
    { rotulo: 'Gatilho (item do roteiro)', alinhamento: 'esquerda' },
    { rotulo: 'Texto padrão (o consultor pode ajustar)', alinhamento: 'esquerda' },
  ],
  linhas: [
    {
      id: 'r1',
      celulas: [
        normal('Limpar e cobrir cocho'),
        normal('Cocho'),
        normal('Cocho "problema" · sujo ou molhado'),
        normal('Retirar sobra molhada e cobrir antes das águas; refazer a leitura em 7 dias.'),
      ],
    },
    {
      id: 'r2',
      celulas: [
        normal('Vedar pasto para recuperar'),
        normal('Pasto'),
        normal('Altura de saída < 15 cm'),
        normal('Tirar o lote e vedar por 30 a 45 dias; avaliar de novo na próxima visita.'),
      ],
    },
    {
      id: 'r3',
      celulas: [
        normal('Ajustar quantidade no cocho'),
        normal('Nutrição'),
        alterada('Consumo fora da tolerância'),
        normal('Rever sacos por dia com o suplementador; conferir a contagem de cabeças.'),
      ],
    },
  ],
  nota: 'As recomendações ligadas a um item do roteiro aparecem como ação sugerida na visita.',
};
