export function FalhaAoAbrirACentral({ aoRecarregar }: { readonly aoRecarregar: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-4 bg-background p-6 font-body text-foreground">
      <div role="alert" className="flex max-w-prose flex-col gap-2">
        <h1 className="font-display text-2xl font-semibold">Não foi possível abrir a Central</h1>
        <p className="text-muted-foreground">
          O aplicativo não terminou de carregar. Se você está sem conexão, este aparelho ainda não terminou de guardar a
          Central para uso offline: conecte-se à internet e tente de novo.
        </p>
      </div>
      <button
        type="button"
        onClick={aoRecarregar}
        className="inline-flex h-10 items-center rounded-none bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Recarregar
      </button>
    </main>
  );
}
