import { useParams } from 'react-router';
import { CabecalhoDaAba, MolduraDaAba } from '../../cliente/index.ts';
import { ConteudoDaLeitura } from '../../comum';
import { ListaDeSocios } from '../componentes/ListaDeSocios.tsx';
import { RECUSA_DOS_SOCIOS, useSociosDoCliente } from '../dados/useSociosDoCliente.ts';

export const prancheta = 'T-286' as const;

const EXPLICACAO =
  'O sócio ligado vê R$, o PBC e aprova como dono, mesmo que alguém desligue essas permissões na linha dele (D-1042).';

function Recusa() {
  return (
    <p
      role="alert"
      className="max-w-[560px] border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground"
    >
      {RECUSA_DOS_SOCIOS}
    </p>
  );
}

export function TelaSocios() {
  const { fazendaId = '' } = useParams();
  const { leitura, envio, aviso, ligar } = useSociosDoCliente(fazendaId);
  const { situacao } = leitura;
  const recusada = situacao.tipo === 'falhou' && situacao.erro.codigo === 'sem_permissao';
  return (
    <MolduraDaAba>
      <CabecalhoDaAba sobretitulo={prancheta} titulo="Sócios" descricao={EXPLICACAO} />
      {aviso === null ? null : (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {aviso}
        </p>
      )}
      {recusada ? (
        <Recusa />
      ) : (
        <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os sócios">
          {(conteudo) => <ListaDeSocios conteudo={conteudo} envio={envio} aoLigar={ligar} />}
        </ConteudoDaLeitura>
      )}
    </MolduraDaAba>
  );
}
