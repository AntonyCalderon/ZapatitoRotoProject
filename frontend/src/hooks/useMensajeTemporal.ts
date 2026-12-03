import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'

export function useMensajeTemporal<T>(vacio: T): [T, Dispatch<SetStateAction<T>>] {
  const [estado, setEstado] = useState({ valor: vacio, revision: 0 })
  const establecer = useCallback<Dispatch<SetStateAction<T>>>((valor) => {
    setEstado(actual => ({
      valor: typeof valor === 'function' ? (valor as (anterior: T) => T)(actual.valor) : valor,
      revision: actual.revision + 1,
    }))
  }, [])
  useEffect(() => {
    if (Object.is(estado.valor, vacio)) return
    const temporizador = window.setTimeout(() => establecer(vacio), 3000)
    return () => window.clearTimeout(temporizador)
  }, [estado.valor, estado.revision, establecer, vacio])
  return [estado.valor, establecer]
}
