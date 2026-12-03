// Mantiene las bandejas visibles al día sin recargar la pantalla ni consultar en segundo plano.
export const consultaAutomatica = {
  refetchInterval: 5_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: 'always',
} as const
