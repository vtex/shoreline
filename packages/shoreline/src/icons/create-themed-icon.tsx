import type {
  ComponentPropsWithoutRef,
  ForwardRefExoticComponent,
  RefAttributes,
} from 'react'
import { forwardRef } from 'react'

import { useTheme } from '../components/theme'

export type IconComponent = ForwardRefExoticComponent<
  ComponentPropsWithoutRef<'svg'> & RefAttributes<SVGSVGElement>
>

/**
 * Creates an icon that renders the Phosphor drawing by default and the
 * Material drawing under `<ThemeProvider theme="horizon">`.
 * @example
 * export const IconBell = createThemedIcon('IconBell', Phosphor, Material)
 */
export function createThemedIcon(
  displayName: string,
  phosphor: IconComponent,
  material: IconComponent
): IconComponent {
  const Icon = forwardRef<SVGSVGElement, ComponentPropsWithoutRef<'svg'>>(
    function ThemedIcon(props, ref) {
      const Drawing = useTheme() === 'horizon' ? material : phosphor

      return <Drawing ref={ref} {...props} />
    }
  )

  Icon.displayName = displayName

  return Icon
}
