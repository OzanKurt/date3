// Script-tag build, loaded after date3.global.js: adds `$.fn.datetimepicker` and window.date3Datetimepicker.
import { datetimepicker } from './compat/datetimepicker';

(window as unknown as { date3Datetimepicker: typeof datetimepicker }).date3Datetimepicker = datetimepicker;
