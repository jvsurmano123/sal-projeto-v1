import type { SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { Dialogo } from '../../cliente/index.ts';

export function DialogoExcluirSuplemento(props: {
  readonly suplemento: SuplementoDaTelaDeNutricao;
  readonly gravando: 'sim' | 'nao';
  readonly erro: string | null;
  readonly aoFechar: () => void;
  readonly aoConfirmar: () => Promise<boolean>;
}) {
  const { suplemento } = props;
  const bloqueado = suplemento.usadoEmPanPublicado === 'sim';
  return (
    <Dialogo
      forma="modal"
      titulo={`Excluir ${suplemento.nome}?`}
      aoFechar={props.aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={props.aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            disabled={bloqueado}
            title={bloqueado ? 'Um PAN publicado usa este suplemento.' : undefined}
            carregando={props.gravando === 'sim'}
            textoCarregando="Excluindo"
            onClick={() => {
              void props.aoConfirmar().then((excluiu) => {
                if (excluiu) props.aoFechar();
              });
            }}
          >
            Excluir suplemento
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        {bloqueado
          ? 'Algum PAN publicado usa este suplemento, então ele não pode ser excluído. Troque o suplemento no PAN e publique antes.'
          : `O suplemento sai da lista e os ${String(suplemento.lotes.length)} lotes que usam ficam sem suplemento definido.`}
      </p>
      {props.erro === null ? null : (
        <p role="alert" className="text-sm leading-5 font-medium text-destructive">
          {props.erro}
        </p>
      )}
    </Dialogo>
  );
}
