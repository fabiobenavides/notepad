package dev.fabesa.notepad;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;
import java.util.Iterator;
import java.util.Locale;
import java.util.regex.Pattern;

/** One device-local alarm for the earliest pending note. No note content is stored here. */
public class NoteReminderReceiver extends BroadcastReceiver {
    static final String OPEN = "dev.fabesa.notepad.OPEN_REMINDER";
    static final String FIRE = "dev.fabesa.notepad.FIRE_REMINDER";
    static final String CHANNEL = "note_reminders";
    private static final String PREFS = "notepad_reminders_v1";
    private static final Pattern ID = Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");
    private static final Object LOCK = new Object();
    private static final int MAX_NOTES = 3000;
    static boolean validId(String id) { return id != null && ID.matcher(id).matches(); }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    private static JSONObject current(Context c) throws JSONException { return new JSONObject(prefs(c).getString("entries", "{}")); }
    private static NotificationManager notifications(Context c) { return c.getSystemService(NotificationManager.class); }
    static boolean enabled(Context c) {
        NotificationManager manager = notifications(c);
        if (manager == null || !manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
    static void ensureChannel(Context c) {
        NotificationManager manager = notifications(c);
        if (manager == null || Build.VERSION.SDK_INT < 26) return;
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Notepad reminders / Recordatorios", NotificationManager.IMPORTANCE_DEFAULT));
    }
    private static PendingIntent alarmIntent(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, NoteReminderReceiver.class).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private static void reschedule(Context c, JSONObject entries) throws JSONException {
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        if (alarms == null) throw new IllegalStateException("Alarm service unavailable");
        long earliest = Long.MAX_VALUE;
        for (Iterator<String> ids = entries.keys(); ids.hasNext();) {
            JSONObject item = entries.getJSONObject(ids.next());
            if (!item.getBoolean("fired")) earliest = Math.min(earliest, item.getLong("at"));
        }
        PendingIntent pi = alarmIntent(c);
        if (earliest == Long.MAX_VALUE) alarms.cancel(pi);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, Math.max(System.currentTimeMillis(), earliest), pi);
    }
    private static void save(Context c, JSONObject entries, String language) {
        if (!prefs(c).edit().putString("entries", entries.toString()).putString("language", language).commit())
            throw new IllegalStateException("Could not persist reminder schedule");
    }
    static void sync(Context c, JSONArray desired, String language) throws JSONException {
        if (desired == null || desired.length() > MAX_NOTES || !("es".equals(language) || "en".equals(language))) throw new JSONException("Invalid reminder plan");
        synchronized (LOCK) {
            JSONObject old = current(c), next = new JSONObject();
            long now = System.currentTimeMillis();
            for (int i = 0; i < desired.length(); i++) {
                JSONObject item = desired.getJSONObject(i);
                String id = item.getString("id"); long at = item.getLong("at");
                if (!validId(id) || at <= 0 || at > 8640000000000000L || next.has(id)) throw new JSONException("Invalid reminder");
                JSONObject before = old.optJSONObject(id);
                boolean same = before != null && before.getLong("at") == at;
                // A past timestamp restored/imported from another device is shown in-app,
                // not emitted as a burst of old notifications.
                boolean fired = same ? before.getBoolean("fired") : at <= now;
                next.put(id, new JSONObject().put("at", at).put("fired", fired));
            }
            save(c, next, language);
            NotificationManager manager = notifications(c);
            for (Iterator<String> ids = old.keys(); ids.hasNext();) {
                String id = ids.next(); JSONObject after = next.optJSONObject(id);
                if (manager != null && (after == null || after.getLong("at") != old.getJSONObject(id).getLong("at"))) manager.cancel(id, 1);
            }
            ensureChannel(c);
            reschedule(c, next);
        }
    }
    private static void post(Context c, String id, String language) {
        if (!enabled(c)) return;
        boolean en = "en".equals(language);
        Intent open = new Intent(c, MainActivity.class).setAction(OPEN)
            .setData(Uri.parse("notepad-reminder://note/" + id))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        Notification notification = builder.setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("Notepad")
            .setContentText(en ? "A note reminder is due. Tap to open." : "Tenés un recordatorio pendiente. Tocá para abrir.")
            .setContentIntent(tap).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setCategory(Notification.CATEGORY_REMINDER).setDefaults(Build.VERSION.SDK_INT < 26 ? Notification.DEFAULT_ALL : 0).build();
        try { notifications(c).notify(id, 1, notification); } catch (SecurityException ignored) { /* permission changed */ }
    }
    @Override public void onReceive(Context c, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!FIRE.equals(action) && !Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        synchronized (LOCK) {
            try {
                JSONObject entries = current(c);
                String language = prefs(c).getString("language", "es");
                long now = System.currentTimeMillis();
                ensureChannel(c);
                // Persist completion before posting; a crash will not cause duplicated alerts.
                JSONArray due = new JSONArray();
                for (Iterator<String> ids = entries.keys(); ids.hasNext();) {
                    String id = ids.next(); JSONObject entry = entries.getJSONObject(id);
                    if (!entry.getBoolean("fired") && entry.getLong("at") <= now) {
                        entry.put("fired", true); due.put(id);
                    }
                }
                save(c, entries, language);
                reschedule(c, entries);
                for (int i=0; i<due.length(); i++) post(c, due.getString(i), language);
            } catch (JSONException | RuntimeException ignored) {
                // No note data is logged. The authoritative JS state is retried on next launch.
            }
        }
    }
}
