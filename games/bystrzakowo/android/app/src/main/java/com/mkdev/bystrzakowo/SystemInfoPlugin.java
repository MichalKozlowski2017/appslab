package com.mkdev.bystrzakowo;

import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * System version for the anonymous statistics, and whether the app runs in Firebase Test Lab
 * (the Google Play pre-launch report robot), so its events can be left out. JS part: `systemInfo` in @funfactory/core.
 */
@CapacitorPlugin(name = "SystemInfo")
public class SystemInfoPlugin extends Plugin {
    @PluginMethod
    public void get(PluginCall call) {
        JSObject r = new JSObject();
        r.put("os", "Android " + Build.VERSION.RELEASE);
        String lab = Settings.System.getString(getContext().getContentResolver(), "firebase.test.lab");
        r.put("testLab", "true".equals(lab));
        call.resolve(r);
    }
}
