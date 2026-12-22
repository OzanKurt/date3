// Script-tag build, loaded after date3.global.js: adds `$.fn.daterangepicker` and window.date3Daterangepicker.
import { daterangepicker } from './compat/daterangepicker';

(window as unknown as { date3Daterangepicker: typeof daterangepicker }).date3Daterangepicker = daterangepicker;
