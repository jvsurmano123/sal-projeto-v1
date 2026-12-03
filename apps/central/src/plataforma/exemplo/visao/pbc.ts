import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import { BLOCOS_DO_PBC } from './blocos.ts';

export const PBC_DE_EXEMPLO: DadosDoPbcDaTelaDeVisao = {
  fazenda: 'Fazenda Boa Vista',
  consultora: 'Renata Alves',
  cliente: 'Agropecuária Santa Luzia',
  clima: 'Hoje 32° · 18 mm',
  periodo: '01/09/2026 – 30/11/2026',
  indiceDeExecucao: {
    valor: 74,
    escala: 100,
    palavra: 'Atenção',
    tom: 'warning',
    composicao: 'Cocho 81% · sanitário no prazo 92% · tratos 60% · ações 5 de 9 · lançamentos em dia 88%',
  },
  antesEDepois: {
    linhaDeBase: 'set–nov/2024 (entrada na Máxima)',
    itens: [
      { rotulo: 'Lotação', antes: '0,92', agora: '1,24', unidade: 'UA/ha', variacao: '▲ +35%' },
      { rotulo: 'GMD de período', antes: '0,41', agora: '0,58', unidade: 'kg/dia', variacao: '▲ +41%' },
      { rotulo: 'Custo de suplementação', antes: '0,62', agora: '0,54', unidade: 'R$/cab/dia', variacao: '▼ −13%' },
      { rotulo: 'Arrobas produzidas', antes: '4,1', agora: '6,3', unidade: '@/ha/ano', variacao: '▲ +54%' },
    ],
  },
  blocos: BLOCOS_DO_PBC,
  notas: [
    {
      id: 'n1',
      visibilidade: 'publica',
      texto:
        'Consumo × PAN: retiro Mata abaixo do alvo desde a troca de cocho em outubro. Combinado reforçar a distribuição às terças.',
      autor: 'Renata Alves',
      data: '22/11/2026',
    },
    {
      id: 'n2',
      visibilidade: 'privada',
      texto: 'Mortalidade: gerente novo desde setembro; acompanhar a causa "tristeza parasitária" na próxima visita.',
      autor: 'Renata Alves',
      data: '18/11/2026',
    },
  ],
  visoesInternas: [
    { rotulo: 'Alertas internos abertos', valor: '✕ 2 críticos', tom: 'danger' },
    { rotulo: 'Lotação × carteira', valor: 'top 30% · med. 1,05', tom: 'neutro' },
    { rotulo: 'Custo/cab/dia × carteira', valor: 'med. R$ 0,61', tom: 'neutro' },
  ],
  entregasRecebidas: [
    { titulo: 'Fechamento de consumo · outubro', marca: 'Entregue 08/11', tom: 'info' },
    { titulo: 'PAN 2027 · v1', marca: 'Novo · não aberto', tom: 'ok' },
  ],
  detalheDaLotacao: {
    sobretitulo: 'Detalhamento · Área e pastagem',
    titulo: 'Lotação',
    trilha: ['Fazenda Boa Vista', 'Retiro Mata', 'pastos'],
    linhas: [
      { pasto: 'Mata 01 · Lote 07', uaHa: '1,82', situacao: '✕ Acima', tom: 'danger' },
      { pasto: 'Mata 02 · Lote 08', uaHa: '≈ 1,40', situacao: '⚠ Atenção', tom: 'warning' },
      { pasto: 'Mata 03 · Lote 11', uaHa: '1,05', situacao: '✓ Na meta', tom: 'ok' },
      { pasto: 'Mata 04 · vedado até 15/01', uaHa: '—', situacao: 'fora da conta', tom: 'fora' },
    ],
    total: { rotulo: 'Retiro Mata · 412 ha', uaHa: '≈ 1,38', nota: '1 sem pesagem' },
    historico: 'Abrir histórico do pasto Mata 01 →',
  },
};
