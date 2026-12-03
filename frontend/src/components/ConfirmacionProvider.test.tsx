import { useState } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import ConfirmacionProvider, { useConfirmacion } from './ConfirmacionProvider'

function Accion({ ejecutar }: { ejecutar: () => void }) {
  const solicitar = useConfirmacion()
  const [estado, setEstado] = useState('Pendiente')
  return <><button onClick={async () => {
    if (await solicitar('¿Deseas realizar esta acción?', { titulo: 'Revisar acción' })) {
      ejecutar(); setEstado('Confirmada')
    } else setEstado('Cancelada')
  }}>Abrir confirmación</button><p>{estado}</p></>
}

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

it('espera la decisión, permite desistir y conserva el foco dentro de la ventana', async () => {
  const ejecutar = vi.fn(), navegador = vi.spyOn(window, 'confirm')
  render(<ConfirmacionProvider><Accion ejecutar={ejecutar} /></ConfirmacionProvider>)
  const abrir = screen.getByRole('button', { name: 'Abrir confirmación' })
  abrir.focus()
  vi.useFakeTimers()
  fireEvent.click(abrir)
  const dialogo = screen.getByRole('dialog', { name: 'Revisar acción' })
  const volver = within(dialogo).getByRole('button', { name: 'Volver' })
  const confirmar = within(dialogo).getByRole('button', { name: 'Confirmar' })
  expect(volver).toHaveFocus()
  fireEvent.keyDown(volver, { key: 'Tab', shiftKey: true })
  expect(confirmar).toHaveFocus()
  fireEvent.keyDown(confirmar, { key: 'Tab' })
  expect(volver).toHaveFocus()
  act(() => vi.advanceTimersByTime(10000))
  expect(dialogo).toBeInTheDocument()
  await act(async () => { fireEvent.keyDown(dialogo, { key: 'Escape' }) })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(abrir).toHaveFocus()
  expect(ejecutar).not.toHaveBeenCalled()
  expect(navegador).not.toHaveBeenCalled()
})

it('ejecuta la acción únicamente después de aceptar dentro de la web', async () => {
  const ejecutar = vi.fn()
  render(<ConfirmacionProvider><Accion ejecutar={ejecutar} /></ConfirmacionProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Abrir confirmación' }))
  expect(ejecutar).not.toHaveBeenCalled()
  await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' })) })
  expect(ejecutar).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Confirmada')).toBeInTheDocument()
})
