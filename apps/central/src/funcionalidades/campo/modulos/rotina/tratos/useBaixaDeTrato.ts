import { areaJaFeitaDoTrato, quilosJaUsadosNoTrato, type PacoteDoCampo, type TratoDoCampo } from '@central/dominio';
import { useState } from 'react';
import { numero } from '../../../componentes/formatos.ts';
import { lerNumero } from '../compartilhado/numeros.ts';
import { useLancar } from '../compartilhado/useLancar.ts';

const CASAS = 100;

function arredondar(valor: number): number {
  return Math.round(valor * CASAS) / CASAS;
}

export function chaveDoTrato({ operacaoId, pastoId }: TratoDoCampo): string {
  return `${operacaoId}-${pastoId}`;
}

export function andamentoDoTrato(pacote: PacoteDoCampo, trato: TratoDoCampo) {
  const feita = arredondar(areaJaFeitaDoTrato(pacote, trato));
  return {
    feita,
    falta: arredondar(trato.areaHa - feita),
    quilosFeitos: arredondar(quilosJaUsadosNoTrato(pacote, trato)),
  };
}

function textoDoQueFalta(area: number | null, quilos: number | null, falta: number): string | undefined {
  if (area === null || area <= 0) return 'Informe a área feita';
  if (area > falta) return `No máximo ${numero(falta, 2)} ha`;
  if (quilos === null || quilos <= 0) return 'Informe a quantidade';
  return undefined;
}

type Escolha = { readonly chave: string; readonly area: string | null; readonly quilos: string | null };

function escolhaDoTrato(escolha: Escolha | null, aberto: TratoDoCampo | undefined): Escolha | null {
  return escolha !== null && aberto !== undefined && escolha.chave === chaveDoTrato(aberto) ? escolha : null;
}

function derivar(pacote: PacoteDoCampo, tratos: ReadonlyArray<TratoDoCampo>, escolha: Escolha | null) {
  const pendentes = tratos.filter((trato) => andamentoDoTrato(pacote, trato).falta > 0);
  const aberto = pendentes.find((trato) => chaveDoTrato(trato) === escolha?.chave) ?? pendentes[0];
  const falta = aberto === undefined ? 0 : andamentoDoTrato(pacote, aberto).falta;
  const atual = escolhaDoTrato(escolha, aberto);
  const area = lerNumero(atual?.area ?? String(falta));
  const sugerido = String(arredondar((area ?? 0) * (aberto?.doseKgHa ?? 0)));
  return { aberto, falta, atual, area, sugerido, quilos: lerNumero(atual?.quilos ?? sugerido) };
}

export function useBaixaDeTrato(pacote: PacoteDoCampo, tratos: ReadonlyArray<TratoDoCampo>) {
  const lancamento = useLancar();
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const { aberto, falta, atual, area, sugerido, quilos } = derivar(pacote, tratos, escolha);
  const { reiniciar, enviar } = lancamento;
  const guardar = (parte: Partial<Escolha>) => {
    reiniciar();
    if (aberto !== undefined)
      setEscolha({ chave: chaveDoTrato(aberto), area: atual?.area ?? null, quilos: atual?.quilos ?? null, ...parte });
  };
  return {
    estado: lancamento.estado,
    aberto,
    area,
    areaTexto: atual?.area ?? String(falta),
    quilosTexto: atual?.quilos ?? sugerido,
    oQueFalta: aberto === undefined ? 'Nada a lançar' : textoDoQueFalta(area, quilos, falta),
    escolher: (chave: string) => {
      reiniciar();
      setEscolha({ chave, area: null, quilos: null });
    },
    mudarArea: (texto: string) => {
      guardar({ area: texto, quilos: null });
    },
    mudarQuilos: (texto: string) => {
      guardar({ quilos: texto });
    },
    salvar: () => {
      if (aberto === undefined || area === null || quilos === null) return;
      void enviar({
        tipo: 'trato_executado',
        payload: { operacaoId: aberto.operacaoId, pastoId: aberto.pastoId, areaFeitaHa: area, quantidadeKg: quilos },
      });
    },
  };
}
