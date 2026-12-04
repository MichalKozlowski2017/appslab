package com.mkdev.bystrzakowo;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugins from the app's own code (not from npm) are registered before the bridge starts.
        registerPlugin(SystemInfoPlugin.class);
        super.onCreate(savedInstanceState);
        // The phone has no working WebView: Capacitor shows its own message.
        if (getBridge() == null) return;
        WebView page = getBridge().getWebView();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            /** The page closes what is open. Otherwise the game goes to the background: a destroyed page would lose its last save. */
            @Override
            public void handleOnBackPressed() {
                page.evaluateJavascript("dispatchEvent(new Event('back', { cancelable: true }))", (unhandled) -> {
                    if (!"false".equals(unhandled)) moveTaskToBack(true);
                });
            }
        });
    }
}
