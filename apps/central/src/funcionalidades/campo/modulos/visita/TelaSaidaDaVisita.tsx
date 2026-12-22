import { minutosNaFazenda, type FatoDoCampo, type RespostaDoRoteiro, type VisitaNoAparelho } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { CircleCheck, SearchX } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';
import { Link, useNavigate, useParams } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFotoDoLancamento } from '../../componentes/useFotoDoLancamento.ts';
import { useFotoEmRascunho, useGuardaDeRascunhos, useRascunho } from '../../dados/rascunhosDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeNumero } from '../rotina/compartilhado/CaixaDeNumero.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { AlertaDaVisita, AlertaSemGps } from './AlertaSemGps.tsx';
import { duracao, lerKm, localDaVisita, useVisita } from './dadosDaVisita.ts';
import { chaveDaVisita, chaveDoKm, chaveDoPainel, painelNaoSalvo, useNaoSalvos } from './naoSalvos.ts';
import { AvisoSoNaMemoria, NaoSalvosDaVisita } from './NaoSalvosDaVisita.tsx';
import { respondidosNoRoteiro, useRoteiroDaVisita } from './roteiroNoCelular.ts';

export const prancheta = 'T-104' as const;

const KM_DIGITADO = z.object({ inicial: z.string(), final: z.string() });
const KM_VAZIO = { inicial: '', final: '' };

type Odometros = { readonly inicial: number | null; readonly final: number | null };

function oQueFaltaNoKm({ inicial, final }: Odometros): string | undefined {
  if (inicial === null || final === null) return 'Complete os odômetros';
  return final < inicial ? 'O km final está menor que o inicial' : undefined;
}

function Resumo({ visita, minutos }: { readonly visita: VisitaNoAparelho; readonly minutos: number }) {
  const { roteiro, respostas } = useRoteiroDaVisita(visita);
  const { feitos, total } = respondidosNoRoteiro(roteiro, respostas);
  const quantas = (situacao: RespostaDoRoteiro) =>
    [...respostas.values()].filter((resposta) => resposta.situacao === situacao).length;
  const linhas = [
    ['Roteiro', total === 0 ? String(feitos) : `${String(feitos)} de ${String(total)}`],
    ['Problemas · atenção', `${String(quantas('problema'))} · ${String(quantas('atencao'))}`],
    ['Observações', String(visita.observacoes.length)],
    ['Ações geradas', String(visita.acoes.length)],
    ['Tempo na fazenda', duracao(minutos)],
  ] as const;
  return (
    <dl aria-label="Resumo da visita" className="flex flex-col border border-border bg-card">
      {linhas.map(([rotulo, valor]) => (
        <div
          key={rotulo}
          className="flex items-center justify-between border-b border-border px-3 py-3 last:border-b-0"
        >
          <dt className="text-base">{rotulo}</dt>
          <dd className="text-base font-semibold tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

type Fechamento = { readonly km: Odometros; readonly em: string; readonly temFoto: boolean };

function fatosDoKm(visita: VisitaNoAparelho, { km, em, temFoto }: Fechamento): ReadonlyArray<FatoDoCampo> {
  const { visitaId } = visita;
  return [
    ...(visita.kmInicial === null && km.inicial !== null
      ? [{ tipo: 'odometro_inicial' as const, payload: { visitaId, km: km.inicial, fotoRef: null, em } }]
      : []),
    ...(km.final === null || (km.final === visita.kmFinal && !temFoto)
      ? []
      : [{ tipo: 'odometro_final' as const, payload: { visitaId, km: km.final, fotoRef: null, em } }]),
  ];
}

function useEncerrar(visita: VisitaNoAparelho) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  const lancar = useLancar();
  const foto = useFotoDoLancamento(useFotoEmRascunho(chaveDoPainel(visita.visitaId)));
  const { limpar } = useGuardaDeRascunhos();
  const [semGps, setSemGps] = useState(false);
  const [buscando, setBuscando] = useState(false);

  async function encerrar(km: Odometros) {
    setBuscando(true);
    const local = await localDaVisita();
    setBuscando(false);
    setSemGps(local === null);
    if (local === null) return;
    const instante = agora();
    const em = new Date(instante).toISOString();
    for (const fato of fatosDoKm(visita, { km, em, temFoto: foto.foto !== null })) {
      const id = await lancar.enviar(fato);
      if (id === null) return;
      if (fato.tipo === 'odometro_final') await foto.anexarAoEvento(id);
    }
    const tempoNaFazendaMinutos = minutosNaFazenda(visita.abertaEm, instante);
    const id = await lancar.enviar({
      tipo: 'visita_encerrada',
      payload: { visitaId: visita.visitaId, local, em, tempoNaFazendaMinutos },
    });
    if (id === null) return;
    limpar(chaveDaVisita(visita.visitaId));
    void navegar(`/campo/${fazendaId}/visita`);
  }

  return { ...lancar, foto, semGps, buscando, encerrar };
}

type PropsDoRodape = {
  readonly falta: string | undefined;
  readonly ocupado: boolean;
  readonly semKm: boolean;
  readonly aoEncerrar: () => void;
};

function RodapeDaSaida({ falta, ocupado, semKm, aoEncerrar }: PropsDoRodape) {
  return (
    <div className="sticky bottom-0 -mx-4 flex flex-col gap-3 border-t border-border bg-card px-4 pt-3 pb-4">
      <BotaoDeCampo
        onClick={aoEncerrar}
        {...(falta === undefined ? {} : { oQueFalta: falta })}
        {...(ocupado ? { carregando: true } : {})}
      >
        Encerrar visita
      </BotaoDeCampo>
      {semKm ? (
        <button
          type="button"
          onClick={aoEncerrar}
          className="min-h-12 text-base font-semibold underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Encerrar sem km (a visita fica incompleta)
        </button>
      ) : null}
    </div>
  );
}

type PropsDoKmInicial = { readonly texto: string; readonly aoMudar: (texto: string) => void; readonly vazio: boolean };

function KmInicialQueFaltou({ texto, aoMudar, vazio }: PropsDoKmInicial) {
  return (
    <div className="flex flex-col gap-2">
      <CaixaDeNumero rotulo="Km inicial do veículo" unidade="km" valor={texto} aoMudar={aoMudar} />
      {vazio ? (
        <AlertaDaVisita>
          Ficou sem o km da chegada. Olhe a foto do painel, se tirou, ou o seu último abastecimento.
        </AlertaDaVisita>
      ) : null}
    </div>
  );
}

function painelSemKm({ visitaId }: VisitaNoAparelho, foto: string | null, { final }: Odometros) {
  return foto !== null && final === null ? [painelNaoSalvo(visitaId)] : [];
}

function Saida({ visita }: { readonly visita: VisitaNoAparelho }) {
  const { agora } = useCasosDoCampo();
  const encerramento = useEncerrar(visita);
  const naoSalvos = useNaoSalvos(visita);
  const digitado = useRascunho(chaveDoKm(visita.visitaId), KM_DIGITADO);
  const textos = digitado.valor ?? KM_VAZIO;
  const km: Odometros = { inicial: visita.kmInicial ?? lerKm(textos.inicial), final: lerKm(textos.final) };
  const pendentes = [...naoSalvos, ...painelSemKm(visita, encerramento.foto.foto, km)];
  return (
    <>
      <NaoSalvosDaVisita naoSalvos={pendentes} visitaId={visita.visitaId} />
      <Resumo visita={visita} minutos={minutosNaFazenda(visita.abertaEm, agora())} />
      {visita.kmInicial === null ? (
        <KmInicialQueFaltou
          texto={textos.inicial}
          aoMudar={(inicial) => {
            digitado.mudar({ ...textos, inicial });
          }}
          vazio={km.inicial === null}
        />
      ) : null}
      <CaixaDeNumero
        rotulo="Km final do veículo"
        unidade="km"
        valor={textos.final}
        forte
        aoMudar={(final) => {
          digitado.mudar({ ...textos, final });
        }}
      />
      <p className="text-base leading-6 font-semibold">O km da visita aparece quando os dois estiverem preenchidos.</p>
      <FotoDoLancamento rotulo="Foto do painel" foto={encerramento.foto.foto} aoTrocar={encerramento.foto.escolher} />
      <p className="text-base leading-6">
        Sem os dois km, a visita fica <strong className="font-semibold">incompleta</strong>: não é aprovada e não gera a
        despesa de km até você completar.
      </p>
      {encerramento.semGps ? <AlertaSemGps /> : null}
      <AvisoDeErro estado={encerramento.estado} />
      <AvisoSoNaMemoria inicioDaChave={chaveDoPainel(visita.visitaId)} />
      <RodapeDaSaida
        falta={naoSalvos.length > 0 ? 'Salve ou descarte o que falta' : oQueFaltaNoKm(km)}
        ocupado={encerramento.buscando || encerramento.estado.tipo === 'salvando'}
        semKm={pendentes.length === 0 && (km.inicial === null || km.final === null)}
        aoEncerrar={() => {
          void encerramento.encerrar(km);
        }}
      />
    </>
  );
}

export function TelaSaidaDaVisita() {
  const { visitaId } = useParams();
  const { fazendaId, nomeDaFazenda } = useFazendaNoCampo();
  const visita = useVisita(visitaId);
  const voltar = `/campo/${fazendaId}/visita/${visitaId ?? ''}`;
  if (visita === null) {
    return (
      <TelaDoCampo titulo="Visita" voltarPara={`/campo/${fazendaId}/visita`}>
        <EstadoDoCampo icone={SearchX} titulo="Visita não encontrada neste celular">
          Abra a visita pela agenda de hoje ou como avulsa.
        </EstadoDoCampo>
      </TelaDoCampo>
    );
  }
  return (
    <TelaDoCampo titulo={`Visita · ${nomeDaFazenda}`} subtitulo={visita.objetivo} voltarPara={voltar}>
      <h2 className="font-display text-titulo-2 font-semibold">Saída</h2>
      {visita.encerradaEm === null ? (
        <Saida visita={visita} />
      ) : (
        <EstadoDoCampo icone={CircleCheck} titulo="Visita encerrada">
          O encerramento já está no aparelho e sobe quando tiver sinal.{' '}
          <Link to={`/campo/${fazendaId}/visita`} className="font-semibold text-primary underline">
            Voltar para as visitas
          </Link>
        </EstadoDoCampo>
      )}
    </TelaDoCampo>
  );
}
