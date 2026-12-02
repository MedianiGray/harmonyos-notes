/*
 * Copyright (c) 2021-2024 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License"),
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @file Description of the notification channel
 * @kit NotificationKit
 */
import notification from '../@ohos.notification';
import type notificationManager from '../@ohos.notificationManager';
/**
 * The **NotificationSlot** module provides APIs for defining the notification slots. The notification reminder modes
 * vary according to notification slots.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationSlot {
    /**
     * Channel type.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     * @deprecated since 11
     * @useinstead NotificationSlot#notificationType
     */
    type?: notification.SlotType;
    /**
     * Slot type. Different slot types have different notification reminder types.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    notificationType?: notificationManager.SlotType;
    /**
     * Notification level.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     * @deprecated since 20
     * @useinstead NotificationSlot#notificationLevel
     */
    level?: notification.SlotLevel;
    /**
     * Notification level, which is used to describe the display priority and alert intensity of notifications of this
     * channel type.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 20
     */
    notificationLevel?: notificationManager.SlotLevel;
    /**
     * Description of the notification channel. The size cannot exceed 243 bytes, and the excess part will be
     * truncated.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    desc?: string;
    /**
     * Whether to display the badge. The default value is **true**.
     *
     * - **true**: Display the badge.
     * - **false**: Do not display the badge.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    badgeFlag?: boolean;
    /**
     * Whether to bypass Do Not Disturb mode in the system. The default value is **false**.
     *
     * - **true**: Bypass Do Not Disturb mode, and notifications will still be alerted in Do Not Disturb mode.
     * - **false**: Do not bypass Do Not Disturb mode, and notifications will not be alerted in Do Not Disturb mode.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    bypassDnd?: boolean;
    /**
     * Mode for displaying the notification on the lock screen. This is a reserved capability and is not supported
     * currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    lockscreenVisibility?: number;
    /**
     * Whether to enable vibration. The default value is **false**.
     *
     * - **true**: yes.
     * - **false**: no.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    vibrationEnabled?: boolean;
    /**
     * File name of the custom ringtone for notifications from this channel. The file is placed in the
     * **resources/rawfile** directory, and formats such as M4A, AAC, MP3, OGG, WAV, FLAC, and AMR are supported. The
     * size cannot exceed 243 bytes, and the excess part will be truncated.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    sound?: string;
    /**
     * Whether to enable the light. The default value is **false**.
     *
     * - **true**: yes.
     * - **false**: no.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    lightEnabled?: boolean;
    /**
     * Indicator color of the notification. This is a reserved capability and is not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    lightColor?: number;
    /**
     * Vibration mode of the notification. This is a reserved capability and is not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    vibrationValues?: Array<number>;
    /**
     * Whether to allow notifications of this slot type to be published.
     *
     * - **true**: yes.
     * - **false**: no.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 9
     */
    readonly enabled?: boolean;
}
