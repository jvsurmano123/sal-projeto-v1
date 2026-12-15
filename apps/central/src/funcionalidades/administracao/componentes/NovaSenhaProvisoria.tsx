import type { PessoaDaFazenda } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CodigoProvisorioDaPessoa } from './CodigoProvisorioDaPessoa.tsx';

type Pedido =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'confirmando' }
  | { readonly tipo: 'gerando' }
  | { readonly tipo: 'gerado'; readonly codigo: string }
  | { readonly tipo: 'recusado'; readonly codigo: string };

const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  pessoa_nao_encontrada:
    'Esta pessoa entra com e-mail, não com nome de usuário. Para trocar a senha, ela usa "Esqueci a senha" na tela de entrar.',
  pessoa_em_outra_fazenda:
    'Esta pessoa também está em outra fazenda, e a conta dela é uma só. Para trocar a senha, fale com a diretoria ou o suporte da Máxima.',
  pessoa_da_equipe_maxima:
    'Esta conta é da equipe da Máxima. A senha dela não se troca pela fazenda: fale com a diretoria ou o suporte da Máxima.',
  pessoa_inativa: 'Esta pessoa está com o acesso desativado. Reative o acesso antes de gerar uma nova senha.',
  acao_fora_do_perfil: 'Só o dono ou o admin da fazenda gera uma nova senha provisória.',
  acao_fora_do_papel_na_equipe: 'Só o dono ou o admin da fazenda gera uma nova senha provisória.',
  sem_conexao:
    'Sem sinal: gerar a senha precisa de internet. Confira a conexão e gere de novo para entregar um código válido.',
};

const RECUSAS_QUE_NAO_SE_RESOLVEM_DE_NOVO = new Set([
  'pessoa_nao_encontrada',
  'pessoa_em_outra_fazenda',
  'pessoa_da_equipe_maxima',
  'pessoa_inativa',
  'acao_fora_do_perfil',
  'acao_fora_do_papel_na_equipe',
]);

export function textoDaRecusaDaNovaSenha(codigo: string): string {
  return (
    TEXTO_DA_RECUSA[codigo] ??
    'Não deu para gerar a senha agora. A senha pode ter mudado em parte: gere de novo para entregar um código válido.'
  );
}

function useNovaSenhaProvisoria(pessoa: Pick<PessoaDaFazenda, 'fazendaId' | 'usuarioId'>) {
  const { acesso } = useCasosDeUso();
  const [pedido, setPedido] = useState<Pedido>({ tipo: 'parado' });
  const gerar = async () => {
    setPedido({ tipo: 'gerando' });
    const feito = await acesso.pessoasSemEmail.gerarNovaSenhaProvisoria({
      fazendaId: pessoa.fazendaId,
      usuarioId: pessoa.usuarioId,
    });
    setPedido(
      feito.ok ? { tipo: 'gerado', codigo: feito.valor.codigo } : { tipo: 'recusado', codigo: feito.erro.codigo },
    );
  };
  return { pedido, setPedido, gerar: () => void gerar() };
}

function Confirmacao(props: {
  readonly situacao: 'confirmando' | 'gerando';
  readonly aoGerar: () => void;
  readonly aoCancelar: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border border-border bg-secondary p-3 text-sm">
      <p className="font-semibold">Gerar uma nova senha provisória?</p>
      <p>
        A senha atual deixa de valer e a pessoa sai de todos os aparelhos. Num aparelho já aberto, a saída pode levar
        até 1 hora. Ela entra de novo com o código novo.
      </p>
      <div className="flex flex-wrap gap-2">
        <Botao variante="secundario" onClick={props.aoCancelar} disabled={props.situacao === 'gerando'}>
          Cancelar
        </Botao>
        <Botao
          variante="perigo"
          onClick={props.aoGerar}
          carregando={props.situacao === 'gerando'}
          textoCarregando="Gerando…"
        >
          Gerar e encerrar o acesso atual
        </Botao>
      </div>
    </div>
  );
}

export function NovaSenhaProvisoria({ pessoa }: { readonly pessoa: Pick<PessoaDaFazenda, 'fazendaId' | 'usuarioId'> }) {
  const { pedido, setPedido, gerar } = useNovaSenhaProvisoria(pessoa);
  const parar = () => {
    setPedido({ tipo: 'parado' });
  };
  if (pedido.tipo === 'gerado') return <CodigoProvisorioDaPessoa codigo={pedido.codigo} aoEntregar={parar} />;
  if (pedido.tipo === 'confirmando' || pedido.tipo === 'gerando') {
    return <Confirmacao situacao={pedido.tipo} aoGerar={gerar} aoCancelar={parar} />;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">
        Para quem entra com nome de usuário e esqueceu a senha: gere um código provisório novo.
      </p>
      {pedido.tipo === 'recusado' ? (
        <p role="alert" className="text-sm text-destructive">
          {textoDaRecusaDaNovaSenha(pedido.codigo)}
        </p>
      ) : null}
      <div>
        <Botao
          variante="secundario"
          onClick={() => {
            setPedido({ tipo: 'confirmando' });
          }}
        >
          {pedido.tipo === 'recusado' && !RECUSAS_QUE_NAO_SE_RESOLVEM_DE_NOVO.has(pedido.codigo)
            ? 'Tentar de novo'
            : 'Gerar nova senha provisória'}
        </Botao>
      </div>
    </div>
  );
}
