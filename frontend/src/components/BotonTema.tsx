import { IconMoon, IconSun } from '../icons'

export type Tema = 'light' | 'dark'

interface Props {
  tema: Tema
  onAlternar: () => void
}

export default function BotonTema({ tema, onAlternar }: Props) {
  const texto = tema === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'

  return (
    <button
      type="button"
      className="inline-flex size-9 items-center justify-center rounded-sm text-white/85 transition-colors hover:bg-white/12 hover:text-white"
      onClick={onAlternar}
      aria-label={texto}
      title={texto}
    >
      {tema === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
    </button>
  )
}
