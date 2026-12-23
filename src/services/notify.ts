import * as N from 'expo-notifications';
N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
const ready = N.setNotificationChannelAsync('money', { name: 'Budgets and bills', importance: N.AndroidImportance.DEFAULT, lockscreenVisibility: N.AndroidNotificationVisibility.PRIVATE }).catch(() => null);
export const askNotify = async () => (await N.requestPermissionsAsync()).granted;
export async function push(id: string, title: string, body: string, at?: number) {
  await ready; if (!(await N.getPermissionsAsync()).granted) return;
  await N.scheduleNotificationAsync({ identifier: id, content: { title, body }, trigger: at ? { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'money' } : { channelId: 'money' } });
}
export const clearNotify = () => N.cancelAllScheduledNotificationsAsync();
