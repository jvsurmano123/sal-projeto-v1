import { roteiroVigente } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { FotoDoLancamento } from '../../componentes/FotoDoLancamento.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFotoDoLancamento } from '../../componentes/useFotoDoLancamento.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { useFotoEmRascunho, useGuardaDeRascunhos, useRascunho } from '../../dados/rascunhosDoCampo.tsx';
import { useCasosDoCampo } from '../../dados/ProvedorDoCampo.tsx';
import { AvisoDeErro } from '../rotina/compartilhado/AvisoDeErro.tsx';
import { CaixaDeNumero } from '../rotina/compartilhado/CaixaDeNumero.tsx';
import { useLancar } from '../rotina/compartilhado/useLancar.ts';
import { AvisoDeEspaco } from './AvisoDeEspaco.tsx';
import { AlertaSemGps } from './AlertaSemGps.tsx';
import { AntesDeEntrar } from './AntesDeEntrar.tsx';
import { horaNaFazenda, lerKm, localDaVisita } from './dadosDaVisita.ts';
import { chaveDaChegada, useApagarChegadasAntigas } from './naoSalvos.ts';
import { AvisoSoNaMemoria } from './NaoSalvosDaVisita.tsx';
import { usePreparo } from './preparoNoCelular.ts';

export const prancheta = 'T-104' as const;

const OBJETIVO_DA_AVULSA = 'Visita avulsa';
const TEXTO = z.string();
const NENHUMA: ReadonlyArray<string> = [];

function useVisitaDaAgenda() {
  const { campo } = useFazendaNoCampo();
  const [parametros] = useSearchParams();
  const agendaId = parametros.get('agenda');
  const { gerarId } = useCasosDoCampo();
  const agendada = campo.foto.consultor?.agenda.find((item) => item.id === agendaId) ?? null;
  const [novoId] = useState(gerarId);
  if (agendada === null) return { agendaId: null, visitaId: novoId, objetivo: OBJETIVO_DA_AVULSA, hora: null };
  const { id, objetivo, hora } = agendada;
  return { agendaId: id, visitaId: id, objetivo, hora };
}

function useCheckin() {
  const navegar = useNavigate();
  const { fazendaId, campo } = useFazendaNoCampo();
  const { agora } = useCasosDoCampo();
  const lancar = useLancar();
  const visita = useVisitaDaAgenda();
  const chave = chaveDaChegada({ fazendaId, dia: campo.hoje, agendaId: visita.agendaId });
  const foto = useFotoDoLancamento(useFotoEmRascunho(`${chave}painel`));
  const km = useRascunho(`${chave}km`, TEXTO);
  const { limpar } = useGuardaDeRascunhos();
  useApagarChegadasAntigas(fazendaId, campo.hoje);
  const roteiros = usePreparo()?.roteiros ?? [];
  const [semGps, setSemGps] = useState(false);
  const [buscando, setBuscando] = useState(false);

  async function fazerCheckin() {
    const kmInicial = lerKm(km.valor ?? '');
    setBuscando(true);
    const local = await localDaVisita();
    setBuscando(false);
    setSemGps(local === null);
    if (local === null) return;
    const instante = agora();
    const roteiro = roteiroVigente(roteiros, instante);
    const id = await lancar.enviar({
      tipo: 'visita_aberta',
      payload: {
        visitaId: visita.visitaId,
        objetivo: visita.objetivo,
        hora: visita.hora ?? horaNaFazenda(instante, campo.foto.fuso),
        local,
        em: new Date(instante).toISOString(),
        ...(kmInicial === null ? {} : { kmInicial }),
        ...(roteiro === null ? {} : { roteiroVersaoId: roteiro.versaoId }),
      },
    });
    if (id === null) return;
    await foto.anexarAoEvento(id);
    limpar(chave);
    void navegar(`/campo/${fazendaId}/visita/${visita.visitaId}`);
  }

  const ocupado = buscando || lancar.estado.tipo === 'salvando';
  return { ...lancar, foto, km, chave, visita, semGps, ocupado, fazerCheckin };
}

type PropsDoRodape = { readonly envio: 'livre' | 'ocupado'; readonly aoClicar: () => void };

function RodapeDoCheckin({ envio, aoClicar }: PropsDoRodape) {
  return (
    <div className="border-t border-border bg-card px-4 pt-3 pb-4">
      <BotaoDeCampo className="w-full" onClick={aoClicar} {...(envio === 'ocupado' ? { carregando: true } : {})}>
        Fazer check-in
      </BotaoDeCampo>
    </div>
  );
}

export function TelaChegadaDaVisita() {
  const { fazendaId, nomeDaFazenda } = useFazendaNoCampo();
  const checkin = useCheckin();
  return (
    <TelaDoCampo
      titulo={`Visita · ${nomeDaFazenda}`}
      subtitulo={checkin.visita.objetivo}
      voltarPara={`/campo/${fazendaId}/visita`}
      rodape={
        <RodapeDoCheckin
          envio={checkin.ocupado ? 'ocupado' : 'livre'}
          aoClicar={() => {
            void checkin.fazerCheckin();
          }}
        />
      }
    >
      <h2 className="font-display text-titulo-2 font-semibold">Chegada</h2>
      <p className="text-base leading-6">O GPS marca a chegada quando você fizer o check-in. Funciona sem sinal.</p>
      <CaixaDeNumero
        rotulo="Km inicial do veículo"
        unidade="km"
        valor={checkin.km.valor ?? ''}
        forte
        aoMudar={(texto) => {
          checkin.reiniciar();
          checkin.km.mudar(texto === '' ? null : texto);
        }}
      />
      <AvisoDeEspaco />
      <FotoDoLancamento rotulo="Foto do painel" foto={checkin.foto.foto} aoTrocar={checkin.foto.escolher} />
      <AvisoSoNaMemoria inicioDaChave={checkin.chave} />
      {checkin.semGps ? <AlertaSemGps /> : null}
      <AvisoDeErro estado={checkin.estado} />
      <AntesDeEntrar visitaId={null} geradasAgora={NENHUMA} inicio="aberto" />
    </TelaDoCampo>
  );
}
