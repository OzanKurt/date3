// Script-tag build, loaded after date3.global.js: adds `$.fn.clockpicker` and window.date3Clockpicker.
import { clockpicker } from './compat/clockpicker';

(window as unknown as { date3Clockpicker: typeof clockpicker }).date3Clockpicker = clockpicker;
