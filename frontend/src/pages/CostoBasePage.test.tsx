import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import CostoBasePage from './CostoBasePage'
import { consultarCosto, obtenerOpciones, registrarCosto } from '../services/costoBaseService'

vi.mock('../services/costoBaseService', () => ({
  obtenerOpciones: vi.fn(), consultarCosto: vi.fn(), registrarCosto: vi.fn(),
}))

afterEach(() => { cleanup(); vi.useRealTimers(); vi.resetAllMocks() })

async function abrir(costo: string | null = null) {
  vi.mocked(obtenerOpciones).mockResolvedValue({
    modelos: [{ id_modelo: 1, nombre_modelo: 'Threshold' }],
    tallas: [{ id_talla: 1, numero_talla: '40.0' }],
  })
  vi.mocked(consultarCosto).mockResolvedValue({ existe: costo !== null, costo_vigente: costo })
  render(<CostoBasePage />)
  await screen.findByRole('option', { name: 'Threshold' })
  fireEvent.change(screen.getByLabelText('Modelo de zapatilla'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Talla'), { target: { value: '1' } })
  await waitFor(() => expect(consultarCosto).toHaveBeenCalledWith(1, 1))
  await waitFor(() => expect(screen.queryByText('Consultando...')).not.toBeInTheDocument())
}

it('muestra el error solo al rechazar un importe no positivo y permite corregirlo', async () => {
  await abrir()
  expect(screen.queryByText(/El costo debe ser mayor que cero/)).not.toBeInTheDocument()
  const importe = screen.getByLabelText('Costo base de compra con IGV (S/)')
  for (const valor of ['-10', '0']) {
    fireEvent.change(importe, { target: { value: valor } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar costo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('El costo debe ser mayor que cero.')
    expect(importe).toBeEnabled()
    expect(registrarCosto).not.toHaveBeenCalled()
  }
  fireEvent.change(importe, { target: { value: '70.00' } })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Guardar costo' })).toBeEnabled()
})

it('avisa de una combinación existente con un único texto breve', async () => {
  await abrir('70.00')
  expect(screen.getByText('Este modelo con su respectiva talla ya tienen costo.')).toBeInTheDocument()
  expect(screen.queryByText(/otra funcionalidad|flete/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Guardar costo' })).toBeDisabled()
})

it('retira el éxito a los tres segundos sin mostrar una advertencia tras registrar', async () => {
  await abrir()
  vi.mocked(registrarCosto).mockResolvedValue({ costo: { costo_vigente: '70.00' } })
  fireEvent.change(screen.getByLabelText('Costo base de compra con IGV (S/)'), { target: { value: '70.00' } })
  vi.useFakeTimers()
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar costo' })) })
  expect(screen.getByRole('status')).toHaveTextContent('Costo base registrado correctamente.')
  act(() => vi.advanceTimersByTime(2999))
  expect(screen.getByRole('status')).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByText(/ya tienen costo/)).not.toBeInTheDocument()
})
