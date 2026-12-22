// Script-tag build: window.Date3 with everything, window.date3, and the jQuery plugin when jQuery is on the page.
import * as api from './index';
import * as dates from './compat/dates';
import './frameworks/jquery';
import './element';

(window as unknown as { date3: typeof api.date3 }).date3 = api.date3;

// Script-tag pages opt in with data-date3 alone; the ESM build leaves calling autoInit() to the app.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => api.autoInit(), { once: true });
else api.autoInit();

export default {
    ...api,
    // The compat script tags use these instead of bundling their own copy.
    /** @internal */
    toDate: dates.toDate,
    /** @internal */
    momentFormat: dates.momentFormat,
    /** @internal */
    dateObject: dates.dateObject,
    /** @internal */
    compatMode: dates.compatMode,
    /** @internal */
    plainFooter: dates.plainFooter,
};
