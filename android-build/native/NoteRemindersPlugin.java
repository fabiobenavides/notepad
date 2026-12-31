package dev.fabesa.notepad;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import java.util.ArrayDeque;

@CapacitorPlugin(name = "NoteReminders", permissions = {
    @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class NoteRemindersPlugin extends Plugin {
    private static final ArrayDeque<String> opens = new ArrayDeque<>();
    static boolean capture(Intent intent) {
        if (intent == null || !NoteReminderReceiver.OPEN.equals(intent.getAction())) return false;
        Uri uri = intent.getData();
        if (uri == null || !"notepad-reminder".equals(uri.getScheme()) || !"note".equals(uri.getHost())) return false;
        String id = uri.getLastPathSegment();
        if (!NoteReminderReceiver.validId(id)) return false;
        synchronized (opens) {
            if (opens.size() >= 16) opens.removeFirst();
            opens.addLast(id);
        }
        return true;
    }
    @Override protected void handleOnNewIntent(Intent intent) {
        if (capture(intent)) notifyListeners("open", new JSObject());
    }
    @PluginMethod public void takeOpen(PluginCall call) {
        JSObject result = new JSObject();
        synchronized (opens) {
            String id = opens.pollFirst(); if (id != null) result.put("id", id);
        }
        call.resolve(result);
    }
    private void permissionResult(PluginCall call) {
        JSObject result = new JSObject(); result.put("enabled", NoteReminderReceiver.enabled(getContext())); call.resolve(result);
    }
    @PluginMethod public void requestNotifications(PluginCall call) {
        NoteReminderReceiver.ensureChannel(getContext());
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED)
            requestPermissionForAlias("notifications", call, "notificationPermissionCallback");
        else permissionResult(call);
    }
    @PermissionCallback private void notificationPermissionCallback(PluginCall call) { permissionResult(call); }
    @PluginMethod public void sync(PluginCall call) {
        try {
            JSONArray desired = call.getArray("reminders");
            NoteReminderReceiver.sync(getContext(), desired, call.getString("language"));
            permissionResult(call);
        } catch (Exception ex) { call.reject("Could not sync local reminders"); }
    }
}
