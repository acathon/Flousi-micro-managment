package tn.flousi.app.widget;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Called from the app (src/app/core/widget-bridge.ts) each time the budget or the deals change. */
@CapacitorPlugin(name = "FlousiWidget")
public class FlousiWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("data is required");
            return;
        }
        WidgetData.save(getContext(), data);
        WidgetRender.updateAll(getContext());
        call.resolve();
    }
}
