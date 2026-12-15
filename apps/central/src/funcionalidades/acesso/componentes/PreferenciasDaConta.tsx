import {
  canalLigadoEmTodos,
  comCanalEmTodos,
  TEMAS_DA_PESSOA,
  type CanalDoAviso,
  type PreferenciasDoUsuario,
  type TemaDaPessoa,
} from '@central/dominio';
import { Botao } from '@central/ui';
import { useState, type ReactNode } from 'react';
import { Cartao, Escolha, Marcador } from '../../comum';
import { CartaoDoAvisoNesteAparelho } from './AvisoNesteAparelho.tsx';
import {
  usePreferenciasDaConta,
  useServicosDaConta,
  type MensagemDasPreferencias,
  type OrigemDasPreferencias,
  type LeituraDosServicos,
} from '../dados/usePreferenciasDaConta.ts';

const ROTULO_DO_TEMA: Readonly<Record<TemaDaPessoa, string>> = {
  aparelho: 'Seguir o aparelho',
  claro: 'Claro',
  escuro: 'Escuro',
};

const TEMAS = TEMAS_DA_PESSOA.map((valor) => ({ valor, rotulo: ROTULO_DO_TEMA[valor] }));

const CANAIS: ReadonlyArray<{ readonly canal: CanalDoAviso; readonly rotulo: string }> = [
  { canal: 'central', rotulo: 'Avisos dentro da Central' },
  { canal: 'push', rotulo: 'Aviso no celular' },
  { canal: 'email', rotulo: 'E-mail' },
  { canal: 'whatsapp', rotulo: 'WhatsApp' },
];

function textoDosCanais(servicos: LeituraDosServicos): string {
  if (servicos === null) return 'Lendo os canais ligados…';
  if (servicos === 'nao_confirmado') return 'Avisos dentro da Central. Não foi possível confirmar os canais externos.';
  const ligados = [
    servicos.email ? 'e-mail' : null,
    servicos.push ? 'push' : null,
    servicos.whatsapp ? 'WhatsApp' : null,
  ].filter((canal): canal is string => canal !== null);
  if (ligados.length === 0) return 'Avisos dentro da Central. Nenhum canal externo está ligado.';
  if (ligados.length === 1) return `Avisos dentro da Central e por ${ligados[0] ?? ''}.`;
  return `Avisos dentro da Central e por ${ligados.slice(0, -1).join(', ')} e ${ligados.at(-1) ?? ''}.`;
}

const SO_GUARDADAS = 'Preferências guardadas na sua conta.';
const CANAIS_SO_GUARDADOS = 'Canais guardados na sua conta.';

export type AvisoNoCelular = 'mostrar' | 'esconder';

function ehTema(valor: string): valor is TemaDaPessoa {
  return TEMAS_DA_PESSOA.some((tema) => tema === valor);
}

function MensagemDaGravacao({ mensagem }: { readonly mensagem: MensagemDasPreferencias | null }) {
  if (mensagem === null) return null;
  const cor =
    mensagem.tipo === 'feito' ? 'border-status-info bg-status-info-soft' : 'border-destructive bg-status-danger-soft';
  return (
    <p role="status" className={`border-l-3 p-3 text-sm leading-5 text-foreground ${cor}`}>
      {mensagem.texto}
    </p>
  );
}

function ComPreferencias(props: {
  readonly origem: OrigemDasPreferencias;
  readonly titulo: string;
  readonly textoDoFeito: string;
  readonly children: (
    preferencias: PreferenciasDoUsuario,
    salvar: (novas: Omit<PreferenciasDoUsuario, 'versao'>) => void,
    salvando: 'sim' | 'nao',
  ) => ReactNode;
}) {
  const { estado, mensagem, salvando, salvar } = usePreferenciasDaConta(props.origem, props.textoDoFeito);
  return (
    <Cartao titulo={props.titulo}>
      {estado.tipo === 'lendo' ? <p className="text-sm text-muted-foreground">Abrindo as preferências…</p> : null}
      {estado.tipo === 'falhou' ? <MensagemDaGravacao mensagem={{ tipo: 'falha', texto: estado.texto }} /> : null}
      {estado.tipo === 'pronto' ? props.children(estado.preferencias, salvar, salvando) : null}
      <MensagemDaGravacao mensagem={mensagem} />
    </Cartao>
  );
}

function CamposDasPreferencias(props: {
  readonly preferencias: PreferenciasDoUsuario;
  readonly avisoNoCelular: AvisoNoCelular;
  readonly salvando: 'sim' | 'nao';
  readonly salvar: (novas: Omit<PreferenciasDoUsuario, 'versao'>) => void;
}) {
  const [tema, setTema] = useState(props.preferencias.tema);
  const [fotos, setFotos] = useState(props.preferencias.fotosSoNoWifi);
  const [push, setPush] = useState(canalLigadoEmTodos(props.preferencias.canais, 'push'));
  return (
    <>
      <Escolha
        rotulo="Tema"
        valor={tema}
        opcoes={TEMAS}
        aoMudar={(valor) => {
          if (ehTema(valor)) setTema(valor);
        }}
      />
      <Marcador rotulo="Enviar fotos só no Wi-Fi" checked={fotos} aoMudar={setFotos} />
      {props.avisoNoCelular === 'mostrar' ? (
        <Marcador rotulo="Receber avisos no celular" checked={push} aoMudar={setPush} />
      ) : null}
      <div>
        <Botao
          carregando={props.salvando === 'sim'}
          textoCarregando="Salvando…"
          onClick={() => {
            const canais = comCanalEmTodos(props.preferencias.canais, 'push', push ? 'liga' : 'desliga');
            props.salvar({
              tema,
              fotosSoNoWifi: fotos,
              canais: props.avisoNoCelular === 'mostrar' ? canais : props.preferencias.canais,
            });
          }}
        >
          Salvar preferências
        </Botao>
      </div>
    </>
  );
}

export function CartaoDasPreferencias(props: {
  readonly origem: OrigemDasPreferencias;
  readonly avisoNoCelular: AvisoNoCelular;
}) {
  return (
    <ComPreferencias origem={props.origem} titulo="Preferências" textoDoFeito={SO_GUARDADAS}>
      {(preferencias, salvar, salvando) => (
        <CamposDasPreferencias
          preferencias={preferencias}
          avisoNoCelular={props.avisoNoCelular}
          salvando={salvando}
          salvar={salvar}
        />
      )}
    </ComPreferencias>
  );
}

function CamposDosCanais(props: {
  readonly preferencias: PreferenciasDoUsuario;
  readonly servicos: LeituraDosServicos;
  readonly salvando: 'sim' | 'nao';
  readonly salvar: (novas: Omit<PreferenciasDoUsuario, 'versao'>) => void;
}) {
  const [ligados, setLigados] = useState(() =>
    CANAIS.filter(({ canal }) => canalLigadoEmTodos(props.preferencias.canais, canal)).map(({ canal }) => canal),
  );
  return (
    <>
      <p className="text-sm text-muted-foreground">{textoDosCanais(props.servicos)}</p>
      {CANAIS.map(({ canal, rotulo }) => (
        <Marcador
          key={canal}
          rotulo={rotulo}
          checked={ligados.includes(canal)}
          aoMudar={(marcado) => {
            setLigados((atual) => (marcado ? [...atual, canal] : atual.filter((item) => item !== canal)));
          }}
        />
      ))}
      <div>
        <Botao
          carregando={props.salvando === 'sim'}
          textoCarregando="Salvando…"
          onClick={() => {
            const canais = CANAIS.reduce(
              (atual, { canal }) => comCanalEmTodos(atual, canal, ligados.includes(canal) ? 'liga' : 'desliga'),
              props.preferencias.canais,
            );
            props.salvar({ ...props.preferencias, canais });
          }}
        >
          Salvar canais
        </Botao>
      </div>
    </>
  );
}

export function CartaoDosCanaisDeAviso({ origem }: { readonly origem: OrigemDasPreferencias }) {
  const servicos = useServicosDaConta(origem);
  return (
    <>
      <ComPreferencias origem={origem} titulo="Canais de aviso" textoDoFeito={CANAIS_SO_GUARDADOS}>
        {(preferencias, salvar, salvando) => (
          <CamposDosCanais preferencias={preferencias} servicos={servicos} salvando={salvando} salvar={salvar} />
        )}
      </ComPreferencias>
      <CartaoDoAvisoNesteAparelho origem={origem} />
    </>
  );
}
