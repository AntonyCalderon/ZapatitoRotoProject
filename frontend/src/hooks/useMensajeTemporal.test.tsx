import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useMensajeTemporal } from './useMensajeTemporal'

function Aviso() {
  const [mensaje, setMensaje] = useMensajeTemporal('')
  return <><button onClick={() => setMensaje('Guardado.')}>Guardar</button>{mensaje && <p role="status">{mensaje}</p>}</>
}

afterEach(() => { cleanup(); vi.useRealTimers() })

it('cada operación dispone de tres segundos incluso cuando repite el mismo mensaje', () => {
  vi.useFakeTimers()
  const vista = render(<Aviso />)
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  act(() => vi.advanceTimersByTime(2999))
  expect(screen.getByRole('status')).toHaveTextContent('Guardado.')
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  act(() => vi.advanceTimersByTime(2999))
  expect(screen.getByRole('status')).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  vista.unmount()
  expect(vi.getTimerCount()).toBe(0)
})
