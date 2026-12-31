import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Controller} from './lib/controller.js';

export default class DockStudio extends Extension {
    enable() {
        const c = this.controller = new Controller(this);
        try {
            c.start();
        } catch (e) {
            this.disable();
            throw e;
        }
    }

    disable() {
        this.controller?.stop();
        this.controller = null;
    }
}
