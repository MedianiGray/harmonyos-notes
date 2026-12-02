/*
 * Copyright (c) 2021-2024 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License");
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
 * The **NotificationContent** defines the content structure of a notification and provides content description API
 * of multiple notification types. When an application needs to publish a notification, it can select the
 * corresponding content type API to construct the notification content based on the display requirements (such as
 * plain text, long text, multi-line text, picture, or live view).
 *
 * @file Some notification types and content
 * @kit NotificationKit
 */
import image from '../@ohos.multimedia.image';
import { Resource } from '../global/resource';
import type notificationManager from '../@ohos.notificationManager';
import notification from '../@ohos.notification';
/**
 * Describes the basic text notification, which is used to display the title and body content. It serves as the
 * basic content structure for other notification types. Other notification types (such as long text, multi-line
 * text, picture, and live view) inherit this API and extend their own specific fields on this basis.
 *
 * @crossplatform [since 12]
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationBasicContent {
    /**
     * Notification title, displayed at the top of the notification. It cannot be an empty string. The size does not
     * exceed 1024 bytes, and the excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    title: string;
    /**
     * Notification body content, displayed below the title. It cannot be an empty string. The size does not exceed
     * 3072 bytes, and the excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    text: string;
    /**
     * Additional notification content, which supplements the notification content and is not displayed in the
     * notification center. It defaults to empty. The size does not exceed 3072 bytes, and the excess part will be
     * truncated.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    additionalText?: string;
    /**
     * Picture displayed on the lock screen. This parameter is left empty by default. Currently, only the live view
     * notification is supported. The total number of the icon pixel bytes cannot exceed 192 KB (which is obtained
     * through getPixelBytesNumber). The recommended icon size is 128 x 128 pixels. The display effect depends on
     * the device capability and notification center UI style.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 12
     */
    lockscreenPicture?: image.PixelMap;
}
/**
 * Describes the long text notification. This API is inherited from NotificationBasicContent.
 *
 * > **NOTE**
 * >
 * > - When this notification type forms a group notification with other notifications, its display effect defaults
 * > to the collapsed state, and the displayed title and body are the **title** and **text** inherited from
 * > NotificationBasicContent. When this notification type is displayed alone and does not form a group notification
 * > with other notifications, its display effect defaults to the expanded state, where the displayed title is the
 * > expanded title **expandedTitle**, and the displayed body content is the long text **longText**.
 * >
 * > - When a user taps a group notification to view the notification details, the display effect of this
 * > notification changes to the expanded state.
 * >
 * > - The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @crossplatform [since 12]
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationLongTextContent extends NotificationBasicContent {
    /**
     * Full long text content displayed after the notification is expanded. It cannot be an empty string. The size
     * does not exceed 3072 bytes, and the excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    longText: string;
    /**
     * Notification summary content, which is a summary of the notification content and is not displayed in the
     * notification center. It cannot be an empty string. The size does not exceed 1024 bytes, and the excess part
     * will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    briefText: string;
    /**
     * Title when the notification is expanded. It cannot be an empty string. The size does not exceed 1024 bytes,
     * and the excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    expandedTitle: string;
}
/**
 * Describes the multi-line text notification. This API is inherited from NotificationBasicContent.
 *
 * > **NOTE**
 * >
 * > - When this notification type forms a group notification with other notifications, its display effect defaults
 * > to the collapsed state, and the displayed title and body are the **title** and **text** inherited from
 * > NotificationBasicContent. When this notification type is displayed alone and does not form a group notification
 * > with other notifications, its display effect defaults to the expanded state, where the displayed title is the
 * > expanded title **longTitle**, and the multi-line text content **lines** is displayed as the body.
 * >
 * > - When a user taps a group notification to view the notification details, the display effect of this
 * > notification changes to the expanded state.
 * >
 * > - The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @crossplatform [since 12]
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationMultiLineContent extends NotificationBasicContent {
    /**
     * Notification summary content, which is a summary of the notification content and is not displayed in the
     * notification center. It cannot be an empty string. The size does not exceed 1024 bytes, and the excess part
     * will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    briefText: string;
    /**
     * Title when the notification is expanded. It cannot be an empty string. The size does not exceed 1024 bytes,
     * and the excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    longTitle: string;
    /**
     * List of multi-line text displayed after the notification is expanded. Each line is displayed as an independent
     * entry and supports up to three lines. Each line size does not exceed 1024 bytes, excess part will be truncated.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    lines: Array<string>;
}
/**
 * Describes the picture-attached notification. This API is inherited from NotificationBasicContent.
 *
 * > **NOTE**
 * >
 * > - When this notification type forms a group notification with other notifications, its display effect defaults
 * > to the collapsed state, and the displayed title and body are the **title** and **text** inherited from
 * > NotificationBasicContent. When this notification type is displayed alone and does not form a group notification
 * > with other notifications, its display effect defaults to the expanded state, where the displayed title is the
 * > expanded title **expandedTitle**, and the displayed body is the **text** inherited from
 * > NotificationBasicContent and the picture content **picture** of this type.
 * >
 * > - When a user taps a group notification to view the notification details, the display effect of this
 * > notification changes to the expanded state.
 * >
 * > - The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationPictureContent extends NotificationBasicContent {
    /**
     * Notification summary content, which is a summary of the notification content and is not displayed in the
     * notification center. It cannot be an empty string. The size does not exceed 1024 bytes, and the excess part
     * will be truncated.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    briefText: string;
    /**
     * Title when the notification is expanded. It cannot be an empty string. The size does not exceed 1024 bytes,
     * and the excess part will be truncated.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    expandedTitle: string;
    /**
     * Picture content displayed after the notification is expanded. The total bytes of the image pixels (obtained
     * through getPixelBytesNumber) cannot exceed 2 MB.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    picture: image.PixelMap;
}
/**
 * Describes the system live view notification content, which is used to display real-time status information in
 * the live view. Third-party applications are not supported to directly create this notification type. After the
 * system proxy creates a system live view notification, a third-party application can publish a notification with
 * the same ID to update the specified content. This API is inherited from NotificationBasicContent.
 *
 * > **NOTE**
 * >
 * > The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export interface NotificationSystemLiveViewContent extends NotificationBasicContent {
    /**
     * Type identifier for marking the caller's service type, which is used to distinguish different live view service
     * scenarios.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    typeCode: number;
    /**
     * Capsule of the notification. This parameter is left empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    capsule?: NotificationCapsule;
    /**
     * Button of the notification. This parameter is left empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    button?: NotificationButton;
    /**
     * Time of the notification. This parameter is left empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    time?: NotificationTime;
    /**
     * Progress of the notification. This parameter is left empty by default.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    progress?: NotificationProgress;
}
/**
 * Describes the notification capsule, which is used to display the capsule form in the live view.
 *
 * > **NOTE**
 * >
 * > The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export interface NotificationCapsule {
    /**
     * Capsule title. The size does not exceed 202 bytes, and the excess part will be truncated. The value defaults to
     * empty.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    title?: string;
    /**
     * Capsule icon. The total bytes of the icon pixel does not exceed 192 KB (the total bytes of the icon pixel is
     * obtained through getPixelBytesNumber). It is recommended that the icon pixel dimensions be 128 x 128.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    icon?: image.PixelMap;
    /**
     * Capsule background color. Colors in rgb, rgba, or argb format are supported. Example of rgb format color:
     * **#ffffff**, **rgb(255, 100, 255)**. Example of rgba format color: **rgba(255, 100, 255, 0.5)**. Example of
     * argb format color: **#ff000000**. The size does not exceed 202 bytes, and the excess part will be truncated.
     * The value defaults to empty.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    backgroundColor?: string;
}
/**
 * Describes the notification button, which is used to display an interactive button in the live view.
 *
 * > **NOTE**
 * >
 * > The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export interface NotificationButton {
    /**
     * List of button names. Each name corresponds to the text displayed on a notification button. A maximum of 3
     * buttons is supported. The size of each name does not exceed 202 bytes, and the excess part will be truncated.
     * The value defaults to empty.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    names?: Array<string>;
    /**
     * List of button icons, corresponding one-to-one with **names**, with each icon displayed on its corresponding
     * button. A maximum of 3 icons is supported. The total bytes of icon pixels does not exceed 192 KB (the total
     * bytes of icon pixels is obtained through getPixelBytesNumber). It is recommended that the icon pixel dimensions
     * be 128 x 128. The value defaults to empty. This parameter is mutually exclusive with **iconsResource**; only
     * one of them can be used.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    icons?: Array<image.PixelMap>;
    /**
     * List of button icon resources, corresponding one-to-one with **names** via Resource references. A maximum of 3
     * resources is supported. The value defaults to empty. This parameter is mutually exclusive with **icons**; only
     * one of them can be used.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 12
     */
    iconsResource?: Array<Resource>;
}
/**
 * Describes the notification timing information.
 *
 * > **NOTE**
 * >
 * > The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export interface NotificationTime {
    /**
     * Initial time for the timer, which is used to set the starting point of the timer in the live view. The default
     * value is **0**. Unit: ms.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    initialTime?: number;
    /**
     * Whether it is countdown mode. The default value is **false**.
     *
     * - **true**: The time is displayed decreasing from initialTime.
     * - **false**: The time is displayed increasing from initialTime.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    isCountDown?: boolean;
    /**
     * Whether the timer is paused. The default value is **false**.
     *
     * - **true**: The timer is paused at the current value.
     * - **false**: The timer runs normally.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    isPaused?: boolean;
    /**
     * Whether the time information is displayed in the notification title. The default value is **false**.
     *
     * - **true**: The timer information will be embedded in the title area.
     * - **false**: The timer information is displayed in a separate area.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    isInTitle?: boolean;
}
/**
 * Describes the notification progress, which is used to display progress bar information in the live view.
 *
 * > **NOTE**
 * >
 * > The actual display effect depends on the device capabilities and the notification center UI style.
 *
 * @syscap SystemCapability.Notification.Notification
 * @since 11
 */
export interface NotificationProgress {
    /**
     * Maximum value of the progress.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    maxValue?: number;
    /**
     * Current value of the progress.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    currentValue?: number;
    /**
     * Whether to display the progress as a percentage. The value defaults to **false**.
     *
     * - **true**: The progress is displayed as a percentage.
     * - **false**: The progress is displayed as an absolute value.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    isPercentage?: boolean;
}
/**
 * Describes the notification contents.
 *
 * @crossplatform [since 12]
 * @syscap SystemCapability.Notification.Notification
 * @since 7
 */
export interface NotificationContent {
    /**
     * Notification content type.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     * @deprecated since 11
     * @useinstead NotificationContent#notificationContentType
     */
    contentType?: notification.ContentType;
    /**
     * Notification content type, used to specify the content layout type of the notification, which determines the
     * display style of the notification in the notification center. It must be used together with the corresponding
     * notification content object. For example, when this parameter is set to **NOTIFICATION_CONTENT_BASIC_TEXT**, the
     * **normal** field must be specified at the same time.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    notificationContentType?: notificationManager.ContentType;
    /**
     * Basic notification content. This parameter is used when **notificationContentType** is
     * **NOTIFICATION_CONTENT_BASIC_TEXT**. The notification displays the title and body in a plain text style.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    normal?: NotificationBasicContent;
    /**
     * Long text notification content. This parameter is used when **notificationContentType** is
     * **NOTIFICATION_CONTENT_LONG_TEXT**. The complete long text content can be displayed after the notification is
     * expanded.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    longText?: NotificationLongTextContent;
    /**
     * Multi-line notification content. This parameter is used when **notificationContentType** is
     * **NOTIFICATION_CONTENT_MULTILINE**. The notification is displayed in a multi-line list style after expansion.
     *
     * @crossplatform [since 12]
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    multiLine?: NotificationMultiLineContent;
    /**
     * Picture notification content. This parameter is used when **notificationContentType** is
     * **NOTIFICATION_CONTENT_PICTURE**. The picture can be displayed after the notification is expanded.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 7
     */
    picture?: NotificationPictureContent;
    /**
     * System live view notification content. Third-party applications are not supported to directly create this type
     * of notification. After a system agent creates a system live view notification, a third-party application can
     * publish a notification with the same ID to update the specified content.
     *
     * @syscap SystemCapability.Notification.Notification
     * @since 11
     */
    systemLiveView?: NotificationSystemLiveViewContent;
}
