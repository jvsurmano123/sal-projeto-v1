import { Botao } from '@central/ui';
import { useState } from 'react';
import { Entrada, Marcador } from '../../comum';
import { SobretituloDeSecao } from './CartaoDeSecao.tsx';
import { usePermissoes } from './TelaDaFazenda.tsx';
import type { DocumentosDaFazenda } from '../tipos.ts';

export const ID_DO_DOSSIE = 'dossie';

function Aviso({ vencidos }: { readonly vencidos: number }) {
  if (vencidos === 0) return null;
  const texto =
    vencidos === 1
      ? '1 documento vencido entra marcado como "vencido" no dossiê.'
      : `${String(vencidos)} documentos vencidos entram marcados como "vencido" no dossiê.`;
  return <p className="text-xs leading-4 text-muted-foreground">{texto}</p>;
}

export function PainelDoDossie(props: { readonly documentos: DocumentosDaFazenda; readonly aoGerar: () => void }) {
  const { age, vePreco } = usePermissoes();
  const { documentos } = props;
  const secoes = documentos.secoesDoDossie.filter((secao) => vePreco || secao.dinheiro === 'nao');
  const [periodo, setPeriodo] = useState(documentos.periodoDoDossie);
  const [escolhidas, setEscolhidas] = useState(
    secoes.filter((secao) => secao.padrao === 'sim').map((secao) => secao.rotulo),
  );
  const vencidos = documentos.documentos.filter((documento) => documento.situacao === 'vencido').length;
  return (
    <section
      id={ID_DO_DOSSIE}
      tabIndex={-1}
      aria-label="Montar um dossiê"
      className="flex w-full shrink-0 flex-col gap-3 border border-border bg-card p-5 lg:w-[360px]"
    >
      <SobretituloDeSecao>Dossiê para {documentos.finalidadeDoDossie}</SobretituloDeSecao>
      <h2 className="font-display text-titulo-2 font-semibold">Montar um dossiê</h2>
      <Entrada rotulo="Período" valor={periodo} aoMudar={setPeriodo} />
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm leading-[18px] font-medium">Seções</legend>
        {secoes.map((secao) => (
          <Marcador
            key={secao.rotulo}
            rotulo={secao.rotulo}
            checked={escolhidas.includes(secao.rotulo)}
            aoMudar={(marcado) => {
              setEscolhidas((atual) =>
                marcado ? [...atual, secao.rotulo] : atual.filter((outra) => outra !== secao.rotulo),
              );
            }}
          />
        ))}
      </fieldset>
      {age ? (
        <Botao className="justify-center" disabled={escolhidas.length === 0} onClick={props.aoGerar}>
          {escolhidas.length === 0 ? 'Escolha uma seção' : 'Gerar PDF'}
        </Botao>
      ) : null}
      <Aviso vencidos={vencidos} />
    </section>
  );
}
