import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { OpIcon } from '../components/OperacionUI'
import { listarProductosVenta } from '../services/precioVentaService'
import { useAuthStore } from '../store/authStore'
import { formatearTalla } from '../utils/lineasCompra'

export default function DisponibilidadVentaPage() {
  const vendedor = useAuthStore(s => s.user?.id_usuario)
  const [busqueda, setBusqueda] = useState('')
  const [talla, setTalla] = useState('')
  const catalogo = useQuery({
    queryKey: ['ventas', vendedor, 'productos'],
    queryFn: ({ signal }) => listarProductosVenta(signal),
    retry: false,
  })
  const tallas = useMemo(() => Array.from(new Set(catalogo.data?.map(p => p.talla) ?? []))
    .sort((a, b) => Number(a) - Number(b)), [catalogo.data])
  const productos = useMemo(() => {
    const texto = busqueda.trim().toLocaleLowerCase('es')
    return (catalogo.data ?? []).filter(p =>
      (!texto || p.modelo.toLocaleLowerCase('es').includes(texto) || p.codigo_sku.toLocaleLowerCase('es').includes(texto)) &&
      (!talla || p.talla === talla))
  }, [catalogo.data, busqueda, talla])

  return <>
    <div className="ops-page-heading"><div><p className="ops-eyebrow">Consulta rápida</p><h1>Stock Express</h1></div>
      <button type="button" className="ops-btn" disabled={catalogo.isFetching}
        onClick={() => void catalogo.refetch()}>{catalogo.isFetching ? 'Actualizando…' : 'Actualizar stock'}</button>
    </div>
    <section className="ops-card p-5" aria-label="Buscar productos">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <label className="ops-field">Buscar por modelo o código SKU
          <input className="mt-2 block w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
            type="search" value={busqueda} placeholder="Escribe el modelo o código SKU"
            onChange={e => setBusqueda(e.target.value)} />
        </label>
        <label className="ops-field">Filtrar por talla
          <select value={talla} onChange={e => setTalla(e.target.value)}>
            <option value="">Todas las tallas</option>
            {tallas.map(t => <option key={t} value={t}>{formatearTalla(t)}</option>)}
          </select>
        </label>
      </div>
    </section>
    <section className="ops-card mt-4" aria-label="Resultados de Stock Express">
      <div className="ops-card-heading"><div className="ops-section-title"><OpIcon name="buscar" />
        <h2>{productos.length} {productos.length === 1 ? 'variante' : 'variantes'}</h2></div></div>
      {catalogo.isPending && <p role="status" className="ops-loading">Consultando stock…</p>}
      {catalogo.isError && <p role="alert" className="ops-alert ops-alert-error">
        {catalogo.error.message} <button type="button" className="ops-text-button"
          onClick={() => void catalogo.refetch()}>Reintentar</button></p>}
      {catalogo.isSuccess && productos.length === 0 && <div className="ops-empty-state">
        <h3>No hay productos que coincidan</h3><p>Prueba con otro modelo, código o talla.</p>
      </div>}
      {productos.length > 0 && <div className="ops-table-scroll"><table className="ops-table" aria-label="Stock de productos">
        <thead><tr><th>Código SKU</th><th>Modelo</th><th>Color</th><th>Talla</th>
          <th className="ops-number">Stock físico</th><th className="ops-number">Disponible para vender</th></tr></thead>
        <tbody>{productos.map(p => <tr key={p.id_sku}>
          <td><strong>{p.codigo_sku}</strong></td><td>{p.modelo}</td><td>{p.color}</td><td>{formatearTalla(p.talla)}</td>
          <td className="ops-number"><strong>{p.stock_fisico} pares</strong></td>
          <td className="ops-number"><strong className={p.disponible === 0 ? 'text-red-600' : p.disponible <= 5 ? 'text-amber-600' : 'text-emerald-700'}>
            {p.disponible} pares</strong></td>
        </tr>)}</tbody>
      </table></div>}
      <p className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
        Disponible para vender = stock físico − pares comprometidos. El stock físico cambia cuando Almacén registra la salida.
      </p>
    </section>
  </>
}
