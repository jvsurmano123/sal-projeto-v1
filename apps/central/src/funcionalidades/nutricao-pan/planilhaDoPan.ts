import type { ResumoDoPan } from '@central/aplicacao';
import type { CategoriaAnimal, CelulaDoPan, TotalDoSuplemento } from '@central/dominio';
import { celulaDoMes } from './exibicao.ts';
import { formatarCentavos, formatarQuilos, MESES, NOMES_DAS_CATEGORIAS, nomeDoMes } from './textos.ts';

const SEPARADOR = ';';
const MARCA_DE_ORDEM_DOS_BYTES = '﻿';

function campo(valor: string): string {
  return /[;"\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

function linha(valores: ReadonlyArray<string>): string {
  return valores.map(campo).join(SEPARADOR);
}

function plano(celula: CelulaDoPan, nome: (id: string) => string) {
  switch (celula.tipo) {
    case 'suplemento':
      return { suplemento: nome(celula.suplemento), consumo: String(celula.consumo) };
    case 'sem_suplementacao':
      return { suplemento: 'sem suplementação', consumo: '' };
    case 'vazia':
      return { suplemento: 'sem plano', consumo: '' };
  }
}

function linhasDaCategoria(resumo: ResumoDoPan, categoria: CategoriaAnimal, nome: (id: string) => string) {
  const rotulo = NOMES_DAS_CATEGORIAS[categoria];
  const planos = MESES.map((mes) =>
    plano(celulaDoMes(resumo.versao, categoria, mes)?.celula ?? { tipo: 'vazia' }, nome),
  );
  return [
    linha([rotulo, 'cabeças', ...MESES.map((mes) => String(celulaDoMes(resumo.versao, categoria, mes)?.cabecas ?? 0))]),
    linha([rotulo, 'suplemento', ...planos.map(({ suplemento }) => suplemento)]),
    linha([rotulo, 'g/cab/dia', ...planos.map(({ consumo }) => consumo)]),
  ];
}

function textoDaQuantidade(quantidade: TotalDoSuplemento | undefined, dado: 'quilos' | 'sacos' | 'custo'): string {
  if (quantidade === undefined) return '';
  const valor = quantidade[dado];
  if (typeof valor !== 'number') return dado === 'sacos' ? 'sem peso do saco' : 'sem preço';
  if (dado === 'quilos') return formatarQuilos(valor);
  return dado === 'custo' ? formatarCentavos(valor) : String(valor);
}

function linhasDoConsumo(resumo: ResumoDoPan, nome: (id: string) => string) {
  const unidades = [
    ['quilos', 'kg'],
    ['sacos', 'sacos'],
    ['custo', 'R$'],
  ] as const;
  return resumo.calculo.totaisDoAno.flatMap((total) =>
    unidades.map(([dado, unidade]) =>
      linha([
        nome(total.suplemento),
        unidade,
        ...MESES.map((mes) =>
          textoDaQuantidade(
            resumo.calculo.meses.find(
              (quantidade) => quantidade.suplemento === total.suplemento && quantidade.mes === mes,
            ),
            dado,
          ),
        ),
        textoDaQuantidade(total, dado),
      ]),
    ),
  );
}

export function planilhaDoPan(resumo: ResumoDoPan, nomeDoSuplemento: (id: string) => string): string {
  const meses = MESES.map(nomeDoMes);
  const categorias = [...new Set(resumo.versao.celulas.map(({ categoria }) => categoria))];
  const linhas = [
    linha([`PAN ${String(resumo.versao.ano)}`, 'linha', ...meses]),
    ...categorias.flatMap((categoria) => linhasDaCategoria(resumo, categoria, nomeDoSuplemento)),
    '',
    linha(['Consumo planejado por suplemento', 'unidade', ...meses, 'ano']),
    ...linhasDoConsumo(resumo, nomeDoSuplemento),
  ];
  return `${MARCA_DE_ORDEM_DOS_BYTES}${linhas.join('\r\n')}\r\n`;
}

export function nomeDaPlanilha(ano: number, conteudo: ResumoDoPan['conteudo'], versao: number | null): string {
  const qual = conteudo === 'rascunho' ? 'rascunho' : `v${String(versao ?? 1)}`;
  return `PAN-${String(ano)}-${qual}.csv`;
}
