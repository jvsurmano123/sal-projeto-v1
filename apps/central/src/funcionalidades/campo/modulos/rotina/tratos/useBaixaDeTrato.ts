import { areaJaFeitaDoTrato, quilosJaUsadosNoTrato, type PacoteDoCampo, type TratoDoCampo } from '@central/dominio';
import { useState } from 'react';
import { numero } from '../../../componentes/formatos.ts';
import { lerNumero } from '../compartilhado/numeros.ts';
import { useLancar } from '../compartilhado/useLancar.ts';

const CASAS = 100;

function arredondar(valor: number): number {
  return Math.round(valor * CASAS) / CASAS;
}

function textoDoQueFalta(area: number | null, quilos: number | null, falta: number): string | undefined {
  if (area === null || area <= 0) return 'Informe a área feita';
  if (area > falta) return `No máximo ${numero(falta, 2)} ha`;
  if (quilos === null || quilos <= 0) return 'Informe a quantidade';
  return undefined;
}

export function useBaixaDeTrato(pacote: PacoteDoCampo, trato: TratoDoCampo) {
  const lancamento = useLancar();
  const feita = arredondar(areaJaFeitaDoTrato(pacote, trato));
  const falta = arredondar(trato.areaHa - feita);
  const [areaTexto, setAreaTexto] = useState<string | null>(null);
  const [quilosTexto, setQuilosTexto] = useState<string | null>(null);
  const area = lerNumero(areaTexto ?? String(falta));
  const sugerido = String(arredondar((area ?? 0) * trato.doseKgHa));
  const quilos = lerNumero(quilosTexto ?? sugerido);
  const { reiniciar, enviar } = lancamento;
  return {
    estado: lancamento.estado,
    feita,
    falta,
    quilosFeitos: arredondar(quilosJaUsadosNoTrato(pacote, trato)),
    area,
    areaTexto: areaTexto ?? String(falta),
    quilosTexto: quilosTexto ?? sugerido,
    oQueFalta: textoDoQueFalta(area, quilos, falta),
    mudarArea: (texto: string) => {
      reiniciar();
      setAreaTexto(texto);
      setQuilosTexto(null);
    },
    mudarQuilos: (texto: string) => {
      reiniciar();
      setQuilosTexto(texto);
    },
    darBaixa: () => {
      if (area === null || quilos === null) return;
      void enviar({
        tipo: 'trato_executado',
        payload: { operacaoId: trato.operacaoId, pastoId: trato.pastoId, areaFeitaHa: area, quantidadeKg: quilos },
      });
    },
  };
}
