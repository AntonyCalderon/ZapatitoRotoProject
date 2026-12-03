import { act, cleanup, render, screen, waitFor } from '../test/renderConConfirmacion'
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import DisponibilidadVentaPage from './DisponibilidadVentaPage'
import ComprasEmitidasPage from './ComprasEmitidasPage'
import ComprasHistoricoPage from './ComprasHistoricoPage'

const clientes: QueryClient[] = []
afterEach(() => {
  cleanup()
  clientes.forEach(c => c.clear())
  clientes.length = 0
  vi.useRealTimers()
  vi.unstubAllGlobals()
  focusManager.setFocused(undefined)
})

const orden = { id_orden_compra: 28, codigo: 'OC-2026-002', estado: 'EMITIDA', proveedor: 'Proveedor de prueba',
  situacion_logistica: 'EN_TRANSITO', lote_verificado: false, id_recepcion: null,
  usuario_almacen: null, fecha_recepcion: null, usuario_confirma: null, fecha_confirmacion: null }
const producto = { id_sku: 1, codigo_sku: 'THR-NEG-40', modelo: 'Threshold', color: 'Negro',
  talla: '40', stock_fisico: 8, disponible: 5 }

for (const caso of ['stock', 'emitidas', 'historico'] as const) {
  it(caso + ': actualiza la lista sola sin botón ni pantalla de carga', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    focusManager.setFocused(true)
    let llamadas = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      llamadas++
      if (caso === 'stock') return Response.json({ productos: [{ ...producto, disponible: llamadas === 1 ? 5 : 2 }] })
      if (caso === 'emitidas') return Response.json([{ ...orden, lote_verificado: llamadas > 1,
        usuario_almacen: llamadas > 1 ? 'Yefri' : null, fecha_recepcion: llamadas > 1 ? '2026-12-03T10:00:00Z' : null }])
      return Response.json(llamadas === 1 ? [] : [{ ...orden, estado: 'CERRADO',
        usuario_cierre: 'Paolo', fecha_cierre: '2026-12-03T10:00:00Z' }])
    }))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    clientes.push(client)
    render(<QueryClientProvider client={client}><MemoryRouter>
      {caso === 'stock' ? <DisponibilidadVentaPage /> : caso === 'emitidas' ? <ComprasEmitidasPage /> : <ComprasHistoricoPage />}
    </MemoryRouter></QueryClientProvider>)
    if (caso === 'stock') await screen.findByText('5 pares')
    else if (caso === 'emitidas') await screen.findByText('Pendiente de recepción física')
    else await screen.findByText('Todavía no hay compras cerradas.')
    expect(screen.queryByRole('button', { name: /Actualizar/i })).not.toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000) })
    await waitFor(() => expect(llamadas).toBeGreaterThanOrEqual(2))
    if (caso === 'stock') expect(await screen.findByText('2 pares')).toBeInTheDocument()
    else if (caso === 'emitidas') expect(await screen.findByRole('button', { name: /Confirmar comercialmente/ })).toBeEnabled()
    else expect(await screen.findByText('OC-2026-002')).toBeInTheDocument()
    expect(screen.queryByText(/Cargando|Consultando stock/)).not.toBeInTheDocument()
  })
}
