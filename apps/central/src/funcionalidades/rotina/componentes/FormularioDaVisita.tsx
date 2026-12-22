import type { Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Entrada, Escolha, Gaveta, useEnvio, useFazendasDaCarteira } from '../../comum';
import { ROTEIRO_EM_BRANCO } from '../textos.ts';

type Campos = {
  readonly id: string;
  readonly fazendaId: string;
  readonly dia: string;
  readonly hora: string;
  readonly objetivo: string;
};

function novaVisita(
  campos: Campos,
  roteiro: Visita['roteiro'],
): Pick<Visita, 'id' | 'fazendaId' | 'dia' | 'hora' | 'objetivo' | 'roteiro'> {
  return { ...campos, objetivo: campos.objetivo.trim(), roteiro };
}

type Props = {
  readonly dia: string;
  readonly fazendaId?: string;
  readonly aoFechar: () => void;
  readonly aoGravar: () => void;
};

function useFormularioDaVisita(dia: string, fazendaIdFixa: string | undefined, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const { fazendas } = useFazendasDaCarteira();
  const { situacao, enviar } = useEnvio(aoGravar);
  const [campos, setCampos] = useState<Campos>(() => ({
    id: gestao.novoId(),
    fazendaId: fazendaIdFixa ?? '',
    dia,
    hora: '07:30',
    objetivo: '',
  }));
  const fazendaId = fazendaIdFixa ?? (campos.fazendaId === '' ? (fazendas[0]?.fazendaId ?? '') : campos.fazendaId);
  return {
    campos: { ...campos, fazendaId },
    fazendas,
    situacao,
    mudar: (mudanca: Partial<Campos>) => {
      setCampos((anterior) => ({ ...anterior, ...mudanca }));
    },
    agendar: () => {
      const visita = novaVisita(
        { ...campos, fazendaId },
        gestao.lerRoteirosPublicados === undefined ? ROTEIRO_EM_BRANCO : [],
      );
      enviar(gestao.enviarVisita, { id: campos.id, comando: { tipo: 'agendar', visita } });
    },
  };
}

export function FormularioDaVisita({ dia, fazendaId, aoFechar, aoGravar }: Props) {
  const { campos, fazendas, situacao, mudar, agendar } = useFormularioDaVisita(dia, fazendaId, aoGravar);
  const completo = campos.fazendaId !== '' && campos.objetivo.trim() !== '';
  return (
    <Gaveta
      titulo="Nova visita"
      aoFechar={aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao disabled={!completo} carregando={situacao.tipo === 'enviando'} onClick={agendar}>
            Agendar visita
          </Botao>
        </>
      }
    >
      <Escolha
        rotulo="Fazenda"
        valor={campos.fazendaId}
        disabled={fazendaId !== undefined}
        opcoes={fazendas.map(({ fazendaId, nome }) => ({ valor: fazendaId, rotulo: nome }))}
        aoMudar={(novo) => {
          mudar({ fazendaId: novo });
        }}
      />
      <Entrada
        rotulo="Dia"
        type="date"
        valor={campos.dia}
        aoMudar={(novo) => {
          mudar({ dia: novo });
        }}
      />
      <Entrada
        rotulo="Hora"
        type="time"
        valor={campos.hora}
        aoMudar={(hora) => {
          mudar({ hora });
        }}
      />
      <Entrada
        rotulo="Objetivo"
        valor={campos.objetivo}
        placeholder="Visita mensal"
        aoMudar={(objetivo) => {
          mudar({ objetivo });
        }}
      />
      <AvisoDoEnvio situacao={situacao} />
    </Gaveta>
  );
}
