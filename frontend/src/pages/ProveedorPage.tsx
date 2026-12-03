import { useEffect, useState, type FormEvent } from 'react'
import { useMensajeTemporal } from '../hooks/useMensajeTemporal'
import { guardarProveedor, obtenerProveedor, type DatosProveedor, type Proveedor } from '../services/proveedorService'

const vacio = { razon_social: '', ruc: '', direccion: '', telefono: '', correo: '' }
const formulario = (proveedor: Proveedor | null) => ({
  razon_social: proveedor?.razon_social ?? '', ruc: proveedor?.ruc.trim() ?? '',
  direccion: proveedor?.direccion ?? '', telefono: proveedor?.telefono ?? '', correo: proveedor?.correo ?? '',
})
const campo = 'mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100'

export default function ProveedorPage() {
  const [proveedor, setProveedor] = useState<Proveedor | null>(null)
  const [datos, setDatos] = useState(vacio)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [errorCarga, setErrorCarga] = useState('')
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useMensajeTemporal('')
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    let vigente = true
    setCargando(true); setErrorCarga('')
    obtenerProveedor().then(({ proveedor: actual }) => {
      if (vigente) { setProveedor(actual); setDatos(formulario(actual)) }
    }).catch(e => { if (vigente) setErrorCarga(e instanceof Error ? e.message : 'No se pudo cargar el proveedor.') })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [intento])

  const cambiar = (nombre: keyof DatosProveedor, valor: string) => {
    setDatos(actual => ({ ...actual, [nombre]: valor })); setError(''); setMensaje('')
  }
  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (guardando || cargando || errorCarga) return
    setError(''); setMensaje('')
    if (!datos.razon_social.trim()) return setError('Ingresa la razón social del proveedor.')
    if (!/^\d{11}$/.test(datos.ruc.trim())) return setError('El RUC debe tener 11 dígitos.')
    if (!datos.direccion.trim()) return setError('Ingresa la dirección del proveedor.')
    if (datos.correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo.trim())) return setError('Ingresa un correo válido.')
    setGuardando(true)
    try {
      const resultado = await guardarProveedor(datos)
      setProveedor(resultado.proveedor); setDatos(formulario(resultado.proveedor)); setMensaje(resultado.mensaje)
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar el proveedor.') }
    finally { setGuardando(false) }
  }
  return <section className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-labelledby="titulo-proveedor">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-6 sm:px-8">
      <div><h2 id="titulo-proveedor" className="text-xl font-bold text-slate-900">Proveedor de compras</h2>
        <p className="mt-1 text-sm text-slate-600">Se asigna automáticamente a los borradores de compra.</p></div>
      {!cargando && !errorCarga && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${proveedor ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{proveedor ? 'Configurado' : 'Sin registrar'}</span>}
    </header>
    {cargando ? <p role="status" className="p-8 text-center text-sm text-slate-500">Cargando proveedor…</p> : errorCarga ?
      <div role="alert" className="m-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">{errorCarga}
        <button className="ml-3 underline" type="button" onClick={() => setIntento(n => n + 1)}>Reintentar</button></div> :
      <form onSubmit={guardar} noValidate>
        <fieldset disabled={guardando} className="grid gap-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
          <label className="text-sm font-semibold text-slate-700">Razón social *
            <input className={campo} required maxLength={160} autoComplete="organization" value={datos.razon_social} onChange={e => cambiar('razon_social', e.target.value)} /></label>
          <label className="text-sm font-semibold text-slate-700">RUC *
            <input className={campo} required inputMode="numeric" maxLength={11} value={datos.ruc} onChange={e => cambiar('ruc', e.target.value)} /></label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Dirección *
            <input className={campo} required maxLength={200} autoComplete="street-address" value={datos.direccion} onChange={e => cambiar('direccion', e.target.value)} /></label>
          <label className="text-sm font-semibold text-slate-700">Teléfono <span className="font-normal text-slate-400">Opcional</span>
            <input className={campo} type="tel" maxLength={20} autoComplete="tel" value={datos.telefono} onChange={e => cambiar('telefono', e.target.value)} /></label>
          <label className="text-sm font-semibold text-slate-700">Correo <span className="font-normal text-slate-400">Opcional</span>
            <input className={campo} type="email" maxLength={160} autoComplete="email" value={datos.correo} onChange={e => cambiar('correo', e.target.value)} /></label>
        </fieldset>
        {error && <p role="alert" className="mx-6 mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:mx-8">{error}</p>}
        {mensaje && <p role="status" className="mx-6 mb-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 sm:mx-8">{mensaje}</p>}
        <footer className="flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:px-8">
          <button type="button" disabled={guardando} onClick={() => { setDatos(formulario(proveedor)); setError(''); setMensaje('') }} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Deshacer cambios</button>
          <button type="submit" disabled={guardando} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{guardando ? 'Guardando…' : proveedor ? 'Guardar cambios' : 'Guardar proveedor'}</button>
        </footer>
      </form>}
  </section>
}
