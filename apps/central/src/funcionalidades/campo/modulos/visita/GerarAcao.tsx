import type { AreaDaAcaoGerada, ItemDoRoteiroDeVisita } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { z } from 'zod';
import { useRascunho } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeTexto } from '../rotina/compartilhado/CaixaDeTexto.tsx';
import { CampoDeData } from '../rotina/compartilhado/CampoDeData.tsx';
import { EscolhaEmBotoes } from '../rotina/compartilhado/EscolhaEmBotoes.tsx';
import { SeletorNativo } from '../rotina/compartilhado/SeletorNativo.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { chaveDaParte } from './naoSalvos.ts';

const AREAS: ReadonlyArray<{ readonly valor: AreaDaAcaoGerada; readonly rotulo: string }> = [
  { valor: 'rebanho', rotulo: 'Rebanho' },
  { valor: 'nutricao', rotulo: 'Nutrição' },
  { valor: 'pastagem', rotulo: 'Pastagem' },
  { valor: 'sanitario', rotulo: 'Sanitário' },
  { valor: 'gestao', rotulo: 'Gestão' },
];

const PRIORIDADES = [
  { valor: 'baixa', rotulo: 'Baixa' },
  { valor: 'media', rotulo: 'Média' },
  { valor: 'alta', rotulo: 'Alta' },
] as const;

type Prioridade = (typeof PRIORIDADES)[number]['valor'];

type Rascunho = {
  readonly titulo: string;
  readonly responsavelId: string;
  readonly prazo: string;
  readonly area: string;
  readonly prioridade: Prioridade;
};

const esquemaDaAcao: z.ZodType<Rascunho> = z.object({
  titulo: z.string(),
  responsavelId: z.string(),
  prazo: z.string(),
  area: z.string(),
  prioridade: z.enum(['baixa', 'media', 'alta']),
});

function oQueFalta({ titulo, responsavelId, prazo, area }: Rascunho): string | undefined {
  if (titulo.trim() === '') return 'Escreva o que precisa ser feito';
  if (responsavelId === '') return 'Escolha o responsável';
  if (area === '') return 'Escolha a área';
  return prazo === '' ? 'Escolha o prazo' : undefined;
}

function ehArea(valor: string): valor is AreaDaAcaoGerada {
  return AREAS.some((area) => area.valor === valor);
}

type Props = {
  readonly visitaId: string;
  readonly item: ItemDoRoteiroDeVisita;
  readonly aoGerar: () => void;
};

function useGerarAcao({ visitaId, item, aoGerar }: Props) {
  const { gerarId, agora } = useCasosDoCampo();
  const lancar = useLancar();
  const guardado = useRascunho(chaveDaParte(visitaId, item.id, 'acao'), esquemaDaAcao);
  async function gerar(rascunho: Rascunho) {
    if (!ehArea(rascunho.area)) return;
    const id = await lancar.enviar({
      tipo: 'acao_gerada',
      payload: {
        acaoId: gerarId(),
        visitaId,
        itemId: item.id,
        titulo: rascunho.titulo.trim(),
        detalhe: item.pergunta,
        area: rascunho.area,
        prioridade: rascunho.prioridade,
        prazo: rascunho.prazo,
        responsavelId: rascunho.responsavelId,
        em: new Date(agora()).toISOString(),
      },
    });
    if (id === null) return;
    guardado.mudar(null);
    aoGerar();
  }
  return { ...lancar, gerar, guardado };
}

type PropsDosCampos = { readonly rascunho: Rascunho; readonly mudar: (campos: Partial<Rascunho>) => void };

function CamposDaAcao({ rascunho, mudar }: PropsDosCampos) {
  const { campo } = useFazendaNoCampo();
  const pessoas = (campo.foto.consultor?.pessoas ?? []).map(({ usuarioId, nome, papel }) => ({
    valor: usuarioId,
    rotulo: `${nome} · ${papel}`,
  }));
  return (
    <>
      <CaixaDeTexto
        rotulo="O que fazer"
        limite="sem_limite"
        valor={rascunho.titulo}
        aoMudar={(titulo) => {
          mudar({ titulo });
        }}
      />
      <SeletorNativo
        rotulo="Responsável"
        vazio={pessoas.length === 0 ? 'Sincronize para ver as pessoas' : 'Escolha quem faz'}
        opcoes={pessoas}
        valor={rascunho.responsavelId}
        aoEscolher={(responsavelId) => {
          mudar({ responsavelId });
        }}
      />
      <SeletorNativo
        rotulo="Área"
        vazio="Escolha a área"
        opcoes={AREAS}
        valor={rascunho.area}
        aoEscolher={(area) => {
          mudar({ area });
        }}
      />
      <CampoDeData
        rotulo="Prazo"
        valor={rascunho.prazo}
        aoMudar={(prazo) => {
          mudar({ prazo });
        }}
      />
      <EscolhaEmBotoes
        rotulo="Prioridade"
        segmentada
        opcoes={PRIORIDADES}
        valor={rascunho.prioridade}
        aoEscolher={(prioridade) => {
          mudar({ prioridade });
        }}
      />
    </>
  );
}

const RASCUNHO_VAZIO: Rascunho = { titulo: '', responsavelId: '', prazo: '', area: '', prioridade: 'media' };

export function GerarAcao(props: Props) {
  const acao = useGerarAcao(props);
  const rascunho = acao.guardado.valor ?? RASCUNHO_VAZIO;
  const falta = oQueFalta(rascunho);
  return (
    <section aria-label="Gerar ação" className="flex flex-col gap-3 border-l-3 border-primary bg-secondary p-3">
      <CamposDaAcao
        rascunho={rascunho}
        mudar={(campos) => {
          acao.reiniciar();
          const novo = { ...rascunho, ...campos };
          acao.guardado.mudar(JSON.stringify(novo) === JSON.stringify(RASCUNHO_VAZIO) ? null : novo);
        }}
      />
      <BotaoDeCampo
        onClick={() => {
          void acao.gerar(rascunho);
        }}
        {...(falta === undefined ? {} : { oQueFalta: falta })}
        {...(acao.estado.tipo === 'salvando' ? { carregando: true } : {})}
      >
        Gerar ação
      </BotaoDeCampo>
      <AvisoDeErro estado={acao.estado} />
    </section>
  );
}
