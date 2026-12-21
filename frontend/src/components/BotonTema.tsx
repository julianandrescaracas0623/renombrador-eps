import { opcionMenu, textoMenu } from '../estilos'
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
      className={opcionMenu}
      onClick={onAlternar}
      aria-label={texto}
      title={texto}
    >
      {tema === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
      <span className={`max-lg:sr-only ${textoMenu}`}>{tema === 'dark' ? 'Tema claro' : 'Tema oscuro'}</span>
    </button>
  )
}
