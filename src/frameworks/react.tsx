/**
 * Date3Input: React wrapper. The `<input>` is created and owned by date3 inside a container React renders,
 * so React never fights date3 over the DOM (works in StrictMode and with React 17 to 19).
 *
 *   const [due, setDue] = useState('');
 *   <Date3Input name="due" value={due} onChange={(d) => setDue(d.value)} options={{ mode: 'date' }} />
 *
 * `value` is the stored value (ISO for native-like modes, else `submitFormat` or `format`).
 * `onChange` fires for changes made in date3 only; setting `value` never echoes back.
 * Option changes go through `setOptions`; the instance is never rebuilt. The ref is the Date3 instance.
 */
import { forwardRef, useEffect, useRef } from 'react';
import type { CSSProperties, MutableRefObject, ReactElement, Ref } from 'react';
import { Date3 } from '../core/Date3';
import type { Date3Detail, Date3Options } from '../types';

export interface Date3InputProps {
    /** Controlled stored value. */
    value?: string;
    defaultValue?: string;
    onChange?: (detail: Date3Detail) => void;
    options?: Partial<Date3Options>;
    name?: string;
    id?: string;
    placeholder?: string;
    /** Class on the container. */
    className?: string;
    style?: CSSProperties;
    /** Extra attributes for the `<input>`, read on mount (required, disabled, aria-*, data-*...). */
    inputProps?: Record<string, string>;
}

/** Options compared by content, so inline objects do not call setOptions on every render. */
const keyOf = (v: unknown): string => JSON.stringify(v ?? {}, (_k, x: unknown) => (typeof x === 'function' || x instanceof RegExp ? String(x) : x));

function assignRef<T>(ref: Ref<T> | undefined, value: T): void {
    if (typeof ref === 'function') ref(value);
    else if (ref) (ref as MutableRefObject<T>).current = value;
}

/** Writes through the original's value hook, which re-syncs the display, without reporting it as a change. */
function push(d: Date3, value: string, pushing: MutableRefObject<boolean>): void {
    if (d.input.value === value) return;
    pushing.current = true;
    try {
        d.input.value = value;
    } finally {
        pushing.current = false;
    }
}

const Date3InputInner = (props: Date3InputProps, ref: Ref<Date3 | null>): ReactElement => {
    const box = useRef<HTMLSpanElement>(null);
    const inst = useRef<Date3 | null>(null);
    const pushing = useRef(false);
    const cb = useRef(props);
    cb.current = props;
    const refRef = useRef(ref);
    refRef.current = ref;
    const key = keyOf(props.options);

    useEffect(() => {
        const p = cb.current;
        const input = document.createElement('input');
        for (const [k, v] of Object.entries({ name: p.name, id: p.id, placeholder: p.placeholder, ...p.inputProps })) if (v !== undefined) input.setAttribute(k, v);
        input.value = p.value ?? p.defaultValue ?? '';
        box.current!.appendChild(input);
        const d = new Date3(input, p.options);
        inst.current = d;
        // The instance exists only after mount, so the ref is set here rather than with useImperativeHandle.
        assignRef(refRef.current, d);
        const off = d.on('change', (detail) => pushing.current || cb.current.onChange?.(detail));
        return () => {
            off();
            d.destroy();
            input.remove();
            inst.current = null;
            assignRef(refRef.current, null);
        };
    }, []);

    // The mount effect reads the first options; later changes are applied in place.
    const applied = useRef(key);
    useEffect(() => {
        if (!inst.current || applied.current === key) return;
        applied.current = key;
        inst.current.setOptions(props.options ?? {});
    }, [key]);

    useEffect(() => {
        if (inst.current && props.value !== undefined) push(inst.current, props.value, pushing);
    }, [props.value]);

    return <span ref={box} className={props.className} style={props.style} />;
};

export const Date3Input = forwardRef(Date3InputInner);
Date3Input.displayName = 'Date3Input';

export default Date3Input;
