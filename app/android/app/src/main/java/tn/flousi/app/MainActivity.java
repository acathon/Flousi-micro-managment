package tn.flousi.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import tn.flousi.app.alerts.DealAlertsPlugin;
import tn.flousi.app.vault.FlousiVaultPlugin;
import tn.flousi.app.widget.FlousiWidgetPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // our own plugins (home-screen widgets, encrypted Gemini key, daily deals notification) must be registered before the bridge starts
        registerPlugin(FlousiWidgetPlugin.class);
        registerPlugin(FlousiVaultPlugin.class);
        registerPlugin(DealAlertsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
