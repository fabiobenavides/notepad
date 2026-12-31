package dev.fabesa.notepad;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SharedNotePlugin.class);
        registerPlugin(NoteRemindersPlugin.class);
        boolean openedReminder = NoteRemindersPlugin.capture(getIntent());
        if (openedReminder) setIntent(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        // Capacitor forwards both the initial intent and subsequent shares to plugins.
        super.onNewIntent(intent);
        if (intent != null && (Intent.ACTION_SEND.equals(intent.getAction()) || NoteReminderReceiver.OPEN.equals(intent.getAction()))) {
            // Do not retain the original share in the activity intent across recreation.
            setIntent(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN));
        }
    }
}
