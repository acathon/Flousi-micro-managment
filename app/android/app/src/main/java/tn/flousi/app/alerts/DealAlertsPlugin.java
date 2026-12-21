package tn.flousi.app.alerts;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONException;

/** Called from the app (src/app/core/deal-alerts.ts): the list, the time, the permission, a test. */
@CapacitorPlugin(
    name = "FlousiAlerts",
    permissions = { @Permission(alias = DealAlertsPlugin.NOTIFICATIONS, strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class DealAlertsPlugin extends Plugin {

    static final String NOTIFICATIONS = "notifications";

    @PluginMethod
    public void configure(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("data is required");
            return;
        }
        try {
            DealAlerts.configure(getContext(), data);
            call.resolve();
        } catch (JSONException e) {
            call.reject("data is not valid JSON", e);
        }
    }

    @PluginMethod
    public void permission(PluginCall call) {
        resolveState(call);
    }

    /** Android 13 and later ask the user once; older versions only have the switch in settings. */
    @PluginMethod
    public void askPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState(NOTIFICATIONS) != PermissionState.GRANTED) {
            requestPermissionForAlias(NOTIFICATIONS, call, "afterAsk");
        } else {
            resolveState(call);
        }
    }

    @PermissionCallback
    private void afterAsk(PluginCall call) {
        resolveState(call);
    }

    @PluginMethod
    public void test(PluginCall call) {
        DealAlerts.test(getContext());
        call.resolve();
    }

    private void resolveState(PluginCall call) {
        String state;
        if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            state = "granted";
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState(NOTIFICATIONS) != PermissionState.DENIED) {
            // not asked yet, or refused once: Android can still ask
            state = "prompt";
        } else {
            state = "denied";
        }
        JSObject result = new JSObject();
        result.put("state", state);
        call.resolve(result);
    }
}
