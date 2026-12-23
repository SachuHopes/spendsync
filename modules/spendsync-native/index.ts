import { requireOptionalNativeModule } from 'expo';
export interface QueuedMessage { id: string; source: 'sms' | 'notification'; sender: string; body: string; receivedAt: number }
interface Native {
  isSmsGranted(): boolean; isNotificationAccessGranted(): boolean; openNotificationAccess(): void; setSource(source: 'sms' | 'notification', on: boolean): void;
  readSms(since: number, limit: number): Promise<Omit<QueuedMessage, 'id'>[]>; peekQueue(): Promise<QueuedMessage[]>; removeFromQueue(ids: string[]): Promise<void>; clearQueue(): Promise<void>;
  addListener(name: 'onMessage', f: () => void): { remove(): void };
}
/** Null on iOS, on the web and in Expo Go, where these Android features do not exist. */
export default requireOptionalNativeModule<Native>('SpendSync');
