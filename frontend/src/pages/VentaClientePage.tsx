import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { EditorPrecios } from './VentaPreciosPage'
import '../ventas.css'

interface Cliente { tipo: string; nombre: string; documento: string; direccion?: string | null }
const tipos = [
  { valor: 'Estatal', etiqueta: 'Gobierno Regional o Municipio (B2G)' },
  { valor: 'Privado', etiqueta: 'Privado (B2B)' },
  { valor: 'Particular', etiqueta: 'Particular (B2C)' },
]
const campo = 'mt-2 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700'

async function consultar<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch('/api/ventas/' + ruta, { credentials: 'include', ...opciones })
  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok || !datos) throw new Error(datos?.mensaje || 'No se pudo completar la operación.')
  return datos
}

function Formulario({ inicial, id, vendedor }: { inicial?: Cliente; id?: string; vendedor?: number }) {
  const cache = useQueryClient()
  const [tipo, setTipo] = useState(
    ['Gobierno Regional', 'Municipio'].includes(inicial?.tipo ?? '') ? 'Estatal'
      : tipos.some(opcion => opcion.valor === inicial?.tipo) ? inicial!.tipo : 'Estatal'
  )
  const [documento, setDocumento] = useState(inicial?.documento ?? '')
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [direccion, setDireccion] = useState<string | null>(inicial?.direccion ?? null)
  const [ocupado, setOcupado] = useState(false)
  const [idActual, setIdActual] = useState(id)
  const guardado = useRef(inicial ? JSON.stringify({ tipo: ['Gobierno Regional', 'Municipio'].includes(inicial.tipo) ? 'Estatal' : inicial.tipo, documento: inicial.documento, nombre: inicial.nombre, direccion: inicial.direccion ?? null }) : '')
  const particular = tipo === 'Particular'
  const etiqueta = particular ? 'Nombre' : tipo === 'Privado' ? 'Razón social' : 'Entidad estatal'
  const valido = Boolean(tipo) && (particular ? /^\d{8}$/ : /^\d{11}$/).test(documento)
  const busqueda = useQuery({
    queryKey: ['ventas', vendedor, 'cliente', documento],
    queryFn: ({ signal }) => consultar<{ cliente: Cliente | null }>('clientes/' + documento, { signal }),
    enabled: valido, retry: false
  })
  const existente = valido ? busqueda.data?.cliente : null
  const direccionActual = direccion ?? existente?.direccion ?? ''
  async function prepararCliente(requiereDireccion = false): Promise<string> {
    function rechazar(mensaje: string): never { throw new Error(mensaje) }
    if (!valido) return rechazar(particular ? 'Ingresa un DNI de 8 dígitos.' : 'Ingresa un RUC de 11 dígitos.')
    if (!busqueda.isSuccess) return rechazar('Espera la consulta del cliente o vuelve a intentarlo.')
    const nombreCliente = (existente?.nombre ?? nombre).trim()
    if (!nombreCliente) return rechazar(
      particular ? 'Ingresa el nombre.' : tipo === 'Privado' ? 'Ingresa la razón social.' : 'Ingresa la entidad estatal.'
    )
    const direccionCliente = direccionActual.replace(/\s+/g, ' ').trim()
    if ((requiereDireccion || direccionCliente) && direccionCliente.length < 5)
      return rechazar('Ingresa la dirección fiscal y de entrega en Datos del cliente (mínimo 5 caracteres).')
    const cuerpo = JSON.stringify({ tipo, documento, nombre: nombreCliente, direccion: direccionCliente || null })
    if (idActual && guardado.current === cuerpo) return idActual
    setOcupado(true)
    try {
      const orden = await consultar<{ id_orden_venta: number }>(idActual ? 'borradores/' + idActual + '/cliente' : 'borradores', {
        method: idActual ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo
      })
      const nuevoId = idActual ?? String(orden.id_orden_venta)
      setIdActual(nuevoId)
      guardado.current = cuerpo
      await cache.invalidateQueries({ queryKey: ['ventas'] })
      return nuevoId
    } finally { setOcupado(false) }
  }
  return <div className="sales-workspace sales-editor"><div className="ops-page-heading"><div><p className="ops-eyebrow">Ventas</p>
    <h1>{id ? 'Borrador de venta #' + id : 'Nueva venta'}</h1>
    </div>
    <Link className="ops-btn" to="/ventas/precios">Ver borradores</Link></div>
    <section className="ops-card" aria-label="Datos del cliente"><div className="ops-card-heading"><h2>Datos del cliente</h2>
      <div className="sales-segments" role="group" aria-label="Segmento de cliente">
        {tipos.map(t => <button type="button" key={t.valor} aria-pressed={tipo === t.valor} disabled={ocupado}
          onClick={() => setTipo(t.valor)}>{t.valor === 'Estatal' ? 'B2G' : t.etiqueta}</button>)}
      </div></div>
      <fieldset className="sales-customer-fields" disabled={ocupado}>
        <label className="ops-field sales-customer-type">Tipo de cliente<select required value={tipo} onChange={e => setTipo(e.target.value)}>
          {tipos.map(t => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}</select></label>
        <label className="ops-field">{particular ? 'DNI (8 dígitos)' : 'RUC (11 dígitos)'}
          <input className={campo} required inputMode="numeric" pattern={particular ? '[0-9]{8}' : '[0-9]{11}'} value={documento}
            onChange={e => { setDocumento(e.target.value); setNombre(''); setDireccion(null) }} /></label>
          <label className="ops-field">{etiqueta}
            <input className={campo} required maxLength={180} value={existente?.nombre ?? nombre}
              readOnly={Boolean(existente)} onChange={e => setNombre(e.target.value)} /></label>
          <label className="ops-field sales-customer-address">Dirección fiscal y de entrega
            <input className={campo} value={direccionActual} maxLength={255}
              autoComplete="street-address" placeholder="Av., número, distrito, provincia"
              onChange={e => setDireccion(e.target.value)} /></label>
          {valido && busqueda.isFetching && <p role="status" className="sm:col-span-2">Buscando cliente…</p>}
          {valido && busqueda.isError && <div role="alert" className="sm:col-span-2">No se pudo buscar el documento. <button type="button" onClick={() => void busqueda.refetch()}>Reintentar</button></div>}
      </fieldset></section>
    <EditorPrecios idOrden={idActual} vendedor={vendedor} tipoCliente={tipo} prepararCliente={prepararCliente} />
  </div>
}

export default function VentaClientePage() {
  const { id } = useParams()
  const vendedor = useAuthStore(s => s.user?.id_usuario)
  const consulta = useQuery({
    queryKey: ['ventas', vendedor, 'cliente-borrador', id],
    queryFn: ({ signal }) => consultar<Cliente>('borradores/' + id + '/cliente', { signal }),
    enabled: Boolean(id), retry: false
  })
  if (id && consulta.isPending) return <p role="status">Cargando cliente…</p>
  if (id && consulta.isError) return <p role="alert">{consulta.error.message} <Link to="/ventas/precios">Volver a borradores</Link></p>
  return <Formulario key={id ?? 'nueva'} inicial={id ? consulta.data : undefined} id={id} vendedor={vendedor} />
}
