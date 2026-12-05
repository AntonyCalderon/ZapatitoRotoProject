import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import Login from './Login'
import { useAuthStore } from '../store/authStore'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); useAuthStore.setState({ user: null }) })

it('muestra el mensaje JSON del HTTP 429 sin reintentar ni iniciar sesión', async () => {
  const mensaje = 'Demasiados intentos de inicio de sesión. Inténtalo nuevamente cuando termine el bloqueo de 15 minutos.'
  const fetchMock = vi.fn(async () => Response.json({ mensaje }, {
    status: 429, headers: { 'Retry-After': '900' }
  }))
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient()
  render(<QueryClientProvider client={client}><MemoryRouter><Login /></MemoryRouter></QueryClientProvider>)

  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ventas@qa.invalid' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave-de-prueba' } })
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(mensaje)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled())
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
    method: 'POST', credentials: 'include'
  }))
  expect(useAuthStore.getState().user).toBeNull()
  client.clear()
})
