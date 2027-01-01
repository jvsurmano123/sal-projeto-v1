import type { LancamentoDoCampo, PacoteDoCampo } from '@central/dominio';
import { diaCurto, numero } from './formatos.ts';
import { NOME_DO_LANCAMENTO } from './rotulosDoLancamento.ts';

type Campos = ReadonlyMap<string, unknown>;

function texto(campos: Campos, chave: string): string | null {
  const valor = campos.get(chave);
  return typeof valor === 'string' ? valor : null;
}

function quantidade(campos: Campos, chave: string): number | null {
  const valor = campos.get(chave);
  return typeof valor === 'number' ? valor : null;
}

function nomeEm(lista: ReadonlyArray<{ readonly id: string; readonly nome: string }>, id: string | null) {
  return id === null ? null : (lista.find((item) => item.id === id)?.nome ?? null);
}

function localDoLancamento(foto: PacoteDoCampo, campos: Campos): string | null {
  const cocho = foto.cochos.find(({ id }) => id === texto(campos, 'cochoId'));
  return (
    nomeEm(foto.pastos, cocho?.pastoId ?? null) ??
    nomeEm(foto.lotes, texto(campos, 'loteId')) ??
    nomeEm(foto.pastos, texto(campos, 'pastoId')) ??
    nomeEm(foto.insumos, texto(campos, 'insumoId')) ??
    nomeEm(foto.suplementos, texto(campos, 'suplementoId')) ??
    nomeEm(foto.retiros, texto(campos, 'retiroId'))
  );
}

function quantoFoi(campos: Campos): string | null {
  const sacos = quantidade(campos, 'sacos');
  if (sacos !== null) return `${numero(sacos)} ${sacos === 1 ? 'saco' : 'sacos'}`;
  const cabecas = quantidade(campos, 'cabecas');
  return cabecas === null ? null : `${numero(cabecas)} cab`;
}

function horaCurta(iso: string, fuso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fuso });
}

export function descricaoDoLancamento(foto: PacoteDoCampo, lancamento: LancamentoDoCampo) {
  const campos: Campos = new Map<string, unknown>(Object.entries(lancamento.payload));
  const local = localDoLancamento(foto, campos);
  const nome = NOME_DO_LANCAMENTO[lancamento.tipo];
  const quanto = quantoFoi(campos);
  const lancado = `lançado ${diaCurto(lancamento.diaFato)} ${horaCurta(lancamento.registradoEm, foto.fuso)}`;
  return {
    titulo: local === null ? nome : `${nome} · ${local}`,
    detalhe: quanto === null ? lancado : `${quanto} · ${lancado}`,
  };
}
