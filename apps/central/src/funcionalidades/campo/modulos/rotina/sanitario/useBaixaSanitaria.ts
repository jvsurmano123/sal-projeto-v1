import type { SanitarioDoLote } from '@central/dominio';
import { useState } from 'react';
import { numero } from '../../../componentes/formatos.ts';
import { lerNumero } from '../compartilhado/numeros.ts';
import { useLancar } from '../compartilhado/useLancar.ts';

type Escolha = { readonly chave: string; readonly texto: string | null };

export function chaveDoSanitario({ item, lote }: SanitarioDoLote): string {
  return `${item.id}-${lote.id}`;
}

function textoDoQueFalta(cabecas: number | null, faltam: number): string | undefined {
  if (cabecas === null || !Number.isInteger(cabecas) || cabecas <= 0) return 'Informe quantas cabeças';
  return cabecas > faltam ? `No máximo ${numero(faltam)} cabeças` : undefined;
}

export function useBaixaSanitaria(linhas: ReadonlyArray<SanitarioDoLote>) {
  const lancamento = useLancar();
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const pendentes = linhas.filter(({ faltam }) => faltam > 0);
  const aberta = pendentes.find((linha) => chaveDoSanitario(linha) === escolha?.chave) ?? pendentes[0];
  const digitado = escolha !== null && aberta !== undefined && escolha.chave === chaveDoSanitario(aberta);
  const texto = digitado && escolha.texto !== null ? escolha.texto : String(aberta?.faltam ?? 0);
  const cabecas = lerNumero(texto);
  const { reiniciar, enviar } = lancamento;
  return {
    estado: lancamento.estado,
    aberta,
    texto,
    cabecas,
    oQueFalta: aberta === undefined ? 'Nada a lançar' : textoDoQueFalta(cabecas, aberta.faltam),
    escolher: (chave: string) => {
      reiniciar();
      setEscolha({ chave, texto: null });
    },
    digitar: (novo: string) => {
      reiniciar();
      if (aberta !== undefined) setEscolha({ chave: chaveDoSanitario(aberta), texto: novo });
    },
    salvar: () => {
      if (aberta === undefined || cabecas === null) return;
      void enviar({
        tipo: 'aplicacao_sanitaria',
        payload: { itemId: aberta.item.id, loteId: aberta.lote.id, cabecas },
      });
    },
  };
}
