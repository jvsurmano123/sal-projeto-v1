import { Botao } from '@central/ui';
import { textoDoNumero } from '../../comum';
import type { LinhaDaComposicaoNaImplantacao, LoteDaImplantacao, OpcaoComId } from '../tipos.ts';
import { CampoDeLinha, EscolhaDeLinha } from './LinhasDaImplantacao.tsx';

export type MudarLinhaDaComposicao = (
  loteId: string,
  linhaId: string,
  parte: Partial<LinhaDaComposicaoNaImplantacao>,
) => void;

type PropsDaLinhaDoLote = {
  readonly lote: LoteDaImplantacao;
  readonly lotes: ReadonlyArray<LoteDaImplantacao>;
  readonly pastos: ReadonlyArray<OpcaoComId>;
  readonly categorias: ReadonlyArray<OpcaoComId>;
  readonly racas: ReadonlyArray<OpcaoComId>;
  readonly aoMudar: (id: string, parte: Partial<LoteDaImplantacao>) => void;
  readonly aoMudarLinha: MudarLinhaDaComposicao;
  readonly aoSomarLinha: (loteId: string) => void;
  readonly aoTirarLinha: (loteId: string, linhaId: string) => void;
  readonly aoRemover: (id: string) => void;
};

function FimDaLinhaDaComposicao(
  props: PropsDaLinhaDoLote & {
    readonly linha: LinhaDaComposicaoNaImplantacao;
    readonly rotulo: string;
    readonly mudar: (parte: Partial<LinhaDaComposicaoNaImplantacao>) => void;
  },
) {
  const { lote, linha } = props;
  return (
    <>
      <label className="flex min-h-11 items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={linha.eraEstimada || linha.era === ''}
          disabled={linha.era === ''}
          onChange={(evento) => {
            props.mudar({ eraEstimada: evento.target.checked });
          }}
        />
        Era estimada
      </label>
      {lote.composicao.length > 1 ? (
        <Botao
          variante="secundario"
          aria-label={`Tirar ${props.rotulo}`}
          onClick={() => {
            props.aoTirarLinha(lote.id, linha.id);
          }}
        >
          Tirar
        </Botao>
      ) : (
        <span />
      )}
    </>
  );
}

function LinhaDaComposicao(
  props: PropsDaLinhaDoLote & { readonly linha: LinhaDaComposicaoNaImplantacao; readonly ordem: number },
) {
  const { lote, linha } = props;
  const rotulo = `${lote.nome === '' ? 'lote novo' : lote.nome}, linha ${String(props.ordem + 1)}`;
  const mudar = (parte: Partial<LinhaDaComposicaoNaImplantacao>) => {
    props.aoMudarLinha(lote.id, linha.id, parte);
  };
  return (
    <div className="grid grid-cols-2 items-center gap-2 md:grid-cols-[1.5fr_0.8fr_1fr_1.2fr_auto_auto]">
      <EscolhaDeLinha
        rotulo={`Categoria de ${rotulo}`}
        valor={linha.categoria}
        opcoes={[
          { valor: '', rotulo: 'Escolha a categoria' },
          ...props.categorias.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
        ]}
        aoMudar={(categoria) => {
          mudar({ categoria });
        }}
      />
      <CampoDeLinha
        rotulo={`Cabeças de ${rotulo}`}
        tipo="number"
        valor={String(linha.cabecas)}
        aoMudar={(texto) => {
          mudar({ cabecas: Number(texto) });
        }}
      />
      <CampoDeLinha
        rotulo={`Era (mês de nascimento) de ${rotulo}`}
        tipo="month"
        valor={linha.era}
        aoMudar={(era) => {
          mudar({ era });
        }}
      />
      <EscolhaDeLinha
        rotulo={`Raça de ${rotulo}`}
        valor={linha.raca}
        opcoes={[
          { valor: '', rotulo: 'Raça não informada' },
          ...props.racas.map(({ id, nome }) => ({ valor: id, rotulo: nome })),
        ]}
        aoMudar={(raca) => {
          mudar({ raca });
        }}
      />
      <FimDaLinhaDaComposicao {...props} rotulo={rotulo} mudar={mudar} />
    </div>
  );
}

function LinhaDoLote(props: PropsDaLinhaDoLote) {
  const { lote } = props;
  const ocupados = props.lotes.filter((outro) => outro.id !== lote.id).map((outro) => outro.pasto);
  const pastos = [
    { valor: '', rotulo: 'Escolha o pasto' },
    ...props.pastos.map(({ id, nome }): { valor: string; rotulo: string; bloqueada?: 'sim' } =>
      ocupados.includes(id) ? { valor: id, rotulo: nome, bloqueada: 'sim' } : { valor: id, rotulo: nome },
    ),
  ];
  const total = lote.composicao.reduce((soma, linha) => soma + linha.cabecas, 0);
  return (
    <li className="flex flex-col gap-2 border-t border-border py-3">
      <div className="grid grid-cols-2 items-center gap-2 md:grid-cols-[1.5fr_1.5fr_auto_auto]">
        <CampoDeLinha
          rotulo={`Nome do lote ${lote.nome}`}
          valor={lote.nome}
          aoMudar={(nome) => {
            props.aoMudar(lote.id, { nome });
          }}
        />
        <EscolhaDeLinha
          rotulo={`Pasto de ${lote.nome}`}
          valor={lote.pasto}
          opcoes={pastos}
          aoMudar={(pasto) => {
            props.aoMudar(lote.id, { pasto });
          }}
        />
        <span className="text-sm tabular-nums text-foreground">{textoDoNumero(total)} cab</span>
        <Botao
          variante="secundario"
          aria-label={`Remover ${lote.nome}`}
          onClick={() => {
            props.aoRemover(lote.id);
          }}
        >
          Remover
        </Botao>
      </div>
      {lote.composicao.map((linha, ordem) => (
        <LinhaDaComposicao key={linha.id} {...props} linha={linha} ordem={ordem} />
      ))}
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            props.aoSomarLinha(lote.id);
          }}
        >
          Somar outra categoria a {lote.nome === '' ? 'este lote' : lote.nome}
        </Botao>
      </div>
    </li>
  );
}

export function LinhasDosLotes(props: Omit<PropsDaLinhaDoLote, 'lote'>) {
  return (
    <ul aria-label="Lotes em massa">
      {props.lotes.map((lote) => (
        <LinhaDoLote key={lote.id} {...props} lote={lote} />
      ))}
    </ul>
  );
}
