/**
 * Phone notifications for new GRs that match the person's alerts. A background task wakes
 * about once an hour (the OS decides the exact time), reads the feed index and the newest
 * day files, and posts one local notification listing the matches. No push server is involved.
 * On the web this module does nothing.
 */
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { alertHits } from '../core/match';
import { fetchIndex, flatten, loadDays } from './feedClient';
import { loadSettings, saveSettings } from './settings';

export const TASK = 'nirnay-check-alerts';
const native = Platform.OS !== 'web';

/** Checks the feed and notifies about new matches. Returns how many were notified. */
export async function checkAndNotify(): Promise<number> {
  const settings = await loadSettings();
  if (!settings.notify) return 0;
  const index = await fetchIndex();
  const items = flatten(await loadDays(index.days.slice(0, 3), true));
  const since = settings.notifiedUpTo || new Date(Date.now() - 24 * 3600_000).toISOString();
  const hits = alertHits(items, settings.rules, since);
  if (hits.length === 0) return 0;
  const reasons = [...new Set(hits.flatMap((h) => h.reasons))].slice(0, 3).join(', ');
  await Notifications.scheduleNotificationAsync({
    content: {
      title: settings.lang === 'mr' ? `${hits.length} नवे शासन निर्णय: ${reasons}` : `${hits.length} new GRs: ${reasons}`,
      body: hits
        .slice(0, 3)
        .map((h) => `• ${h.gr.title}`)
        .join('\n'),
      data: { code: hits[0].gr.code },
    },
    trigger: null,
  });
  await saveSettings({ ...settings, notifiedUpTo: hits[0].gr.firstSeen });
  return hits.length;
}

if (native) {
  TaskManager.defineTask(TASK, async () => {
    try {
      await checkAndNotify();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export const notificationsSupported = native;

/** Asks for permission and starts the hourly check. Returns false when permission is refused. */
export async function enableNotifications(): Promise<boolean> {
  if (!native) return false;
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'GR alerts',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 60 });
  return true;
}

export async function disableNotifications(): Promise<void> {
  if (!native) return;
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
}
