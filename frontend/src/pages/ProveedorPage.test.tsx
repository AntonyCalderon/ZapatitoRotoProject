import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import ProveedorPage from './ProveedorPage'

const proveedor = { id_proveedor: 8, razon_social: 'Proveedor de prueba', ruc: '20999999999', direccion: 'Dirección de prueba', telefono: null, correo: null }
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('permite registrar el proveedor único, valida el RUC y conserva los datos al guardar', async () => {
  const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => init?.method === 'PUT'
    ? Response.json({ mensaje: 'Proveedor guardado correctamente.', proveedor }) : Response.json({ proveedor: null }))
  vi.stubGlobal('fetch', fetchMock)
  render(<ProveedorPage />)
  await screen.findByText('Sin registrar')
  fireEvent.change(screen.getByLabelText('Razón social *'), { target: { value: proveedor.razon_social } })
  fireEvent.change(screen.getByLabelText('RUC *'), { target: { value: '123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar proveedor' }))
  expect(screen.getByRole('alert')).toHaveTextContent('11 dígitos')
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(0)
  fireEvent.change(screen.getByLabelText('RUC *'), { target: { value: proveedor.ruc } })
  fireEvent.change(screen.getByLabelText('Dirección *'), { target: { value: proveedor.direccion } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar proveedor' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Proveedor guardado correctamente.')
  expect(screen.getByText('Configurado')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/proveedores/principal', expect.objectContaining({ method: 'PUT', credentials: 'include',
    body: JSON.stringify({ ...proveedor, id_proveedor: undefined, telefono: '', correo: '' }) }))
})

it('carga la configuración y permite recuperar los datos guardados al deshacer cambios', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ proveedor })))
  render(<ProveedorPage />)
  await waitFor(() => expect(screen.getByLabelText('Razón social *')).toHaveValue(proveedor.razon_social))
  fireEvent.change(screen.getByLabelText('Dirección *'), { target: { value: 'Otro texto' } })
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer cambios' }))
  expect(screen.getByLabelText('Dirección *')).toHaveValue(proveedor.direccion)
})
