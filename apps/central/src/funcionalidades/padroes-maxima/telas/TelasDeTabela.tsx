import { useCallback } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Indisponivel, useLeitura } from '../../comum';
import { EditorDosInsumos } from '../componentes/EditorDosInsumos.tsx';
import { motivoDoPadraoSemEfeito } from '../dados/consumidoresDosPadroes.ts';

export const prancheta = 'T-604 · T-605 · T-607 · T-610' as const;

export function TelaInsumos() {
  const { padroesDeTabela } = useCasosDeUso();
  const ler = useCallback(() => padroesDeTabela.lerConteudo('insumos'), [padroesDeTabela]);
  const leitura = useLeitura(ler);
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Insumos e embalagens</h1>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo os insumos…">
        {(publicado) =>
          publicado.tipo === 'insumos' ? (
            <EditorDosInsumos key={publicado.versao} publicado={publicado} atualizar={leitura.atualizar} />
          ) : null
        }
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}

export function TelaModelosSanitarios() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Modelos sanitários</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('modelos_sanitarios')} />
    </MolduraDaPagina>
  );
}

export function TelaAlertas() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Alertas e prazos</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('alertas')} />
    </MolduraDaPagina>
  );
}

export function TelaRecomendacoes() {
  return (
    <MolduraDaPagina>
      <h1 className="font-display text-titulo-1 font-semibold text-foreground">Recomendações padrão</h1>
      <Indisponivel motivo={motivoDoPadraoSemEfeito('recomendacoes')} />
    </MolduraDaPagina>
  );
}
