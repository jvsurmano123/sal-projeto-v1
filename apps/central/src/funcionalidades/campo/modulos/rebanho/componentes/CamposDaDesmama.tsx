import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { LOTE_NOVO, type SituacaoDaDesmama, type ValoresDaDesmama } from '../regrasDaDesmama.ts';
import { CampoDeCabecas } from './CampoDeCabecas.tsx';
import { CampoDeSelecao } from '../../../componentes/CampoDeSelecao.tsx';
import { LinhaDoLote } from './LinhaDoLote.tsx';
import { LoteEDia } from './LoteEDia.tsx';

export type PropsCamposDaDesmama = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly valores: ValoresDaDesmama;
  readonly situacao: SituacaoDaDesmama;
  readonly mudar: (mudanca: Partial<ValoresDaDesmama>) => void;
};

function Origem({ foto, lotes, valores, situacao, mudar }: PropsCamposDaDesmama) {
  return (
    <>
      <LoteEDia
        lotes={lotes}
        valor={valores.loteId}
        aoMudar={(loteId) => {
          mudar({ loteId, linhaId: '', paraId: '' });
        }}
      />
      <LinhaDoLote
        foto={foto}
        lote={situacao.lote}
        valor={valores.linhaId}
        aoMudar={(linhaId) => {
          mudar({ linhaId, paraId: '' });
        }}
        rotulo="Linha do lote"
      />
      <CampoDeCabecas
        rotulo="Quantos mudam"
        valor={valores.quantidade}
        aoMudar={(quantidade) => {
          mudar({ quantidade });
        }}
        erro={situacao.erroDaQuantidade}
      />
    </>
  );
}

function Destino({ lotes, valores, situacao, mudar }: PropsCamposDaDesmama) {
  const categoria = situacao.categorias.find(({ id }) => id === valores.paraId);
  const nomeDoLote = situacao.lote?.nome ?? 'lote';
  return (
    <>
      <CampoDeSelecao
        rotulo="Categoria nova"
        valor={valores.paraId}
        aoMudar={(paraId) => {
          mudar({ paraId });
        }}
        vazio="Escolha a categoria"
        opcoes={situacao.categorias.map((nova) => ({ valor: nova.id, rotulo: nova.nome }))}
      />
      {categoria !== undefined && situacao.cabecas !== null && situacao.cabecas > 0 ? (
        <p className="flex justify-between gap-2 border border-border bg-card p-3.5 text-base leading-5">
          <span>{`${numero(situacao.cabecas)} cab`}</span>
          <span className="font-semibold">{`→ ${categoria.nome}`}</span>
        </p>
      ) : null}
      {valores.modo === 'mudanca_categoria' ? null : (
        <>
          <CampoDeSelecao
            rotulo="Para qual lote vão?"
            valor={valores.destinoId}
            aoMudar={(destinoId) => {
              mudar({ destinoId, novoNome: destinoId === LOTE_NOVO ? valores.novoNome : '' });
            }}
            vazio="Fica no mesmo lote"
            opcoes={[
              ...lotes.filter(({ id }) => id !== valores.loteId).map((lote) => ({ valor: lote.id, rotulo: lote.nome })),
              { valor: LOTE_NOVO, rotulo: 'Novo lote…' },
            ]}
            dica={`Os animais que não mudam ficam no ${nomeDoLote}. Para mudar de pasto, faça uma transferência depois.`}
          />
          {valores.destinoId === LOTE_NOVO ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-base leading-5 font-semibold">Nome do lote novo</span>
              <input
                type="text"
                value={valores.novoNome}
                placeholder="Ex.: Desmama 4"
                onChange={({ target }) => {
                  mudar({ novoNome: target.value });
                }}
                className="h-14 border-2 border-input bg-card px-3.5 text-base focus-visible:border-foreground focus-visible:outline-none"
              />
            </label>
          ) : null}
        </>
      )}
    </>
  );
}

export function CamposDaDesmama(props: PropsCamposDaDesmama) {
  return (
    <>
      <Origem {...props} />
      <Destino {...props} />
    </>
  );
}
