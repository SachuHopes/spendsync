import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { boot, sync } from '../store';
const NAME = 'spendsync-sync';
/** Android decides the exact time. New SMS are caught at once by the native receiver, so nothing is missed in between. */
TaskManager.defineTask(NAME, async () => {
  try { await boot(); await sync('background'); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});
export async function schedule(on: boolean) {
  const has = await TaskManager.isTaskRegisteredAsync(NAME);
  if (on && !has) await BackgroundTask.registerTaskAsync(NAME, { minimumInterval: 60 });
  if (!on && has) await BackgroundTask.unregisterTaskAsync(NAME);
}
