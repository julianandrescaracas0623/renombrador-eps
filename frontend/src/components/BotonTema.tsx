import { IconMoon, IconSun } from '../icons'

export type Tema = 'light' | 'dark'

interface Props {
  tema: Tema
  onAlternar: () => void
  /** En la barra contraída solo se ve el ícono (con tooltip) */
  compacto?: boolean
}

export default function BotonTema({ tema, onAlternar, compacto = false }: Props) {
  const oscuro = tema === 'dark'

  return (
    <button
      type="button"
      className="boton-tema"
      onClick={onAlternar}
      aria-pressed={oscuro}
      data-tooltip={compacto ? (oscuro ? 'Modo oscuro: activado' : 'Modo oscuro: desactivado') : undefined}
    >
      <span className="boton-tema-icono">{oscuro ? <IconSun size={16} /> : <IconMoon size={16} />}</span>
      <span className="boton-tema-texto">Modo oscuro</span>
      <span className="boton-tema-interruptor" aria-hidden="true" />
    </button>
  )
}
