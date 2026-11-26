import type {LayoutProps} from 'sanity'

/**
 * Fixes to the Studio's own styling, around its whole layout (`studio.components.layout`, sanity.config.ts).
 *
 * The arrow beside a collapsible field's title ("› Section settings") is a 21px icon (Sanity UI 5's `Icon`,
 * size 1) in a 9 × 9px box pinned to the top of the row, so it hangs below the title and runs into it. Unchanged
 * as of Sanity 6.25. The box is let size itself to the icon, centred against the title, and pulled left so the
 * arrow sits on the field's border line. The legend sits a few wrappers inside its fieldset, so it is matched on its
 * own. Selectors are by element and `data-ui="Icon"` (which Sanity UI sets),
 * not by generated class names (which change between versions); they outrank Sanity's single-class rules. Remove
 * once Sanity fixes it.
 */
const STUDIO_FIXES = `
  legend > button {
    align-items: center;
  }
  legend > button > :has(> [data-ui="Icon"]) {
    display: flex;
    width: auto;
    height: auto;
    margin: 0 0.0625rem 0 -0.375rem;
  }
  legend > button > * > [data-ui="Icon"] {
    flex: none;
  }
`

export function StudioLayout(props: LayoutProps) {
  return (
    <>
      <style>{STUDIO_FIXES}</style>
      {props.renderDefault(props)}
    </>
  )
}
