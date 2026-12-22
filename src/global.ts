// Script-tag build: window.Date3 with everything, window.date3, and the jQuery plugin when jQuery is on the page.
import * as api from './index';
import './frameworks/jquery';

(window as unknown as { date3: typeof api.date3 }).date3 = api.date3;

export default { ...api };
