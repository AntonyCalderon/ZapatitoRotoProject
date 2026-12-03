import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './ConfirmacionProvider.css'

interface Opciones { titulo?: string; textoConfirmar?: string }
type Solicitar = (mensaje: string, opciones?: Opciones) => Promise<boolean>
const Contexto = createContext<Solicitar | null>(null)

export function useConfirmacion() {
  const solicitar = useContext(Contexto)
  if (!solicitar) throw new Error('La pantalla requiere ConfirmacionProvider.')
  return solicitar
}

function Ventana({ mensaje, titulo = 'Confirmar acción', textoConfirmar = 'Confirmar', decidir }: Opciones & {
  mensaje: string; decidir: (valor: boolean) => void
}) {
  const contenedor = useRef<HTMLDivElement>(null)
  const tituloId = useId(), descripcionId = useId()
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    contenedor.current?.querySelector<HTMLButtonElement>('button')?.focus()
    return () => { document.body.style.overflow = overflow; anterior?.focus() }
  }, [])
  return createPortal(<div className="confirmacion-fondo">
    <div ref={contenedor} className="confirmacion-ventana" role="dialog" aria-modal="true"
      aria-labelledby={tituloId} aria-describedby={descripcionId} onKeyDown={evento => {
        if (evento.key === 'Escape') { evento.preventDefault(); decidir(false) }
        if (evento.key === 'Tab') {
          const botones = contenedor.current!.querySelectorAll<HTMLButtonElement>('button')
          const primero = botones[0], ultimo = botones[botones.length - 1]
          if (evento.shiftKey && document.activeElement === primero) { evento.preventDefault(); ultimo.focus() }
          else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primero.focus() }
        }
      }}>
      <div className="confirmacion-contenido"><h2 id={tituloId}>{titulo}</h2><p id={descripcionId}>{mensaje}</p></div>
      <div className="confirmacion-acciones">
        <button type="button" onClick={() => decidir(false)}>Volver</button>
        <button type="button" className="confirmacion-aceptar" onClick={() => decidir(true)}>{textoConfirmar}</button>
      </div>
    </div>
  </div>, document.body)
}

export default function ConfirmacionProvider({ children }: { children: ReactNode }) {
  const [solicitud, setSolicitud] = useState<(Opciones & { mensaje: string }) | null>(null)
  const resolver = useRef<((valor: boolean) => void) | null>(null)
  const solicitar = useCallback<Solicitar>((mensaje, opciones = {}) => {
    if (resolver.current) return Promise.resolve(false)
    return new Promise(resolve => { resolver.current = resolve; setSolicitud({ mensaje, ...opciones }) })
  }, [])
  const decidir = useCallback((valor: boolean) => {
    const pendiente = resolver.current
    resolver.current = null
    setSolicitud(null)
    pendiente?.(valor)
  }, [])
  useEffect(() => () => { resolver.current?.(false); resolver.current = null }, [])
  return <Contexto.Provider value={solicitar}>{children}{solicitud && <Ventana {...solicitud} decidir={decidir} />}</Contexto.Provider>
}
