/**
 * The name tags' elements, by person.
 *
 * The 3D scene knows where everybody's head is; the tags are ordinary HTML. The
 * scene moves them directly, so following a head costs no React render.
 */
export const plates = new Map<string, HTMLElement>()
