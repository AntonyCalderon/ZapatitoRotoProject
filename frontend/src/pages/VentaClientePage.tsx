import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { EditorPrecios } from './VentaPreciosPage'

interface Cliente { tipo: string; nombre: string; documento: string }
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
  const navigate = useNavigate()
  const cache = useQueryClient()
  const [tipo, setTipo] = useState(
    ['Gobierno Regional', 'Municipio'].includes(inicial?.tipo ?? '') ? 'Estatal'
      : tipos.some(opcion => opcion.valor === inicial?.tipo) ? inicial!.tipo : ''
  )
  const [documento, setDocumento] = useState(inicial?.documento ?? '')
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const particular = tipo === 'Particular'
  const etiqueta = particular ? 'Nombre' : tipo === 'Privado' ? 'Razón social' : 'Entidad estatal'
  const valido = Boolean(tipo) && (particular ? /^\d{8}$/ : /^\d{11}$/).test(documento)
  const busqueda = useQuery({
    queryKey: ['ventas', vendedor, 'cliente', documento],
    queryFn: ({ signal }) => consultar<{ cliente: Cliente | null }>('clientes/' + documento, { signal }),
    enabled: valido, retry: false
  })
  const existente = valido ? busqueda.data?.cliente : null
  const tipoInicial = ['Gobierno Regional', 'Municipio'].includes(inicial?.tipo ?? '') ? 'Estatal' : inicial?.tipo
  const clienteModificado = Boolean(id && inicial && (
    tipo !== tipoInicial || documento !== inicial.documento || (existente?.nombre ?? nombre) !== inicial.nombre
  ))
  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado) return
    if (!tipo) return setError('Selecciona el tipo de cliente.')
    if (!valido) return setError(particular ? 'Ingresa un DNI de 8 dígitos.' : 'Ingresa un RUC de 11 dígitos.')
    if (!busqueda.isSuccess) return
    const nombreCliente = (existente?.nombre ?? nombre).trim()
    if (!nombreCliente) return setError(
      particular ? 'Ingresa el nombre.' : tipo === 'Privado' ? 'Ingresa la razón social.' : 'Ingresa la entidad estatal.'
    )
    setError('')
    setOcupado(true)
    try {
      const orden = await consultar<{ id_orden_venta: number }>(id ? 'borradores/' + id + '/cliente' : 'borradores', {
        method: id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, documento, nombre: nombreCliente })
      })
      await cache.invalidateQueries({ queryKey: ['ventas'] })
      if (id) setGuardado(true)
      else navigate('/ventas/borradores/' + orden.id_orden_venta + '/cliente')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el borrador.')
    } finally { setOcupado(false) }
  }
  return <div className="mx-auto w-full max-w-6xl"><div className="ops-page-heading"><div><p className="ops-eyebrow">Ventas</p>
    <h1>{id ? 'Borrador de venta #' + id : 'Nueva venta'}</h1>
    <p>Registra el cliente, selecciona productos y revisa el precio antes de confirmar.</p></div>
    <Link className="ops-btn" to="/ventas/precios">Ver borradores</Link></div>
    <form className="ops-card mb-5" onSubmit={guardar} noValidate><div className="ops-card-heading"><h2>Datos del cliente</h2>
      {id && <span className="ops-badge ops-badge-draft">Borrador</span>}</div>
      <fieldset className="grid gap-4 p-6 sm:grid-cols-2" disabled={ocupado}>
        <label className="ops-field sm:col-span-2">Tipo de cliente<select required value={tipo} onChange={e => { setTipo(e.target.value); setError(''); setGuardado(false) }}>
          <option value="">Seleccionar tipo</option>{tipos.map(t => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}</select></label>
        {tipo && <><label className="ops-field">{particular ? 'DNI (8 dígitos)' : 'RUC (11 dígitos)'}
          <input className={campo} required inputMode="numeric" pattern={particular ? '[0-9]{8}' : '[0-9]{11}'} value={documento}
            onChange={e => { setDocumento(e.target.value); setNombre(''); setError(''); setGuardado(false) }} /></label>
          {valido && busqueda.isSuccess && <label className="ops-field">{etiqueta}
            <input className={campo} required maxLength={180} value={existente?.nombre ?? nombre}
              readOnly={Boolean(existente)} onChange={e => { setNombre(e.target.value); setError(''); setGuardado(false) }} /></label>}
          {valido && busqueda.isFetching && <p role="status" className="sm:col-span-2">Buscando cliente…</p>}
          {valido && busqueda.isError && <div role="alert" className="sm:col-span-2">No se pudo buscar el documento. <button type="button" onClick={() => void busqueda.refetch()}>Reintentar</button></div>}
          {valido && busqueda.isSuccess && <p role="status" className="text-sm text-slate-500 sm:col-span-2">{existente ? `Cliente registrado · ${existente.tipo}` : 'Cliente nuevo'}</p>}
        </>}
        {error && <p className="ops-alert ops-alert-error sm:col-span-2" role="alert">{error}</p>}
        {guardado && <p role="status" className="text-sm text-emerald-700 sm:col-span-2">Datos del cliente guardados.</p>}
        <div className="flex justify-end sm:col-span-2"><button className="ops-btn ops-btn-primary" disabled={ocupado || (valido && !busqueda.isSuccess)}>
          {ocupado ? 'Guardando…' : id ? 'Guardar cliente' : 'Continuar a productos'}</button></div>
      </fieldset></form>
    {id && !clienteModificado ? <EditorPrecios key={id} idOrden={id} vendedor={vendedor} /> :
      <section className="ops-card" aria-label="Productos y precio sugerido">
        <div className="ops-card-heading"><h2>Productos y precio sugerido</h2></div>
        <div className="ops-empty-state"><p>{id ? 'Guarda los cambios del cliente antes de continuar.' :
          'Guarda los datos del cliente para elegir modelo, color, talla y cantidad.'}</p></div>
      </section>}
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
