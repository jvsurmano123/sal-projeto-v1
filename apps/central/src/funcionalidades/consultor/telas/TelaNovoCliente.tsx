import type { FusoDoBrasil } from '@central/dominio';
import { Botao } from '@central/ui';
import { useRef, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CAMINHOS_DA_MAXIMA, LinkComoBotao } from '../../casca';
import { AvisoDoEnvio, useEnvio, type SituacaoDoEnvio } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { EtapasDoAssistente } from '../componentes/EtapasDoAssistente.tsx';
import {
  achouDuplicado,
  EtapaDasFazendas,
  EtapaDoProdutor,
  EtapaDosSocios,
  rotuloDoDocumento,
  type RascunhoDeCliente,
} from '../componentes/EtapasDoCliente.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { CadastroDeClientes } from '../tipos.ts';

export const prancheta = 'T-120' as const;

const ETAPAS = ['Produtor', 'Sócios', 'Fazendas', 'Revisão'];

const VAZIO: RascunhoDeCliente = { tipo: 'empresa', documento: '', nome: '', socios: [], fazendas: [] };

function oQueFalta(rascunho: RascunhoDeCliente, etapa: number, cadastro: CadastroDeClientes) {
  if (etapa === 0) {
    if (rascunho.documento.trim() === '') return `Informe o ${rotuloDoDocumento(rascunho.tipo)}`;
    if (achouDuplicado(cadastro, rascunho.documento) !== undefined) return 'Documento já cadastrado';
    if (rascunho.nome.trim() === '') return 'Informe o nome do produtor';
  }
  if (etapa === 2 && rascunho.fazendas.length === 0) return 'Adicione uma fazenda';
  return null;
}

function Revisao({ rascunho }: { readonly rascunho: RascunhoDeCliente }) {
  return (
    <dl className="grid max-w-[560px] grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
      <dt className="text-muted-foreground">{rotuloDoDocumento(rascunho.tipo)}</dt>
      <dd>{rascunho.documento}</dd>
      <dt className="text-muted-foreground">Produtor</dt>
      <dd>{rascunho.nome}</dd>
      <dt className="text-muted-foreground">Sócios</dt>
      <dd>{rascunho.socios.join(', ') || 'nenhum'}</dd>
      <dt className="text-muted-foreground">Fazendas</dt>
      <dd>{rascunho.fazendas.map((fazenda) => fazenda.nome).join(', ')}</dd>
    </dl>
  );
}

function DepoisDeSalvar() {
  return (
    <aside className="flex flex-col gap-3 self-start border border-border bg-card p-4">
      <h2 className="font-body text-titulo-3 font-semibold text-foreground">Depois de salvar</h2>
      <ol className="flex flex-col gap-2 text-sm text-foreground">
        <li>1. O gestor recebe um aviso do cliente novo.</li>
        <li>2. Abre o assistente de implantação de cada fazenda (precisa de internet).</li>
        <li>3. No assistente, convida o dono; a fazenda abre quando o mínimo estiver completo.</li>
      </ol>
      <p className="text-[13px] text-muted-foreground">
        Contrato, mensalidade e vigência ficam com o gestor (tela de Contratos).
      </p>
    </aside>
  );
}

type FazendaCriada = { readonly id: string; readonly nome: string; readonly fuso: FusoDoBrasil };

function useCriarCliente(cadastro: CadastroDeClientes, aoAvisar: (aviso: string) => void) {
  const { consultor, gestao } = useCasosDeUso();
  const ids = useRef(new Map<string, string>());
  const [criadas, setCriadas] = useState<ReadonlyArray<FazendaCriada>>([]);
  const idDe = (chave: string) => {
    const existente = ids.current.get(chave);
    if (existente !== undefined) return existente;
    const novo = gestao.novoId();
    ids.current.set(chave, novo);
    return novo;
  };
  const fazendas = useRef<ReadonlyArray<FazendaCriada>>([]);
  const envio = useEnvio(() => {
    setCriadas(fazendas.current);
  });
  const criar = (rascunho: RascunhoDeCliente) => {
    if (cadastro.origem === 'exemplo') {
      aoAvisar('O cliente não foi criado.');
      return;
    }
    const id = idDe('cliente');
    fazendas.current = rascunho.fazendas.map(({ nome, fuso }) => ({ id: idDe(`fazenda:${nome}`), nome, fuso }));
    envio.enviar(consultor.enviarClienteNovo, {
      id,
      comando: {
        tipo: 'cadastrar',
        cliente: {
          id,
          nome: rascunho.nome,
          tipoPessoa: rascunho.tipo === 'pf' ? 'fisica' : 'juridica',
          documento: rascunho.documento,
          fazendas: fazendas.current.map((fazenda) => ({
            fazendaId: fazenda.id,
            nome: fazenda.nome,
            fuso: fazenda.fuso,
          })),
          socios: rascunho.tipo === 'pf' ? [] : rascunho.socios,
        },
      },
    });
  };
  return { criar, criadas, situacao: envio.situacao };
}

function ClienteCriado({ fazendas }: { readonly fazendas: ReadonlyArray<FazendaCriada> }) {
  return (
    <div role="status" className="flex flex-col gap-3 border-l-3 border-status-ok bg-status-ok-soft p-3 text-sm">
      <p className="font-semibold">Cliente criado. Comece a implantação de cada fazenda:</p>
      <div className="flex flex-wrap gap-3">
        {fazendas.map((fazenda) => (
          <LinkComoBotao key={fazenda.id} para={`${CAMINHOS_DA_MAXIMA.implantacao}/${fazenda.id}`}>
            Implantar {fazenda.nome}
          </LinkComoBotao>
        ))}
      </div>
    </div>
  );
}

function BotaoDeCriar(props: {
  readonly situacao: SituacaoDoEnvio;
  readonly criado: 'sim' | 'nao';
  readonly aoCriar: () => void;
}) {
  const enviando = props.situacao.tipo === 'enviando';
  return (
    <Botao disabled={enviando || props.criado === 'sim'} onClick={props.aoCriar}>
      {enviando ? 'Criando…' : 'Criar cliente'}
    </Botao>
  );
}

function CorpoDoNovoCliente({ cadastro }: { readonly cadastro: CadastroDeClientes }) {
  const [rascunho, setRascunho] = useState(VAZIO);
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const { criar, criadas, situacao } = useCriarCliente(cadastro, setAviso);
  const falta = oQueFalta(rascunho, etapa, cadastro);
  const mudar = (parte: Partial<RascunhoDeCliente>) => {
    setRascunho((atual) => ({ ...atual, ...parte }));
  };
  const ultima = etapa === ETAPAS.length - 1;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        <EtapasDoAssistente etapas={ETAPAS} atual={etapa} />
        {etapa === 0 ? (
          <EtapaDoProdutor rascunho={rascunho} mudar={mudar} duplicado={achouDuplicado(cadastro, rascunho.documento)} />
        ) : null}
        {etapa === 1 ? <EtapaDosSocios rascunho={rascunho} mudar={mudar} /> : null}
        {etapa === 2 ? <EtapaDasFazendas rascunho={rascunho} cadastro={cadastro} mudar={mudar} /> : null}
        {ultima ? <Revisao rascunho={rascunho} /> : null}
        <AvisoDeExemplo mensagem={aviso} />
        <AvisoDoEnvio situacao={situacao} />
        {criadas.length > 0 ? <ClienteCriado fazendas={criadas} /> : null}
        <div className="flex flex-wrap gap-3">
          {etapa > 0 ? (
            <Botao
              variante="secundario"
              onClick={() => {
                setEtapa(etapa - 1);
              }}
            >
              Voltar
            </Botao>
          ) : null}
          {ultima ? (
            <BotaoDeCriar
              situacao={situacao}
              criado={criadas.length > 0 ? 'sim' : 'nao'}
              aoCriar={() => {
                criar(rascunho);
              }}
            />
          ) : (
            <Botao
              disabled={falta !== null}
              onClick={() => {
                setEtapa(etapa + 1);
              }}
            >
              {falta ?? 'Avançar'}
            </Botao>
          )}
        </div>
      </div>
      <DepoisDeSalvar />
    </div>
  );
}

export function TelaNovoCliente() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerCadastroDeClientes}
      origemDe={origemDosDados}
      sobretitulo="Carteira › Novo cliente"
      titulo="Novo cliente"
      descricao="Cadastre e já comece a implantação · o gestor é avisado de cada cliente novo. CPF ou CNPJ repetido é bloqueado."
    >
      {(cadastro) => <CorpoDoNovoCliente cadastro={cadastro} />}
    </TelaDeExemplo>
  );
}
