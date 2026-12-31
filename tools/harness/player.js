const {Gio, GLib} = imports.gi;
const XML = `<node><interface name="org.mpris.MediaPlayer2.Player">
<property name="PlaybackStatus" type="s" access="read"/><property name="Metadata" type="a{sv}" access="read"/>
<method name="PlayPause"/><method name="Next"/><method name="Previous"/></interface></node>`;
const obj = Gio.DBusExportedObject.wrapJSObject(XML, {
    PlaybackStatus: 'Playing',
    Metadata: {'xesam:title': new GLib.Variant('s', 'Bài hát thử có tên khá dài'), 'xesam:artist': new GLib.Variant('as', ['Ca sĩ thử'])},
    PlayPause() {},
    Next() {},
    Previous() {},
});
Gio.bus_own_name(Gio.BusType.SESSION, 'org.mpris.MediaPlayer2.dstest', 0, c => obj.export(c, '/org/mpris/MediaPlayer2'), null, null);
if (ARGV[0] === 'hang')
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => GLib.usleep(600 * 1e6));
new GLib.MainLoop(null, false).run();
