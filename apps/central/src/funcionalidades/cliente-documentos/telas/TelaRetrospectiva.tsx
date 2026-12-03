import { Botao } from '@central/ui';
import { useId, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { TextoDaRetrospectiva } from '../componentes/TextoDaRetrospectiva.tsx';

export const prancheta = 'T-273' as const;

function PassosEditaveis(props: { readonly passos: readonly string[]; readonly ano: number }) {
  const idDoCampo = useId();
  const [texto, setTexto] = useState(props.passos.map((passo, indice) => `${String(indice + 1)}. ${passo}`).join('\n'));
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={idDoCampo} className="text-sm leading-5 font-semibold text-foreground">
        {`Próximos passos para ${String(props.ano + 1)} `}
        <span className="font-normal text-muted-foreground">(o consultor escreve)</span>
      </label>
      <textarea
        id={idDoCampo}
        rows={4}
        value={texto}
        onChange={(evento) => {
          setTexto(evento.target.value);
        }}
        className="border border-input bg-card px-3 py-2 text-base leading-6 text-foreground"
      />
    </div>
  );
}

export function TelaRetrospectiva() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.retrospectiva);
  const { aviso, simular } = useSimulacaoDeGravacao();
  const { estado } = leitura;
  return (
    <PaginaDaAba
      sobretitulo="T-273"
      titulo={estado.tipo === 'pronta' ? `Retrospectiva ${String(estado.conteudo.ano)}` : 'Retrospectiva anual'}
      descricao="Rascunho automático"
      leitura={leitura}
      acoes={<Botao onClick={simular}>Entregar</Botao>}
    >
      {(conteudo) => (
        <div className="flex max-w-[640px] flex-col gap-4">
          <TextoDaRetrospectiva conteudo={conteudo} />
          <PassosEditaveis passos={conteudo.proximosPassos} ano={conteudo.ano} />
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            Usa a barra do documento versionado (publicar, entregar, versões) como o PAN.
          </p>
          {aviso}
        </div>
      )}
    </PaginaDaAba>
  );
}
