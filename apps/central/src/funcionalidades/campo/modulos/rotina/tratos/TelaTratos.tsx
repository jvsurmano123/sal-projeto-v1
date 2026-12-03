import { areaJaFeitaDoTrato, type PacoteDoCampo } from '@central/dominio';
import { Tractor } from 'lucide-react';
import { EstadoDoCampo } from '../../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { AvisoDeErro } from '../compartilhado/AvisoDeErro.tsx';
import { textoDeQuantidade } from '../compartilhado/numeros.ts';
import { diaPorExtenso } from '../compartilhado/dia.ts';
import { RodapeDaRotina } from '../compartilhado/RodapeDaRotina.tsx';
import { FormularioDoTrato, PlanoDoTrato } from './CartoesDeTrato.tsx';
import { chaveDoTrato, useBaixaDeTrato } from './useBaixaDeTrato.ts';

export const prancheta = 'T-570' as const;

const DIGITOS_DO_MES = 2;

function tratosDoMes(pacote: PacoteDoCampo, hoje: string, retiroId: string | null) {
  const mesAtual = hoje.slice(0, 'AAAA-MM'.length);
  const doRetiro = (pastoId: string) =>
    retiroId === null || pacote.pastos.some(({ id, retiroId: dono }) => id === pastoId && dono === retiroId);
  return pacote.tratos.filter((trato) => {
    const mes = `${String(trato.ano)}-${String(trato.mes).padStart(DIGITOS_DO_MES, '0')}`;
    const pendente = areaJaFeitaDoTrato(pacote, trato) < trato.areaHa;
    return doRetiro(trato.pastoId) && (mes === mesAtual || (mes < mesAtual && pendente));
  });
}

export function TelaTratos() {
  const { campo, retiroId, diaDoLancamento } = useFazendaNoCampo();
  const tratos = tratosDoMes(campo.foto, campo.hoje, retiroId);
  const baixa = useBaixaDeTrato(campo.foto, tratos);
  const aberto = baixa.aberto;
  const insumo = campo.foto.insumos.find(({ id }) => id === aberto?.insumoId)?.nome ?? 'Insumo';

  return (
    <TelaDoCampo
      titulo="Tratos · baixa"
      subtitulo="Do plano de tratos culturais"
      rodape={
        <RodapeDaRotina
          tela="tratos"
          rotulo={`Salvar · ${textoDeQuantidade(baixa.area ?? 0)} ha`}
          confirmacao="Baixa salva"
          estado={baixa.estado}
          oQueFalta={baixa.oQueFalta}
          aoSalvar={baixa.salvar}
        />
      }
    >
      {tratos.length === 0 ? (
        <EstadoDoCampo icone={Tractor} titulo="Nenhum trato no plano deste mês">
          Quando o plano de tratos tiver operação para o mês, ela aparece aqui.
        </EstadoDoCampo>
      ) : (
        <ul aria-label="Operações do plano" className="flex flex-col gap-2.5">
          {tratos.map((trato) => (
            <PlanoDoTrato
              key={chaveDoTrato(trato)}
              pacote={campo.foto}
              trato={trato}
              aberto={aberto !== undefined && chaveDoTrato(aberto) === chaveDoTrato(trato)}
              aoEscolher={() => {
                baixa.escolher(chaveDoTrato(trato));
              }}
            />
          ))}
        </ul>
      )}
      {aberto === undefined ? null : (
        <FormularioDoTrato
          trato={aberto}
          insumo={insumo}
          diaTexto={diaPorExtenso(diaDoLancamento, campo.hoje)}
          areaTexto={baixa.areaTexto}
          quilosTexto={baixa.quilosTexto}
          aoMudarArea={baixa.mudarArea}
          aoMudarQuilos={baixa.mudarQuilos}
        />
      )}
      <p className="text-base leading-5">Pode ser parcial. O plano mostra planejado × feito.</p>
      <AvisoDeErro estado={baixa.estado} />
    </TelaDoCampo>
  );
}
