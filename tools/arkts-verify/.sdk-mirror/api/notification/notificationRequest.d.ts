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
 * This module defines the data structure of a notification request, which is used to describe all information of a
 * notification, including notification content, identifier, display style, and interaction behavior.
 *
 * @file Information carried when a notification is sent
 * @kit NotificationKit
 */
import image from '../@ohos.multimedia.image';
import type notificationManager from '../@ohos.notificationManager';
import { NotificationContent } from './notificationContent';
import { NotificationActionButton } from './notificationActionButton';
import { NotificationTemplate } from './notificationTemplate';
import { NotificationFlags } from './notificationFlags';
import notification from '../@ohos.notification';
import { WantAgent } from '../@ohos.wantAgent';
/**
 * Describes part of the **wantAgent** information in NotificationRequest.
 *
 * @syscap SystemCapability.Notification.Notification
 * @stagemodelonly
 * @since 24
 */
export interface NotificationParameters {
    /**
     * **action** field passed in **want** when **wantAgent** is created. For details, see
     * [action]{@link @ohos.app.ability.Want:Want}.
     *
     * @syscap SystemCapability.Notification.Notification
     * @stagemodelonly
     * @since 24
     */
    wantAction?: string;
    /**
     * **uri** field passed in **want** when **wantAgent** is created. For details, see
     * [uri]{@link @ohos.app.ability.Want:Want}.
     *
     * @syscap SystemCapability.Notification.Notification
     * @stagemodelonly
     * @since 24
     */
    wantUri?: string;
    /**
     * **parameters** field passed in **want** when **wantAgent** is created. For details, see
     * [parameters]{@link @ohos.app.ability.Want:Want}.
     *
     * @syscap SystemCapability.Notification.Notification
     * @stagemodelonly
     * @since 24
     */
    wantParameters?: Record<string, Object>;
}
/**
 * Defines the data structure of a notification request, which is used to describe all information about a
 * notification, including the notification content, identifier, display style, and interaction behavior.
 *
 * @crossplatform [since 12]
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationRequest {
    /**
     * Notification display content, including the notification title and body.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    content: NotificationContent;
    /**
     * Notification ID. The default value is **0**. If a notification with the same ID exists, the notification is
     * updated. If no notification with the same ID exists, a new notification is created.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    id?: number;
    /**
     * Notification priority type. The default value is **OTHER**. If this parameter is set, the notification is pinned
     * on the top and displayed in a highlighted manner in the notification center. The actual display effect depends on
     * the device capability and notification center UI style.
     *
     * @syscap SystemCapability.Notification.Notification
     * @stagemodelonly
     * @since 23
     */
    priorityNotificationType?: notificationManager.PriorityNotificationType;
    /**
     * Unique identifier field carried when an application sends a notification, used for notification deduplication.
     * If the same application publishes notifications carrying the same **appMessageId** through different channels such
     * as local and cloud, the device displays only one message, and subsequent duplicate notifications received will be
     * silently deduplicated without being displayed or alerted. The deduplication identifier is valid only within 24
     * hours after the notification is published, and becomes invalid after 24 hours or after the device restarts. The
     * size does not exceed 202 bytes, and the excess part will be truncated. The value is empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 12
     */
    appMessageId?: string;
    /**
     * Notification slot type. The default value is **OTHER_TYPES**.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     * @deprecated since 11
     * @useinstead NotificationRequest#notificationSlotType
     */
    slotType?: notification.SlotType;
    /**
     * Notification slot type. The default value is **OTHER_TYPES**. The notification reminder mode varies depending on
     * the notification slot type.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    notificationSlotType?: notificationManager.SlotType;
    /**
     * Not supported currently.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isOngoing?: boolean;
    /**
     * Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isUnremovable?: boolean;
    /**
     * Whether to update notifications only. The default value is **false**.
     *
     * - **true**: If a notification with the same ID exists, the notification is updated. If no notification with the
     * same ID exists, the update fails and no new notification is created.
     * - **false**: If a notification with the same ID exists, the notification is updated. If no notification with the
     * same ID exists, a new notification is created.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 18
     */
    updateOnly?: boolean;
    /**
     * Notification delivery time. This parameter is automatically generated by the system and does not require
     * configuration. Data format: timestamp. Unit: millisecond.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    deliveryTime?: number;
    /**
     * Whether the notification is automatically cleared when the notification carries **wantAgent** or **actionButtons**.
     * This parameter is valid only when the notification carries **wantAgent** or **actionButtons**. The default value is
     * **true**.
     *
     * - **true**: The current notification is automatically cleared after the notification or button is tapped.
     * - **false**: The current notification is retained after the notification or button is tapped.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    tapDismissed?: boolean;
    /**
     * Scheduled auto-delete time for the notification. You can set this parameter to automatically delete the
     * notification after the specified time. Default value: **0**. This parameter does not take effect if a value less
     * than 0 or a past time is passed in.
     * Data format: timestamp. Unit: millisecond. For example, to delete a notification after it has been retained for
     * 3 seconds (3000 ms), the corresponding deletion time is: **new Date().getTime()** + 3000.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    autoDeletedTime?: number;
    /**
     * Behavior intent of an application, which is triggered when a notification is clicked. This parameter is left
     * empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    wantAgent?: WantAgent;
    /**
     * Extended parameters, used to provide custom services for applications. This parameter is left blank by default.
     *
     * The key value is assigned by the system. Manual modification does not take effect. The system automatically changes
     * the value to the actual value during data transmission.
     *
     * - **ohos.notificationManager.wantUri**: **uri** field in the [Want]{@link @ohos.app.ability.Want:Want} object,
     * which is passed to the application when the user taps a notification. This field can be obtained via the
     * [getActiveNotifications]{@link @ohos.notification:notification.getActiveNotifications(callback: AsyncCallback<Array<NotificationRequest>>)}
     * API call.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    extraInfo?: {
        [key: string]: any;
    };
    /**
     * Background color of the notification. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    color?: number;
    /**
     * Whether the notification background color can be enabled. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    colorEnabled?: boolean;
    /**
     * Whether to send a notification only once when the notification is published or updated. The default value is
     * **false**.
     *
     * - **true**: A notification is sent only when the notification is published for the first time. For subsequent
     * update, the notification mode is changed to
     * [LEVEL_LOW]{@link @ohos.notificationManager:notificationManager.SlotLevel}.
     * - **false**: A notification is sent based on the configured notification mode.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isAlertOnce?: boolean;
    /**
     * Whether to display the stopwatch. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isStopwatch?: boolean;
    /**
     * Whether to display the countdown time. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isCountDown?: boolean;
    /**
     * Whether the notification is displayed as a floating icon in the status bar. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    isFloatingIcon?: boolean;
    /**
     * Notification label. The **label** field functions similarly to an ID and can be used alone or combined with the
     * ID to serve as the notification identifier. It is recommended to use the ID. If the **label** is not empty when a
     * notification is published, the corresponding **label** must also be specified when the notification is updated or
     * deleted. The size does not exceed 202 bytes, and the excess part will be truncated. The value is empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    label?: string;
    /**
     * Notification badge type. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    badgeIconStyle?: number;
    /**
     * Whether to display the time when the notification is delivered. Not supported currently.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    showDeliveryTime?: boolean;
    /**
     * Notification button. This parameter is left empty by default. A notification can contain a maximum of two buttons.
     * Since API version 16, a notification can contain a maximum of three buttons for wearables.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    actionButtons?: Array<NotificationActionButton>;
    /**
     * Small notification icon. This parameter is left empty by default. The total number of the icon pixel bytes cannot
     * exceed 192 KB (which is obtained through
     * [getPixelBytesNumber]{@link @ohos.multimedia.image:image.PixelMap.getPixelBytesNumber}). The setting does not take
     * effect if the limit is exceeded. When **smallIcon** is not set, the notification displays the default application
     * icon. The recommended icon size is 128 × 128 pixels. The display effect depends on the device capability and
     * notification center UI style.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    smallIcon?: image.PixelMap;
    /**
     * Large notification icon. This parameter is left empty by default. The total number of the icon pixel bytes cannot
     * exceed 192 KB (which is obtained through
     * [getPixelBytesNumber]{@link @ohos.multimedia.image:image.PixelMap.getPixelBytesNumber}). The setting does not take
     * effect if the limit is exceeded. When **largeIcon** is not set, the notification does not display a large icon. The
     * recommended icon size is 128 × 128 pixels. The display effect depends on the device capability and notification
     * center UI style.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    largeIcon?: image.PixelMap;
    /**
     * Notification overlay icon. This parameter is left empty by default. The total bytes of the icon pixels cannot
     * exceed 192 KB.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 23
     */
    overlayIcon?: image.PixelMap;
    /**
     * Group to which the notification belongs. When different notifications have the same **groupName**, these
     * notifications will be displayed as a group. The size does not exceed 202 bytes, and the excess part will be
     * truncated. The value is empty by default.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    groupName?: string;
    /**
     * Name of the application that creates the notification.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    readonly creatorBundleName?: string;
    /**
     * UID of the application that creates the notification.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    readonly creatorUid?: number;
    /**
     * PID used for creating the notification.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    readonly creatorPid?: number;
    /**
     * ID of the user who creates the notification.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    readonly creatorUserId?: number;
    /**
     * Path of the custom application notification ringtone resource. By default, this parameter is left empty. The
     * following two types of audio resources are supported:
     *
     * - Resource file: Audio file preconfigured in the application. It must be stored in the **resources/rawfile**
     * directory. To use the resource file, directly pass the file name.
     * - Sandbox file: Audio file downloaded from the network or generated by the user. It must be stored in the **files**
     * directory or its subdirectory in the EL1 area of the
     * [sandbox file directory](docroot://file-management/app-sandbox-directory.md#application-sandbox-directory-and-application-sandbox-path)
     * . The input format is **uri::{fileUri}**, where **fileUri** is the path obtained through
     * [getUriFromPath]{@link @ohos.file.fileuri:fileUri.getUriFromPath}. For example, if an application transfers the
     * downloaded audio resource demo.mp3 to the sandbox file directory /data/storage/el1/base/files/, the path
     * obtained through **getUriFromPath** is **file://{bundleName}/data/storage/el1/base/files/demo.mp3**. You can use
     * this path to release a notification to play the audio resource downloaded by the application.
     *
     * Supported formats: M4A, AAC, MP3, OGG, WAV, FLAC, and AMR.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 12
     */
    sound?: string;
    /**
     * Unique ID of the notification.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    readonly hashCode?: string;
    /**
     * Notification template. This parameter is left empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    template?: NotificationTemplate;
    /**
     * Distributed notification options. Not supported currently.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    distributedOption?: DistributedOptions;
    /**
     * Notification flags. The default value is empty. This parameter is writable since API version 23. You can set
     * this parameter to reduce the notification modes. This parameter does not take effect when the notification slot
     * type is LIVE_VIEW.
     *
     * @readonly [since 8 - 22]
     * @syscap SystemCapability.Notification.Notification
     * @FaAndStageModel [since 23]
     * @since 8
     */
    notificationFlags?: NotificationFlags;
    /**
     * Behavior intent of an application, which is triggered when a notification is removed. This parameter is left
     * empty by default. Currently, redirection to UIAbility is not supported. Only common events can be published (that
     * is, the **actionType** field of WantAgentInfo is set to **4**).
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 9
     */
    removalWantAgent?: WantAgent;
    /**
     * Number of notifications displayed on the application icon. The value is accumulated. The default value is **0**.
     *
     * If the value of **badgeNumber** is less than or equal to 0, the badge number is not displayed;
     *
     * if the value is greater than 99, **99+** is displayed on the badge.
     *
     * For example, if an application publishes three notifications, and `badgeNumber` is set to **2**, **0**, and **3**
     * in sequence, the application displays **2**, **2**, and **5** accordingly.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 9
     */
    badgeNumber?: number;
}
/**
 * Describes options for cross-device notifications. Not supported currently.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 8
 */
export interface DistributedOptions {
    /**
     * Whether cross-device notifications are supported. The default value is **true**.
     *
     * - **true**: cross-device notifications are supported.
     * - **false**: cross-device notifications are not supported.
     *
     * @default true
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    isDistributed?: boolean;
    /**
     * List of the devices to which the notification can be synchronized.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    supportDisplayDevices?: Array<string>;
    /**
     * List of the devices on which the notification can be opened.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 8
     */
    supportOperateDevices?: Array<string>;
}
