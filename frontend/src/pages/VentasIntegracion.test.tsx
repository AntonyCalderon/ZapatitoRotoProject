import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'
import { useAuthStore } from '../store/authStore'

const producto = {
  id_sku: 4, codigo_sku: 'THR-NEG-40', id_modelo: 1, modelo: 'Threshold',
  id_color: 1, color: 'Negro', id_talla: 1, talla: '40.0', stock_fisico: 8, disponible: 5,
}
const api = '/api/ventas'

function abrir(pagina: string, atender: (url: string, config?: RequestInit) => Response) {
  const fetchMock = vi.fn(async (url: string, config?: RequestInit) => {
    if (url === '/api/auth/me') return Response.json({ usuario: {
      id_usuario: 12, nombre: 'Vendedor de prueba', roles: ['Ventas'], debe_cambiar_password: false,
    } })
    return atender(url, config)
  })
  vi.stubGlobal('fetch', fetchMock)
  window.history.replaceState(null, '', pagina)
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={cliente}><App /></QueryClientProvider>)
  return userEvent.setup()
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  useAuthStore.setState({ user: null })
})

it('Stock Express busca por modelo y talla, distingue stock físico y actualiza disponibilidad', async () => {
  const disponibilidades = [5, 2, 0]
  const usuario = abrir('/ventas', url => {
    if (url === api + '/precios/productos') return Response.json({ productos: [
      { ...producto, disponible: disponibilidades.shift() ?? 0 },
      { ...producto, id_sku: 5, codigo_sku: 'COL-MAR-41', modelo: 'Colorado', talla: '41.0' }
    ] })
    throw new Error('Ruta no esperada: ' + url)
  })
  await usuario.click(await screen.findByRole('link', { name: 'Stock Express' }))
  const tabla = await screen.findByRole('table', { name: 'Stock de productos' })
  const fila = within(tabla).getByRole('row', { name: /THR-NEG-40/ })
  expect(fila).toHaveTextContent('8 pares')
  expect(fila).toHaveTextContent('5 pares')
  await usuario.type(screen.getByRole('searchbox', { name: 'Buscar por modelo o código SKU' }), 'Thres')
  expect(within(tabla).queryByText('COL-MAR-41')).not.toBeInTheDocument()
  await usuario.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por talla' }), '41.0')
  expect(screen.getByText('No hay productos que coincidan')).toBeInTheDocument()
  await usuario.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por talla' }), '40.0')
  await usuario.click(screen.getByRole('button', { name: 'Actualizar stock' }))
  await waitFor(() => expect(within(screen.getByRole('table', { name: 'Stock de productos' }))
    .getByRole('row', { name: /THR-NEG-40/ })).toHaveTextContent('2 pares'))
  expect(within(screen.getByRole('table', { name: 'Stock de productos' }))
    .getByRole('row', { name: /THR-NEG-40/ })).toHaveTextContent('8 pares')
})

it('exige los datos B2G, recupera un cliente y abre su borrador en precios', async () => {
  const cliente = { tipo: 'Gobierno Regional', documento: '20999999001', nombre: 'Gobierno de prueba' }
  const borrador = {
    id_orden_venta: 7, cliente: cliente.nombre, segmento: 'B2G',
    lineas: [], subtotal: '0.00', igv: '0.00', total: '0.00',
  }
  const usuario = abrir('/ventas', (url, config) => {
    if (url === api + '/clientes/20999999000') return Response.json({ cliente: null })
    if (url === api + '/clientes/20999999001') return Response.json({ cliente })
    if (url === api + '/borradores' && config?.method === 'POST') {
      expect(JSON.parse(config.body as string)).toEqual({ ...cliente, tipo: 'Estatal' })
      return Response.json({ id_orden_venta: 7 }, { status: 201 })
    }
    if (url === api + '/borradores/7/cliente') return Response.json(cliente)
    if (url === api + '/precios/borradores/7') return Response.json({ borrador })
    if (url === api + '/precios/productos') return Response.json({ productos: [producto] })
    if (url === api + '/precios/borradores/7/recalcular' && config?.method === 'POST') {
      return Response.json({ borrador: { ...borrador, subtotal: '260.00', igv: '46.80', total: '306.80' } })
    }
    throw new Error('Ruta no esperada: ' + url)
  })

  const tipo = await screen.findByLabelText('Tipo de cliente')
  expect(within(tipo).getAllByRole('option').map(el => el.textContent))
    .toEqual(['Seleccionar tipo', 'Gobierno Regional o Municipio (B2G)', 'Privado (B2B)', 'Particular (B2C)'])
  await usuario.selectOptions(tipo, 'Estatal')
  const guardar = screen.getByRole('button', { name: 'Continuar a productos' })
  await usuario.click(guardar)
  expect(await screen.findByRole('alert')).toHaveTextContent('RUC de 11 dígitos')
  const ruc = screen.getByLabelText('RUC (11 dígitos)')
  await usuario.type(ruc, '20999999000')
  await screen.findByLabelText('Entidad estatal')
  await usuario.click(guardar)
  expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa la entidad estatal')
  await usuario.clear(ruc)
  await usuario.type(ruc, cliente.documento)
  expect(await screen.findByLabelText('Entidad estatal')).toHaveValue(cliente.nombre)
  await usuario.click(guardar)
  expect(await screen.findByRole('heading', { name: 'Borrador de venta #7' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Datos del cliente' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Productos y precio sugerido' })).toBeInTheDocument()
  expect(await screen.findByText('Gobierno de prueba · B2G')).toBeInTheDocument()
  await usuario.click(screen.getByRole('button', { name: 'Actualizar precios' }))
  expect(await screen.findByText(/306\.80/)).toBeInTheDocument()
})
