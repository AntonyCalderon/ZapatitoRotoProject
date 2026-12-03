import { render as renderBase, type RenderOptions } from '@testing-library/react'
import type { ReactNode } from 'react'
import ConfirmacionProvider from '../components/ConfirmacionProvider'

export * from '@testing-library/react'
export function render(ui: ReactNode, opciones?: RenderOptions) {
  return renderBase(<ConfirmacionProvider>{ui}</ConfirmacionProvider>, opciones)
}
