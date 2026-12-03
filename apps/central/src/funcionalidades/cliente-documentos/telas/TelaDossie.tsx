import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, Seletor, useDadosDaTela, useSimulacaoDeGravacao } from '../../cliente/index.ts';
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
      descricao="PDF para o banco ou a cooperativa, com os números da fazenda e os documentos do cofre. Só quem vê R$."
      leitura={leitura}
    >
      {(conteudo) => {
        const padrao = conteudo.secoes.filter((secao) => secao.marcada === 'sim').map((secao) => secao.id);
        const marcadas = desmarcadas ?? padrao;
        const periodoAtual = periodo ?? conteudo.periodos[0] ?? '';
        return (
          <div className="flex max-w-[528px] flex-col gap-4">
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
            <div className="flex flex-wrap gap-2">
              <Botao variante="secundario" onClick={simular}>
                Pré-visualizar
              </Botao>
              <Botao disabled={marcadas.length === 0} onClick={simular}>
                {marcadas.length === 0 ? 'Marque ao menos uma seção' : 'Gerar PDF'}
              </Botao>
            </div>
            {conteudo.loteSemPesagem > 0 ? (
              <p className="text-[13px] leading-[18px] text-muted-foreground">
                {`Lotação aparece como “≈ estimado” quando houver lote sem pesagem (${String(conteudo.loteSemPesagem)} hoje).`}
              </p>
            ) : null}
            {aviso}
          </div>
        );
      }}
    </PaginaDaAba>
  );
}
