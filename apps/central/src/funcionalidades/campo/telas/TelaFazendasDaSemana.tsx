import { ApoioDaTela } from '../../casca/componentes/ApoioDaTela.tsx';
import { fotosQueCabem } from '@central/dominio';
import { BotaoDeCampo, CabecalhoDeTela } from '@central/ui';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { useAparelhoDoCampo } from '../dados/useAparelhoDoCampo.ts';
import { usePerfilDoCampo } from './PortaoDoCampo.tsx';
import {
  useBaixarFazendas,
  useFazendasNoCelular,
  type Baixando,
  type FazendaNoCelular,
} from './semana/dadosDaSemana.ts';
import { LinhaDaFazenda } from './semana/LinhaDaFazenda.tsx';

export const prancheta = 'T-104' as const;

const SOBRETITULO = 'text-xs leading-4 font-semibold tracking-widest text-muted-foreground uppercase';
const BYTES_POR_GB = 1_000_000_000;

function EspacoNoCelular() {
  const { aparelho } = useAparelhoDoCampo();
  if (aparelho.cotaEmBytes === null || aparelho.usoEmBytes === null) return null;
  const livre = aparelho.cotaEmBytes - aparelho.usoEmBytes;
  return (
    <dl aria-label="Espaço no celular" className="flex flex-col border border-border bg-card">
      <div className="flex justify-between border-b border-border p-3">
        <dt>Livre no celular</dt>
        <dd className="font-semibold tabular-nums">{`${(livre / BYTES_POR_GB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`}</dd>
      </div>
      <div className="flex justify-between p-3">
        <dt>Cabem de fotos, mais ou menos</dt>
        <dd className="font-semibold tabular-nums">{fotosQueCabem(livre).toLocaleString('pt-BR')}</dd>
      </div>
    </dl>
  );
}

function textoDoBaixando(estado: Baixando): string | null {
  if (estado.tipo === 'baixando') return `Baixando ${String(estado.atual)} de ${String(estado.total)}…`;
  if (estado.tipo === 'parado') return null;
  return estado.falharam.length === 0
    ? 'Pronto: as fazendas marcadas estão no celular.'
    : `Não deu para baixar: ${estado.falharam.join(', ')}. Tente de novo perto do Wi-Fi.`;
}

type PropsDoRodape = {
  readonly marcadas: ReadonlyArray<FazendaNoCelular>;
  readonly estado: Baixando;
  readonly aoBaixar: () => void;
};

function RodapeDaSemana({ marcadas, estado, aoBaixar }: PropsDoRodape) {
  const { conexao } = useCasosDoCampo();
  const falta = conexao.estaOnline() ? undefined : 'Sem sinal: conecte para baixar';
  const aviso = textoDoBaixando(estado);
  return (
    <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card px-4 pt-3 pb-4">
      {aviso === null ? null : (
        <p role="status" className="text-base leading-6 font-semibold">
          {aviso}
        </p>
      )}
      <BotaoDeCampo
        onClick={aoBaixar}
        {...(marcadas.length === 0 ? { oQueFalta: 'Marque as fazendas da semana' } : {})}
        {...(falta === undefined ? {} : { oQueFalta: falta })}
        {...(estado.tipo === 'baixando' ? { carregando: true } : {})}
      >
        {`Baixar ${String(marcadas.length)} fazenda${marcadas.length === 1 ? '' : 's'}`}
      </BotaoDeCampo>
    </div>
  );
}

function ListaDaSemana({ fazendas }: { readonly fazendas: ReadonlyArray<FazendaNoCelular> }) {
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(
    () => new Set(fazendas.filter(({ baixadaEm }) => baixadaEm !== null).map(({ id }) => id)),
  );
  const { estado, baixar } = useBaixarFazendas();
  const escolhidas = fazendas.filter(({ id }) => marcadas.has(id));
  return (
    <>
      <ul aria-label="Fazendas da carteira" className="flex flex-col gap-3">
        {fazendas.map((fazenda) => (
          <LinhaDaFazenda
            key={fazenda.id}
            fazenda={fazenda}
            marcada={marcadas.has(fazenda.id) ? 'sim' : 'nao'}
            aoMarcar={() => {
              setMarcadas((atual) => {
                const nova = new Set(atual);
                if (!nova.delete(fazenda.id)) nova.add(fazenda.id);
                return nova;
              });
            }}
          />
        ))}
      </ul>
      <EspacoNoCelular />
      <p className="flex items-start gap-2 bg-secondary p-3 text-base leading-6">
        <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
        Nada é baixado sozinho (D-189). O que você lançou numa fazenda sobe quando ela for baixada de novo com sinal.
      </p>
      <RodapeDaSemana
        marcadas={escolhidas}
        estado={estado}
        aoBaixar={() => {
          void baixar(escolhidas);
        }}
      />
    </>
  );
}

export function TelaFazendasDaSemana() {
  const navegar = useNavigate();
  const { fazendas } = usePerfilDoCampo();
  const lidas = useFazendasNoCelular();
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <CabecalhoDeTela
        titulo="Fazendas da semana"
        subtitulo="Baixe antes de sair para usar sem sinal"
        acao={<ApoioDaTela densidade="campo" />}
        aoVoltar={() => {
          void navegar('/campo');
        }}
      />
      <main id="conteudo" className="flex grow flex-col gap-4 px-4 pt-4">
        <p className={SOBRETITULO}>{`${String(fazendas.length)} fazendas na sua carteira`}</p>
        <h1 className="font-display text-titulo-2 font-semibold">Quais fazendas vão com você?</h1>
        <p className="text-base leading-6">
          O celular guarda o pacote de cada fazenda marcada: lotes, pastos, cochos, o roteiro, a agenda e as suas ações
          lá. Sem sinal, a visita funciona inteira.
        </p>
        {lidas === null ? (
          <p role="status" className="text-base">
            Lendo o celular…
          </p>
        ) : (
          <ListaDaSemana fazendas={lidas} />
        )}
      </main>
    </div>
  );
}
