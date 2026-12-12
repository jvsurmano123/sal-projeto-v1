import type { NomeNaFazenda, SugestaoParaAFazenda } from '@central/aplicacao';
import { Botao, SeloDeStatus } from '@central/ui';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { useFazendaDaSessao } from '../../casca';
import {
  AvisoDeJaDecidida,
  AvisoDoEnvio,
  ConteudoDaLeitura,
  diaEHora,
  MotivoDaDecisao,
  useEnvio,
  useSugestaoJaDecidida,
} from '../../comum';
import { useSugestoesDaFazenda } from '../dados/leituras.ts';

const SELO = {
  sugerida: { estado: 'warning', palavra: 'Aguardando a sua decisão' },
  aceita: { estado: 'ok', palavra: 'Aceita · corrigida' },
  recusada: { estado: 'danger', palavra: 'Recusada' },
} as const;

export function quemDecideASugestao(papel: string): string | null {
  return papel === 'admin' || papel === 'gerente' ? null : 'Só o admin ou o gerente da fazenda decide a sugestão.';
}

function nomeDe(nomes: ReadonlyArray<NomeNaFazenda>, id: string | null, padrao: string): string {
  return nomes.find(({ usuarioId }) => usuarioId === id)?.nome ?? padrao;
}

function CartaoDaSugestao(props: {
  readonly sugestao: SugestaoParaAFazenda;
  readonly nomes: ReadonlyArray<NomeNaFazenda>;
  readonly impedimento: string | null;
  readonly aoAceitar: () => void;
  readonly aoRecusar: () => void;
}) {
  const { sugestao, nomes } = props;
  const consultor = nomeDe(nomes, sugestao.sugeridoPor, 'Consultor da Máxima');
  return (
    <li className="flex flex-col gap-3 border border-border bg-card px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Sugestão de correção · {consultor}
        </p>
        <SeloDeStatus {...SELO[sugestao.situacao]} />
      </div>
      <h3 className="font-body text-lg leading-[26px] font-semibold">{sugestao.titulo}</h3>
      <p className="text-sm">{sugestao.descricao}</p>
      <p className="text-sm font-semibold">{sugestao.sugestao}</p>
      {sugestao.decididoEm === null ? null : (
        <p className="text-sm text-muted-foreground">
          {sugestao.situacao === 'aceita'
            ? `Corrigido por sugestão de ${consultor}, aceito por ${nomeDe(nomes, sugestao.decididoPor, 'Pessoa')} em ${diaEHora(sugestao.decididoEm)}. O original fica no histórico.`
            : `Recusado por ${nomeDe(nomes, sugestao.decididoPor, 'Pessoa')} em ${diaEHora(sugestao.decididoEm)}`}
          {sugestao.motivo === null ? '' : ` · ${sugestao.motivo}`}
        </p>
      )}
      {sugestao.situacao !== 'sugerida' ? null : props.impedimento === null ? (
        <div className="flex flex-wrap justify-end gap-3">
          <Botao variante="secundario" onClick={props.aoRecusar}>
            <X aria-hidden="true" className="size-4" />
            Recusar
          </Botao>
          <Botao onClick={props.aoAceitar}>
            <Check aria-hidden="true" className="size-4" />
            Aceitar e corrigir
          </Botao>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{props.impedimento}</p>
      )}
    </li>
  );
}

function CabecalhoDasSugestoes() {
  return (
    <>
      <h2 className="font-display text-2xl leading-[30px] font-semibold">Sugestões do consultor</h2>
      <p className="text-sm text-muted-foreground">
        Aceitar corrige o lançamento na hora e refaz o estoque; o original fica no histórico. Recusar pede um motivo,
        que volta ao consultor.
      </p>
    </>
  );
}

function useRespostaDaSugestao(aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const { fazendaId } = useFazendaDaSessao();
  const { situacao, enviar } = useEnvio(aoGravar);
  const { jaDecidida, comJaDecidida } = useSugestaoJaDecidida();
  const decidir = gestao.decidirSugestao;
  const responder = (id: string, decisao: 'aceita' | 'recusada', motivo: string | null) => {
    if (decidir === undefined) return;
    enviar(comJaDecidida(decidir), { id, comando: { fazendaId, decisao, motivo } });
  };
  return { situacao, responder, jaDecidida };
}

export function SugestoesDoConsultor(props: { readonly pendentes: 'sim' | 'nao' }) {
  const { fazendaId, papel } = useFazendaDaSessao();
  const leitura = useSugestoesDaFazenda(fazendaId);
  const [recusando, setRecusando] = useState<SugestaoParaAFazenda | null>(null);
  const { situacao, responder, jaDecidida } = useRespostaDaSugestao(() => {
    setRecusando(null);
    leitura.atualizar();
  });
  return (
    <>
      {jaDecidida ? <AvisoDeJaDecidida /> : null}
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando as sugestões do consultor">
        {({ sugestoes, nomes }) => {
          const visiveis = sugestoes.filter(
            (sugestao) => (sugestao.situacao === 'sugerida') === (props.pendentes === 'sim'),
          );
          if (visiveis.length === 0) return null;
          return (
            <section aria-label="Sugestões do consultor" className="flex flex-col gap-3">
              <CabecalhoDasSugestoes />
              {jaDecidida ? null : <AvisoDoEnvio situacao={situacao} />}
              <ul className="grid gap-4 lg:grid-cols-2">
                {visiveis.map((sugestao) => (
                  <CartaoDaSugestao
                    key={sugestao.id}
                    sugestao={sugestao}
                    nomes={nomes}
                    impedimento={quemDecideASugestao(papel)}
                    aoAceitar={() => {
                      responder(sugestao.id, 'aceita', null);
                    }}
                    aoRecusar={() => {
                      setRecusando(sugestao);
                    }}
                  />
                ))}
              </ul>
              {recusando === null ? null : (
                <MotivoDaDecisao
                  titulo={recusando.titulo}
                  rotulo="Motivo da recusa (volta ao consultor)"
                  confirmar="Confirmar recusa"
                  situacao={situacao}
                  aoFechar={() => {
                    setRecusando(null);
                  }}
                  aoConfirmar={(motivo) => {
                    responder(recusando.id, 'recusada', motivo);
                  }}
                />
              )}
            </section>
          );
        }}
      </ConteudoDaLeitura>
    </>
  );
}
