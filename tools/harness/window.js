imports.gi.versions.Gtk = '4.0';
const {Gtk, GLib} = imports.gi;
const app = new Gtk.Application({application_id: 'test.ds.window'});
app.connect('activate', () => {
    const w = new Gtk.ApplicationWindow({application: app, title: 'ds-test', default_width: 700, default_height: 400});
    if (ARGV.includes('max'))
        w.maximize();
    if (ARGV.includes('full'))
        w.fullscreen();
    w.present();
});
app.run([]);
