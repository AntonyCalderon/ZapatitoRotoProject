import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { fechaCompra, OpIcon, soles } from '../components/OperacionUI'
import {
  actualizarPreciosBorrador, agregarLineaVenta, confirmarBorradorVenta, consultarPreciosBorrador, listarBorradoresVenta, listarProductosVenta, quitarLineaVenta,
  consultarPrecioSugerido,
  type PreciosBorrador, type ProductoParaVenta,
} from '../services/precioVentaService'
import { useAuthStore } from '../store/authStore'
import { formatearTalla } from '../utils/lineasCompra'
import '../ventas.css'

const rutaPrecios = '/ventas/precios'
const campo = 'mt-2 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700'

function BandejaPrecios({ vendedor }: { vendedor: number | undefined }) {
  const consulta = useQuery({
    queryKey: ['ventas', vendedor, 'borradores'],
    queryFn: ({ signal }) => listarBorradoresVenta(signal),
  })

  return <div className="sales-workspace">
    <div className="ops-page-heading"><h1>Borradores guardados</h1>
      <Link className="ops-btn ops-btn-primary" to="/ventas">Nueva venta</Link></div>
    <section className="ops-card" aria-labelledby="borradores-venta">
      <div className="ops-card-heading">
        <div className="ops-section-title">
          <span className="ops-section-icon"><OpIcon name="documento" /></span>
          <h2 id="borradores-venta">Borradores de venta</h2>
        </div>
      </div>
      {consulta.isPending && <p role="status" className="ops-loading">Cargando borradores…</p>}
      {consulta.isError && <p role="alert" className="ops-alert ops-alert-error">{consulta.error.message}
        <button className="ops-text-button" onClick={() => void consulta.refetch()}>Reintentar</button>
      </p>}
      {consulta.data?.length === 0 && <div className="ops-empty-state">
        <OpIcon name="documento" /><h3>Aún no tienes borradores de venta</h3>
        <p>Para agregar productos, primero inicia una venta con un cliente.</p>
      </div>}
      {!!consulta.data?.length && <div className="ops-table-scroll">
        <table className="ops-table" aria-label="Borradores de venta">
          <thead><tr><th>Borrador</th><th>Cliente</th><th>Tipo</th><th>Pares</th><th>Total</th><th>Creado</th><th>Acción</th></tr></thead>
          <tbody>{consulta.data.map(venta => <tr key={venta.id_orden_venta}>
            <td>#{venta.id_orden_venta}</td><td>{venta.cliente}</td><td>{venta.segmento}</td>
            <td>{venta.pares}</td><td>{soles(venta.total)}</td>
            <td>{fechaCompra(venta.fecha_creacion)}</td>
            <td><Link className="ops-btn ops-btn-small" aria-label={`Abrir venta ${venta.id_orden_venta}`}
              to={`/ventas/borradores/${venta.id_orden_venta}/cliente`}>Continuar</Link></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
  </div>
}

function SelectorProducto({ productos, ocupado, agregar, tipoCliente }: {
  productos: ProductoParaVenta[]
  ocupado: boolean
  agregar: (idSku: number, cantidad: number) => Promise<PreciosBorrador>
  tipoCliente: string
}) {
  const [modelo, setModelo] = useState('')
  const [color, setColor] = useState('')
  const [sku, setSku] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [error, setError] = useState('')
  const modelos = new Map(productos.map(p => [p.id_modelo, p.modelo]))
  const delModelo = productos.filter(p => String(p.id_modelo) === modelo)
  const colores = new Map(delModelo.map(p => [p.id_color, p.color]))
  const tallas = delModelo.filter(p => String(p.id_color) === color)
  const seleccion = tallas.find(p => String(p.id_sku) === sku)
  const precio = useQuery({
    queryKey: ['ventas', 'precio-sugerido', sku, tipoCliente],
    queryFn: ({ signal }) => consultarPrecioSugerido(sku, tipoCliente, signal),
    enabled: Boolean(sku), retry: false,
  })

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!seleccion || ocupado) return
    setError('')
    try {
      await agregar(seleccion.id_sku, Number(cantidad))
      setSku('')
      setCantidad('1')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return <form className="border-b border-slate-200 px-6 py-5" onSubmit={enviar}>
    <fieldset disabled={ocupado} className="sales-product-fields">
      <legend className="sr-only">Producto a agregar</legend>
      <label className="text-sm font-medium">Modelo
        <select className={campo} value={modelo} onChange={e => { setModelo(e.target.value); setColor(''); setSku(''); setError('') }} required>
          <option value="">Seleccionar modelo</option>
          {Array.from(modelos, ([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Color
        <select className={campo} value={color} onChange={e => { setColor(e.target.value); setSku(''); setError('') }} disabled={!modelo} required>
          <option value="">Seleccionar color</option>
          {Array.from(colores, ([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Talla
        <select className={campo} value={sku} onChange={e => { setSku(e.target.value); setError('') }} disabled={!color} required>
          <option value="">Seleccionar talla</option>
          {tallas.map(p => <option key={p.id_sku} value={p.id_sku}>{formatearTalla(p.talla)}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Cantidad (pares)
        <input className={campo} type="number" inputMode="numeric" min={1} step={1}
          value={cantidad} onChange={e => { setCantidad(e.target.value); setError('') }} required />
      </label>
      <button className="ops-btn ops-btn-primary" disabled={!seleccion || seleccion.disponible === 0}>
        <OpIcon name="mas" />Agregar
      </button>
    </fieldset>
    <div className="sales-availability" role="status">
      <span>{seleccion ? <>Disponibilidad de variante: <strong>{seleccion.disponible} pares disponibles</strong></> : 'Selecciona una variante para consultar su disponibilidad.'}</span>
      <span>Precio sugerido por par (incluye IGV): <b>{precio.isFetching ? 'Consultando…' : soles(precio.data?.precio_con_igv ?? null)}</b></span>
    </div>
    {(precio.isError || precio.data?.motivo) && <p className="mt-3 text-sm text-red-700" role="alert">{precio.error?.message ?? precio.data?.motivo}</p>}
    {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
  </form>
}

type CambioVenta =
  | { tipo: 'recalcular' }
  | { tipo: 'agregar'; idSku: number; cantidad: number }
  | { tipo: 'quitar'; idSku: number }

export function EditorPrecios({ vendedor, idOrden, tipoCliente, prepararCliente }: {
  vendedor: number | undefined; idOrden?: string; tipoCliente: string; prepararCliente: (requiereDireccion?: boolean) => Promise<string>
}) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const claveBorrador = ['ventas', vendedor, 'precios', idOrden]
  const productos = useQuery({
    queryKey: ['ventas', vendedor, 'productos'],
    queryFn: ({ signal }) => listarProductosVenta(signal),
  })
  const consulta = useQuery({
    queryKey: claveBorrador,
    queryFn: ({ signal }) => consultarPreciosBorrador(idOrden!, signal), enabled: Boolean(idOrden),
  })
  const cambio = useMutation({
    mutationFn: async (operacion: CambioVenta) => {
      const id = await prepararCliente()
      switch (operacion.tipo) {
        case 'recalcular': return actualizarPreciosBorrador(id)
        case 'agregar': return agregarLineaVenta(id, operacion.idSku, operacion.cantidad)
        case 'quitar': return quitarLineaVenta(id, operacion.idSku)
      }
    },
    onMutate: () => client.cancelQueries({ queryKey: claveBorrador }),
    onSuccess: borrador => client.setQueryData(['ventas', vendedor, 'precios', String(borrador.id_orden_venta)], borrador),
    onSettled: () => { void productos.refetch() },
  })
  const confirmacion = useMutation({
    mutationFn: async () => confirmarBorradorVenta(await prepararCliente(true)),
    onSuccess: async ({ venta }) => {
      await client.invalidateQueries({ queryKey: ['ventas', vendedor] })
      navigate(`/ventas/confirmadas/${venta.id_orden_venta}`)
    },
  })
  const guardado = useMutation({
    mutationFn: () => prepararCliente(),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['ventas', vendedor, 'borradores'] })
      navigate(rutaPrecios)
    },
  })
  const venta = consulta.data ?? { lineas: [], total: '0.00', subtotal: '0.00', igv: '0.00' }
  const ocupado = cambio.isPending || confirmacion.isPending || guardado.isPending

  return <>
    {idOrden && consulta.isPending && <p role="status" className="ops-loading">Cargando venta…</p>}
    {consulta.isError && <p role="alert" className="ops-alert ops-alert-error">{consulta.error.message}
      <button className="ops-text-button" onClick={() => void consulta.refetch()}>Reintentar</button>
    </p>}
    <section className="ops-card" aria-labelledby="detalle-venta">
      <div className="ops-card-heading">
        <div className="ops-section-title">
          <div><h2 id="detalle-venta">Productos y precio sugerido</h2><p>El precio sugerido por par (incluye IGV) se calcula según las reglas comerciales vigentes.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {idOrden && <button className="ops-btn ops-btn-small" disabled={ocupado || consulta.isFetching}
            onClick={() => cambio.mutate({ tipo: 'recalcular' })}>
            {cambio.isPending && cambio.variables?.tipo === 'recalcular' ? 'Actualizando…' : 'Actualizar precios'}
          </button>}
        </div>
      </div>
      {productos.isPending && <p className="ops-loading" role="status">Cargando productos…</p>}
      {productos.isError && <p className="ops-alert ops-alert-error" role="alert">{productos.error.message}
        <button className="ops-text-button" onClick={() => void productos.refetch()}>Reintentar</button>
      </p>}
      <SelectorProducto productos={productos.data ?? []} ocupado={ocupado || productos.isPending} tipoCliente={tipoCliente}
        agregar={(idSku, cantidad) => cambio.mutateAsync({ tipo: 'agregar', idSku, cantidad })} />
      {cambio.isError && cambio.variables?.tipo !== 'agregar' &&
        <p className="ops-alert ops-alert-error" role="alert">{cambio.error.message}</p>}
        <div className="ops-table-scroll">
          <table className="ops-table ops-product-table" aria-label="Productos de la venta">
            <thead><tr><th>Producto</th><th>Talla</th><th>Pares</th><th className="ops-number">Precio por par (IGV incl.)</th>
              <th className="ops-number">Importe</th><th><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody>{venta.lineas.map(linea => <tr key={linea.id_sku}>
              <td><strong>{linea.modelo}</strong><small className="ops-row-note">Color: {linea.color}</small>
                {linea.motivo && <small className="block text-red-700">{linea.motivo}</small>}</td>
              <td>{formatearTalla(linea.talla)}</td><td>{linea.cantidad}</td>
              <td className="ops-number">{soles(linea.precio_con_igv)}</td><td className="ops-number">{soles(linea.precio_con_igv === null ? null : Number(linea.precio_con_igv) * linea.cantidad)}</td>
              <td><button className="ops-icon-button" disabled={ocupado}
                aria-label={`Quitar ${linea.codigo_sku}`} onClick={() => cambio.mutate({ tipo: 'quitar', idSku: linea.id_sku })}>
                <OpIcon name="quitar" />
              </button></td>
            </tr>)}</tbody>
            {venta.lineas.length === 0 && <tbody><tr><td colSpan={6} className="ops-table-empty">Agrega productos a la cotización.</td></tr></tbody>}
          </table>
        </div>
      <div className="sales-quotation-total" aria-label="Totales de la venta">Total de la cotización <strong>{soles(venta.total)}</strong></div>
      <div className="ops-card-actions">
        {confirmacion.isError && <p role="alert" className="ops-alert ops-alert-error">{confirmacion.error.message}</p>}
        {guardado.isError && <p role="alert" className="ops-alert ops-alert-error">{guardado.error.message}</p>}
        <button type="button" className="ops-btn" disabled={ocupado} onClick={() => guardado.mutate()}>{guardado.isPending ? 'Guardando…' : 'Guardar borrador'}</button>
        <button type="button" className="ops-btn ops-btn-primary"
          disabled={ocupado || consulta.isError || venta.lineas.length === 0 ||
            venta.total === null || venta.lineas.some(linea => Boolean(linea.motivo))}
          onClick={() => confirmacion.mutate()}>
          {confirmacion.isPending ? 'Confirmando…' : 'Confirmar venta y continuar'}
        </button>
      </div>
    </section>
  </>
}

export default function VentaPreciosPage() {
  const vendedor = useAuthStore(s => s.user?.id_usuario)
  const { idOrden } = useParams()
  return idOrden
    ? <Navigate to={`/ventas/borradores/${idOrden}/cliente`} replace />
    : <BandejaPrecios vendedor={vendedor} />
}
