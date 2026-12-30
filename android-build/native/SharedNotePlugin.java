package dev.fabesa.notepad;

import android.content.Intent;
import android.widget.Toast;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayDeque;
import java.util.UUID;

@CapacitorPlugin(name = "SharedNote")
public class SharedNotePlugin extends Plugin {
    private static final int MAX_TEXT = 200000;
    private static final int MAX_TITLE = 200;
    private static final int MAX_PENDING = 8;
    // Memory only: pending text is never logged, sent to a server, or automatically saved.
    private static final ArrayDeque<Entry> inbox = new ArrayDeque<>();
    private static final class Entry {
        final String id = UUID.randomUUID().toString();
        final String title, text, error;

        Entry(String title, String text, String error) {
            this.title = title;
            this.text = text;
            this.error = error;
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        Entry entry;
        try {
            if (!"text/plain".equalsIgnoreCase(intent.getType())) {
                entry = new Entry("", "", "invalid");
            } else {
                CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
                CharSequence title = intent.getCharSequenceExtra(Intent.EXTRA_SUBJECT);
                if (text == null || text.length() == 0 || text.length() > MAX_TEXT
                        || (title != null && title.length() > MAX_TITLE)) {
                    entry = new Entry("", "", "invalid");
                } else {
                    // Convert styled text to plain text; never resolve external URIs.
                    entry = new Entry(title == null ? "" : title.toString(), text.toString(), "");
                }
            }
        } catch (RuntimeException ex) {
            entry = new Entry("", "", "invalid");
        }
        synchronized (inbox) {
            if (inbox.size() >= MAX_PENDING) {
                Toast.makeText(getContext(),
                        "Notepad: revisá las notas compartidas pendientes / Review pending shared notes",
                        Toast.LENGTH_LONG).show();
                return;
            }
            inbox.addLast(entry);
        }
        // JS retrieves the queue after its UI is ready, also on cold start.
        notifyListeners("available", new JSObject());
    }

    @PluginMethod
    public void peek(PluginCall call) {
        JSObject result = new JSObject();
        synchronized (inbox) {
            Entry entry = inbox.peekFirst();
            result.put("pending", entry != null);
            if (entry != null) {
                result.put("id", entry.id);
                result.put("title", entry.title);
                result.put("text", entry.text);
                result.put("error", entry.error);
            }
        }
        call.resolve(result);
    }

    @PluginMethod
    public void acknowledge(PluginCall call) {
        String id = call.getString("id");
        synchronized (inbox) {
            Entry entry = inbox.peekFirst();
            if (entry == null || !entry.id.equals(id)) {
                call.reject("No matching pending share");
                return;
            }
            inbox.removeFirst();
        }
        call.resolve();
    }
}
