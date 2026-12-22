// Script-tag build, loaded after date3.global.js: adds `$.fn.datepicker` and window.date3Datepicker.
import { datepicker } from './compat/datepicker';

(window as unknown as { date3Datepicker: typeof datepicker }).date3Datepicker = datepicker;
