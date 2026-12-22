export const ISO = { date: 'YYYY-MM-DD', time: 'HH:mm', datetime: 'YYYY-MM-DDTHH:mm' } as const;

const TOKEN = /\[([^\]]*)\]|(YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|A|a)/g;

type Part = { token: string } | { text: string };

const compiled = new Map<string, Part[]>();

function compile(format: string): Part[] {
    let parts = compiled.get(format);
    if (parts) return parts;
    parts = [];
    let end = 0;
    for (const m of format.matchAll(TOKEN)) {
        if (m.index > end) parts.push({ text: format.slice(end, m.index) });
        parts.push(m[2] ? { token: m[2] } : { text: m[1]! });
        end = m.index + m[0].length;
    }
    if (end < format.length) parts.push({ text: format.slice(end) });
    compiled.set(format, parts);
    return parts;
}

const nameCache = new Map<string, string[]>();

/** Month names (January first) or weekday names (Sunday first) for a name token. The result is cached: do not mutate. */
export function names(token: string, locale: string, width: 'long' | 'short' | 'narrow' = token.length === 4 ? 'long' : 'short'): string[] {
    const key = `${locale}|${token}|${width}`;
    let list = nameCache.get(key);
    if (list) return list;
    const month = token[0] === 'M';
    const intl = new Intl.DateTimeFormat(locale, { calendar: 'gregory', [month ? 'month' : 'weekday']: width });
    // 2023-01-01 is a Sunday.
    list = Array.from({ length: month ? 12 : 7 }, (_, i) => intl.format(month ? new Date(2023, i, 1, 12) : new Date(2023, 0, 1 + i, 12)));
    nameCache.set(key, list);
    return list;
}

// Turkish dotless i has no decomposition, so it needs its own mapping.
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function formatDate(date: Date, format: string, locale = 'en'): string {
    const month = date.getMonth();
    const day = date.getDate();
    const hours = date.getHours();
    return compile(format)
        .map((part) => {
            if ('text' in part) return part.text;
            const t = part.token;
            switch (t) {
                case 'YYYY': return pad(date.getFullYear(), 4);
                case 'YY': return pad(date.getFullYear() % 100);
                case 'MMMM':
                case 'MMM': return names(t, locale)[month]!;
                case 'MM': return pad(month + 1);
                case 'M': return String(month + 1);
                case 'DD': return pad(day);
                case 'D': return String(day);
                case 'dddd':
                case 'ddd': return names(t, locale)[date.getDay()]!;
                case 'HH': return pad(hours);
                case 'H': return String(hours);
                case 'hh': return pad(hours % 12 || 12);
                case 'h': return String(hours % 12 || 12);
                case 'mm': return pad(date.getMinutes());
                case 'm': return String(date.getMinutes());
                case 'ss': return pad(date.getSeconds());
                case 's': return String(date.getSeconds());
                case 'A': return hours < 12 ? 'AM' : 'PM';
                default: return hours < 12 ? 'am' : 'pm';
            }
        })
        .join('');
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pattern(token: string, locale: string): string {
    if (token === 'YYYY') return '\\d{4}';
    if (token === 'YY') return '\\d{2}';
    if (token === 'A' || token === 'a') return 'am|pm';
    if (token.length > 2) {
        // Longest first, so a name never loses to its own prefix.
        return names(token, locale).map(fold).sort((a, b) => b.length - a.length).map(escape).join('|');
    }
    return '\\d{1,2}';
}

/** Strict parse in local time. Returns null for anything that does not match the format or is not a real date. */
export function parseDate(text: string, format: string, locale = 'en'): Date | null {
    const tokens: string[] = [];
    const source = compile(format)
        .map((part) => {
            if ('text' in part) return escape(fold(part.text));
            tokens.push(part.token);
            return `(${pattern(part.token, locale)})`;
        })
        .join('');
    const match = new RegExp(`^${source}$`).exec(fold(text.trim()));
    if (!match) return null;

    let year: number | undefined;
    let month: number | undefined;
    let day: number | undefined;
    let weekday: number | undefined;
    let hours = 0;
    let minutes = 0;
    let seconds = 0;
    let meridiem = '';
    let half = false;
    for (const [i, t] of tokens.entries()) {
        const raw = match[i + 1]!;
        const n = Number(raw);
        switch (t) {
            case 'YYYY': year = n; break;
            case 'YY': year = 2000 + n; break;
            case 'MMMM':
            case 'MMM': month = names(t, locale).map(fold).indexOf(raw); break;
            case 'MM':
            case 'M': month = n - 1; break;
            case 'DD':
            case 'D': day = n; break;
            case 'dddd':
            case 'ddd': weekday = names(t, locale).map(fold).indexOf(raw); break;
            case 'HH':
            case 'H': hours = n; break;
            case 'hh':
            case 'h':
                if (n < 1 || n > 12) return null;
                hours = n;
                half = true;
                break;
            case 'mm':
            case 'm': minutes = n; break;
            case 'ss':
            case 's': seconds = n; break;
            default: meridiem = raw;
        }
    }
    if (hours > 23 || minutes > 59 || seconds > 59) return null;
    if (half && meridiem) hours = (hours % 12) + (meridiem === 'pm' ? 12 : 0);

    const hasAny = year !== undefined || month !== undefined || day !== undefined;
    // A time alone sits on 2000-01-01, a day without a DST change, so 02:30 stays 02:30 on a spring-forward day.
    const today = hasAny || !tokens.some((t) => /^[Hhms]/.test(t)) ? new Date() : new Date(2000, 0, 1);
    // Missing parts come from today only when the format has no coarser part to anchor them.
    const y = year ?? today.getFullYear();
    const m = month ?? (year !== undefined ? 0 : today.getMonth());
    const d = day ?? (hasAny ? 1 : today.getDate());
    const date = new Date(2000, 0, 1, hours, minutes, seconds);
    // setFullYear keeps years below 100 as written.
    date.setFullYear(y, m, d);
    if (date.getFullYear() !== y || date.getMonth() !== m || date.getDate() !== d) return null;
    if (weekday !== undefined && date.getDay() !== weekday) return null;
    return date;
}

const has = (format: string, re: RegExp) => compile(format).some((p) => 'token' in p && re.test(p.token));

export const hasDate = (format: string) => has(format, /^[YMDd]/);
export const hasTime = (format: string) => has(format, /^[Hhms]/);
export const hasSeconds = (format: string) => has(format, /^s/);
export const is12h = (format: string) => has(format, /^h/);
