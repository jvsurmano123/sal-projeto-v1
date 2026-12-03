import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, PaginaDaAba, Seletor, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
import { ListaDeSecoes } from '../componentes/ListaDeSecoes.tsx';

export const prancheta = 'T-272' as const;

export function TelaDossie() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.documentos.dossie);
  const [periodo, setPeriodo] = useState<string | null>(null);
  const [desmarcadas, setDesmarcadas] = useState<readonly string[] | null>(null);
  const { aviso, simular } = useSimulacaoDeGravacao();
  return (
    <PaginaDaAba
      sobretitulo="T-272"
      titulo="Dossiê de crédito"
      descricao="Monte o PDF para o banco escolhendo o período e as seções."
      leitura={leitura}
    >
      {(conteudo) => {
        const padrao = conteudo.secoes.filter((secao) => secao.marcada === 'sim').map((secao) => secao.id);
        const marcadas = desmarcadas ?? padrao;
        const periodoAtual = periodo ?? conteudo.periodos[0] ?? '';
        return (
          <>
            <Seletor
              rotulo="Período"
              valor={periodoAtual}
              aoMudar={setPeriodo}
              opcoes={conteudo.periodos.map((item) => ({ valor: item, rotulo: item }))}
            />
            <ListaDeSecoes
              secoes={conteudo.secoes}
              marcadas={marcadas}
              aoAlternar={(id) => {
                setDesmarcadas(marcadas.includes(id) ? marcadas.filter((outra) => outra !== id) : [...marcadas, id]);
              }}
            />
            <Cartao titulo="Resumo do dossiê">
              <p className="text-sm leading-5 text-foreground tabular-nums">
                {String(marcadas.length)} seções · ≈ {String(conteudo.paginas)} páginas · {periodoAtual}
              </p>
              {conteudo.loteSemPesagem > 0 ? (
                <p className="text-[13px] leading-[18px] text-muted-foreground">
                  {String(conteudo.loteSemPesagem)} lotes sem pesagem aparecem como estimados (≈) no dossiê.
                </p>
              ) : null}
              <div>
                <Botao disabled={marcadas.length === 0} onClick={simular}>
                  {marcadas.length === 0 ? 'Marque ao menos uma seção' : 'Gerar PDF'}
                </Botao>
              </div>
            </Cartao>
            {aviso}
          </>
        );
      }}
    </PaginaDaAba>
  );
}
