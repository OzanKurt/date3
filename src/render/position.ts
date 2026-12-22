/**
 * Popup positioning and modal compatibility, adapted from tel3's src/render/position.ts.
 *
 * The popup is moved into its parent and placed with viewport (fixed) coordinates, which need
 * no knowledge of the parent's scroll offset or positioning and escape `overflow:hidden`.
 * Inside a modal it is appended to the modal (Bootstrap: its `.modal-content`) so the modal's
 * focus trap treats the popup's buttons as inside the modal.
 */

const MODAL_SELECTOR = 'dialog, .modal, [role="dialog"], [x-trap], .fixed[x-data]';
const EDGE = 8;

/** Resolve where the popup lives. */
export function resolvePopupParent(control: HTMLElement, appendTo: 'body' | 'parent' | HTMLElement): HTMLElement {
    // nodeType instead of instanceof: an element from another frame is still an element.
    if (typeof appendTo === 'object' && appendTo?.nodeType === 1) return appendTo;
    if (appendTo === 'parent') return control.parentElement ?? document.body;
    const modal = control.closest<HTMLElement>(MODAL_SELECTOR);
    if (modal) return modal.querySelector<HTMLElement>('.modal-content') ?? modal;
    return document.body;
}

/** Open upward when there isn't room below but there is above. */
export function computeFlip(rect: { top: number; bottom: number }, popupHeight: number, viewportHeight: number): boolean {
    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    return spaceBelow < popupHeight && spaceAbove > spaceBelow;
}

/** Place the popup with fixed (viewport) coordinates under or above the control, clamped to the screen. */
export function placePopup(control: HTMLElement, popup: HTMLElement, gap: number, opens?: 'left' | 'right' | 'center', drops?: 'up' | 'down' | 'auto'): void {
    const s = popup.style;
    s.position = 'fixed';
    const cr = control.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    s.right = 'auto';
    const w = popup.offsetWidth;
    const x = opens === 'left' ? cr.right - w : opens === 'center' ? cr.left + (cr.width - w) / 2 : cr.left;
    s.left = `${Math.max(EDGE, Math.min(x, vw - w - EDGE))}px`;
    if (drops === 'up' || (drops !== 'down' && computeFlip(cr, popup.offsetHeight || 0, vh))) {
        s.top = 'auto';
        s.bottom = `${vh - cr.top + gap}px`;
    } else {
        s.bottom = 'auto';
        s.top = `${cr.bottom + gap}px`;
    }
}
