import type { DadosDosLotesDaTelaDeRebanho, SituacaoDoLoteDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { CartoesDosLotes, TabelaDosLotes } from '../componentes/TabelaDosLotes.tsx';
import { ResumoDosLotes } from '../componentes/ResumoDosLotes.tsx';
import { useAcoesDoLote } from '../componentes/useAcoesDoLote.tsx';
import { DialogoDeAcao } from '../componentes/DialogoDeAcao.tsx';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-210' as const;

type Filtros = {
  readonly retiro: string;
  readonly categoria: string;
  readonly situacao: string;
  readonly de: string;
  readonly ate: string;
};

const SEM_FILTROS: Filtros = { retiro: '', categoria: '', situacao: '', de: '', ate: '' };

const SITUACOES: readonly { readonly valor: SituacaoDoLoteDaTelaDeRebanho; readonly rotulo: string }[] = [
  { valor: 'enviado', rotulo: 'Enviado' },
  { valor: 'nao-enviado', rotulo: 'Não enviado' },
  { valor: 'reversao-pendente', rotulo: 'Reversão pendente' },
  { valor: 'com-problema', rotulo: 'Com problema' },
];

function comTodos(rotulo: string, opcoes: readonly string[]) {
  return [{ valor: '', rotulo }, ...opcoes.map((opcao) => ({ valor: opcao, rotulo: opcao }))];
}

function FiltrosDosLotes(props: {
  readonly lotes: DadosDosLotesDaTelaDeRebanho;
  readonly filtros: Filtros;
  readonly aoMudar: (filtros: Filtros) => void;
}) {
  const { filtros, aoMudar } = props;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Seletor
        rotulo="Retiro"
        valor={filtros.retiro}
        opcoes={comTodos('Todos os retiros', props.lotes.retiros)}
        aoMudar={(retiro) => {
          aoMudar({ ...filtros, retiro });
        }}
      />
      <Seletor
        rotulo="Categoria"
        valor={filtros.categoria}
        opcoes={comTodos('Todas', props.lotes.categorias)}
        aoMudar={(categoria) => {
          aoMudar({ ...filtros, categoria });
        }}
      />
      <Seletor
        rotulo="Situação"
        valor={filtros.situacao}
        opcoes={[{ valor: '', rotulo: 'Todas' }, ...SITUACOES]}
        aoMudar={(situacao) => {
          aoMudar({ ...filtros, situacao });
        }}
      />
      {(['de', 'ate'] as const).map((campo) => (
        <label key={campo} className="flex flex-col gap-1.5 text-[13px] leading-4 font-medium text-foreground">
          {campo === 'de' ? 'Criado de' : 'Criado até'}
          <input
            type="date"
            value={filtros[campo]}
            onChange={(evento) => {
              aoMudar({ ...filtros, [campo]: evento.target.value });
            }}
            className="h-11 border border-input bg-card px-3 text-sm font-normal lg:h-10"
          />
        </label>
      ))}
    </div>
  );
}

function filtrar(conjunto: DadosDosLotesDaTelaDeRebanho, filtros: Filtros) {
  return conjunto.lotes.filter(
    (lote) =>
      (filtros.retiro === '' || lote.retiro === filtros.retiro) &&
      (filtros.categoria === '' || lote.categoria === filtros.categoria) &&
      (filtros.situacao === '' || lote.situacao === filtros.situacao) &&
      (filtros.de === '' || lote.criadoEm >= filtros.de) &&
      (filtros.ate === '' || lote.criadoEm <= filtros.ate),
  );
}

type Painel = 'nascimento' | 'novo-lote';

const PAINEIS: Record<Painel, Omit<Parameters<typeof DialogoDeAcao>[0], 'aoFechar' | 'aoConfirmar'>> = {
  nascimento: {
    titulo: 'Registrar nascimento',
    descricao: 'Informe o lote e a quantidade de nascimentos.',
    campos: [
      { rotulo: 'Lote', valor: '' },
      { rotulo: 'Quantidade', valor: '1' },
    ],
    rotuloDeConfirmar: 'Registrar',
  },
  'novo-lote': {
    titulo: 'Novo lote',
    descricao: 'Informe o nome e a quantidade de cabeças.',
    campos: [
      { rotulo: 'Nome do lote', valor: '' },
      { rotulo: 'Cabeças', valor: '' },
    ],
    rotuloDeConfirmar: 'Criar lote',
  },
};

function ConteudoDosLotes(props: { readonly lotes: DadosDosLotesDaTelaDeRebanho; readonly fazendaId: string }) {
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTROS);
  const { aviso, simular } = useSimulacao();
  const { abrir, dialogos } = useAcoesDoLote(simular);
  const visiveis = filtrar(props.lotes, filtros);
  return (
    <>
      <ResumoDosLotes lotes={props.lotes.lotes} consumoTotalKgDia={props.lotes.consumoTotalKgDia} />
      <FiltrosDosLotes lotes={props.lotes} filtros={filtros} aoMudar={setFiltros} />
      <div className="hidden lg:block">
        <TabelaDosLotes
          fazendaId={props.fazendaId}
          lotes={visiveis}
          abrir={abrir}
          acoes={
            <Botao variante="secundario" onClick={simular}>
              Exportar Excel
            </Botao>
          }
        />
      </div>
      <div className="lg:hidden">
        <CartoesDosLotes fazendaId={props.fazendaId} lotes={visiveis} />
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground">
        O nome do lote abre o detalhe (T-211). &quot;⋯&quot; = Registrar morte, Transferir, Pesagem, Encerrar lote
        (D-854). Lote ainda não enviado fica com ações bloqueadas. Selo único por lote: Com problema › Reversão pendente
        › Não enviado.
      </p>
      {aviso}
      {dialogos}
    </>
  );
}

export function TelaLotes() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.lotes);
  const [painel, setPainel] = useState<Painel>();
  const { aviso, simular } = useSimulacao();
  return (
    <PaginaDaAba
      titulo="Rebanho"
      leitura={leitura}
      acoes={
        <>
          <Link
            to={enderecoDaFazenda(leitura.fazendaId, 'lotes-em-massa')}
            className="inline-flex h-10 items-center border border-input bg-card px-4 text-sm font-medium hover:border-foreground hover:bg-secondary"
          >
            Cadastro em massa
          </Link>
          <Botao
            variante="secundario"
            onClick={() => {
              setPainel('nascimento');
            }}
          >
            Registrar nascimento
          </Botao>
          <Botao
            onClick={() => {
              setPainel('novo-lote');
            }}
          >
            + Novo lote
          </Botao>
        </>
      }
    >
      {(lotes) => (
        <>
          <ConteudoDosLotes lotes={lotes} fazendaId={leitura.fazendaId} />
          {aviso}
          {painel === undefined ? null : (
            <DialogoDeAcao
              {...PAINEIS[painel]}
              aoFechar={() => {
                setPainel(undefined);
              }}
              aoConfirmar={simular}
            />
          )}
        </>
      )}
    </PaginaDaAba>
  );
}
