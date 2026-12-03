import { useEffect, useRef } from 'react'

interface Props {
  idOrden: number
  ocupado: boolean
  error: string
  volver: () => void
  confirmar: () => void
  actualizar: () => void
}

export default function ConfirmarCancelacionDialog({ idOrden, ocupado, error, volver, confirmar, actualizar }: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    contenedor.current?.querySelector<HTMLButtonElement>('button')?.focus()
    return () => { document.body.style.overflow = overflow; anterior?.focus() }
  }, [])
  useEffect(() => { if (ocupado) contenedor.current?.focus() }, [ocupado])

  return <div className="ops-dialog-backdrop">
    <div ref={contenedor} tabIndex={-1} className="ops-dialog ops-cancel-dialog" role="dialog" aria-modal="true"
      aria-labelledby="cancelar-borrador-titulo" aria-describedby="cancelar-borrador-descripcion" aria-busy={ocupado}
      onKeyDown={evento => {
        if (evento.key === 'Escape') { evento.preventDefault(); if (!ocupado) volver() }
        if (evento.key === 'Tab') {
          const botones = Array.from(contenedor.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
          const primero = botones[0], ultimo = botones[botones.length - 1]
          if (!primero) { evento.preventDefault(); return }
          if (evento.shiftKey && (document.activeElement === primero || document.activeElement === contenedor.current)) {
            evento.preventDefault(); ultimo.focus()
          } else if (!evento.shiftKey && (document.activeElement === ultimo || document.activeElement === contenedor.current)) {
            evento.preventDefault(); primero.focus()
          }
        }
      }}>
      <div className="ops-dialog-body">
        <span className="ops-badge ops-badge-draft">Borrador #{idOrden}</span>
        <h2 id="cancelar-borrador-titulo">¿Cancelar este borrador?</h2>
        <p id="cancelar-borrador-descripcion">La solicitud <strong>#{idOrden}</strong> saldrá de la bandeja de borradores.
          Se conservará su información y ya no podrá modificarse.</p>
        {error && <div className="ops-alert ops-alert-error" role="alert">{error}
          <button type="button" className="ops-text-button" disabled={ocupado} onClick={actualizar}>Actualizar bandeja</button>
        </div>}
      </div>
      <div className="ops-card-actions">
        <button type="button" className="ops-btn" disabled={ocupado} onClick={volver}>Volver</button>
        <button type="button" className="ops-btn ops-btn-primary" disabled={ocupado} onClick={confirmar}>
          {ocupado ? 'Cancelando…' : 'Sí, cancelar borrador'}
        </button>
      </div>
    </div>
  </div>
}
