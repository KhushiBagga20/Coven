import { Component, type ReactNode } from 'react'

type Props = { fallback: ReactNode; children: ReactNode }
type State = { failed: boolean }

/**
 * A lost WebGL context or a failed scene throws during render. Without this it
 * would take the whole page down; instead that object quietly becomes its flat
 * version.
 */
export class ModelBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.warn('[COVEN] 3D failed, using the flat version instead.', error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
