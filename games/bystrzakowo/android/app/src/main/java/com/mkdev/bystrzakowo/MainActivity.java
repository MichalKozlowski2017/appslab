package com.mkdev.bystrzakowo;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins from the app's own code (not from npm) are registered before the bridge starts.
        registerPlugin(SystemInfoPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
