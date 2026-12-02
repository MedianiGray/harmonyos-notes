/*
 * Copyright (c) 2025 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License"),
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @file
 * @kit BasicServicesKit
 */
import type { Callback } from './@ohos.base';
/**
 * This module provides JavaScript APIs of the scan framework for discovering and connecting to scanners.
 *
 * > **NOTE**
 * > > This topic describes only public APIs provided by the module.
 *
 * @syscap SystemCapability.Print.PrintFramework
 * @since 20
 */
declare namespace scan {
    /**
     * Enumerates the scan error codes.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum ScanErrorCode {
        /**
         * No permission.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_NO_PERMISSION = 201,
        /**
         * Non-system application.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_NOT_SYSTEM_APPLICATION = 202,
        /**
         * Invalid parameter.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_INVALID_PARAMETER = 401,
        /**
         * Generic failure.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_GENERIC_FAILURE = 13100001,
        /**
         * RPC failure.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_RPC_FAILURE = 13100002,
        /**
         * Service failure.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_SERVER_FAILURE = 13100003,
        /**
         * Unsupported operation.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_UNSUPPORTED = 13100004,
        /**
         * Operation canceled.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_CANCELED = 13100005,
        /**
         * Device busy.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_DEVICE_BUSY = 13100006,
        /**
         * Invalid operation.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_INVALID = 13100007,
        /**
         * Paper jammed.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_JAMMED = 13100008,
        /**
         * Out of paper.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_NO_DOCS = 13100009,
        /**
         * Cover open.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_COVER_OPEN = 13100010,
        /**
         * I/O error.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_IO_ERROR = 13100011,
        /**
         * Insufficient memory.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_ERROR_NO_MEMORY = 13100012
    }
    /**
     * Enumerates the parameter constraint types.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum ConstraintType {
        /**
         * No constraint.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_CONSTRAINT_NONE = 0,
        /**
         * Range.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_CONSTRAINT_RANGE = 1,
        /**
         * Number list.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_CONSTRAINT_WORD_LIST = 2,
        /**
         * String list.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_CONSTRAINT_STRING_LIST = 3
    }
    /**
     * Enumerates the physical units.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum PhysicalUnit {
        /**
         * No unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_NONE = 0,
        /**
         * Pixel unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_PIXEL = 1,
        /**
         * Bit unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_BIT = 2,
        /**
         * Millimeter unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_MM = 3,
        /**
         * DPI unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_DPI = 4,
        /**
         * Percentage unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_PERCENT = 5,
        /**
         * Microsecond unit.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_UNIT_MICROSECOND = 6
    }
    /**
     * Enumerates the option value types.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum OptionValueType {
        /**
         * Boolean.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_TYPE_BOOL = 0,
        /**
         * Integer.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_TYPE_INT = 1,
        /**
         * Fixed-point number.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_TYPE_FIXED = 2,
        /**
         * String.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        SCAN_TYPE_STRING = 3
    }
    /**
     * Enumerates the scanner sync codes.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum ScannerSyncMode {
        /**
         * Update code, which indicates that the scanner ID changes.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        UPDATE_STR = 'update',
        /**
         * Deletion code, which indicates that the scanner is offline.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        DELETE_STR = 'delete'
    }
    /**
     * Enumerates the scanner discovery modes.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    enum ScannerDiscoveryMode {
        /**
         * Discovery mode of the network scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        TCP_STR = 'TCP',
        /**
         * Discovery mode of the USB scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        USB_STR = 'USB'
    }
    /**
     * Defines the range.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface Range {
        /**
         * Minimum value.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        minValue: number;
        /**
         * Maximum value.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        maxValue: number;
        /**
         * Quantized value.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        quantValue: number;
    }
    /**
     * Defines the scanner parameters.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface ScannerParameter {
        /**
         * Option name.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionName: string;
        /**
         * Option index.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionIndex: number;
        /**
         * Option title.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionTitle: string;
        /**
         * Option description.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionDesc: string;
        /**
         * Option value type.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionType: OptionValueType;
        /**
         * Physical unit of the option.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionUnit: PhysicalUnit;
        /**
         * Constraint type of the option.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionConstraintType: ConstraintType;
        /**
         * String constraints of the option.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionConstraintString?: string[];
        /**
         * Integer constraints of the option.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionConstraintInt?: number[];
        /**
         * Range constraint of the option.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        optionConstraintRange?: Range;
    }
    /**
     * Defines the scanner option value.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface ScannerOptionValue {
        /**
         * Value type.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        valueType: OptionValueType;
        /**
         * Value of the number type.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        numValue?: number;
        /**
         * Value of the string type.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        strValue?: string;
        /**
         * Value of the Boolean type.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        boolValue?: boolean;
    }
    /**
     * Defines the progress of scanning pictures.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface PictureScanProgress {
        /**
         * Progress percentage, whose value ranges from 0 to 100. Unit: %
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        progress: number;
        /**
         * File descriptor of the scanned picture.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        pictureFd: number;
        /**
         * Whether the picture is the last one to be scanned. The value **true** indicates that the picture is the last
         * one to be scanned, and **false** indicates that the picture is not the last one.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        isFinal: boolean;
    }
    /**
     * Defines the scanner.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface ScannerDevice {
        /**
         * Unique identifier of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        scannerId: string;
        /**
         * Discovery mode of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        discoveryMode: ScannerDiscoveryMode;
        /**
         * Unique ID of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        uniqueId: string;
        /**
         * Manufacturer of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        manufacturer: string;
        /**
         * Model of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        model: string;
        /**
         * Name of the scanner.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        deviceName: string;
    }
    /**
     * Defines the device to be synced from the scanner.
     *
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    interface ScannerSyncDevice {
        /**
         * Scanner ID.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        scannerId: string;
        /**
         * Discovery mode.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        discoveryMode: ScannerDiscoveryMode;
        /**
         * Unique ID.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        uniqueId: string;
        /**
         * Sync mode.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        syncMode: ScannerSyncMode;
        /**
         * Old scanner ID, which is valid only when **syncMode** is set to **update**.
         *
         * @syscap SystemCapability.Print.PrintFramework
         * @since 20
         */
        oldScannerId?: string;
    }
    /**
     * Initializes the scan service. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function init(): Promise<void>;
    /**
     * Exits the scan service. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function exit(): Promise<void>;
    /**
     * Starts scanner discovery. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function startScannerDiscovery(): Promise<void>;
    /**
     * Opens a scanner. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - ID of the scanner to be opened.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function openScanner(scannerId: string): Promise<void>;
    /**
     * Closes a scanner. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - ID of the scanner to be closed.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function closeScanner(scannerId: string): Promise<void>;
    /**
     * Obtains scanner parameters. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @returns { Promise<ScannerParameter[]> } Promise used to return the scanner parameters.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function getScannerParameter(scannerId: string): Promise<ScannerParameter[]>;
    /**
     * Sets scanner parameters. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @param { number } optionIndex - Index of the option to be set.
     * @param { ScannerOptionValue } value - Value to be set.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function setScannerParameter(scannerId: string, optionIndex: number, value: ScannerOptionValue): Promise<void>;
    /**
     * Sets the scan option to auto mode. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @param { number } optionIndex - Index of the option to be set to auto mode.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function setScanAutoOption(scannerId: string, optionIndex: number): Promise<void>;
    /**
     * Obtains the current scanner settings. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @param { number } optionIndex - Index of the option to be obtained.
     * @returns { Promise<ScannerOptionValue> } Promise used to return the scanner option value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function getScannerCurrentSetting(scannerId: string, optionIndex: number): Promise<ScannerOptionValue>;
    /**
     * Starts scanning. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @param { boolean } batchMode - Whether to use the batch processing mode. The value **true** indicates that the
     *     batch processing mode is used, and **false** indicates the opposite.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function startScan(scannerId: string, batchMode: boolean): Promise<void>;
    /**
     * Cancels scanning. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @returns { Promise<void> } Promise that returns no value.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function cancelScan(scannerId: string): Promise<void>;
    /**
     * Obtains the progress of scanning a picture. This API uses a promise to return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { string } scannerId - Scanner ID.
     * @returns { Promise<PictureScanProgress> } Promise used to return the progress.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function getPictureScanProgress(scannerId: string): Promise<PictureScanProgress>;
    /**
     * Registers a callback used to listen for the scanner discovery event. This API uses an asynchronous callback to
     * return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { 'scanDeviceFound' } type - Event type.
     * @param { Callback<ScannerDevice> } callback - Callback used to return the discovered scanner.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function on(type: 'scanDeviceFound', callback: Callback<ScannerDevice>): void;
    /**
     * Unregisters a callback used to listen for the scanner discovery event. This API uses an asynchronous callback to
     * return the result.
     *
     * @permission ohos.permission.PRINT
     * @param { 'scanDeviceFound' } type - Event type.
     * @param { Callback<ScannerDevice> } [callback] - Callback to unregister.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function off(type: 'scanDeviceFound', callback?: Callback<ScannerDevice>): void;
    /**
     * Registers a callback used to listen for the scanner sync event. This API uses an asynchronous callback to return
     * the result.
     *
     * @permission ohos.permission.MANAGE_PRINT_JOB
     * @param { 'scanDeviceSync' } type - Event type.
     * @param { Callback<ScannerSyncDevice> } callback - Callback used to return the synced scanner.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function on(type: 'scanDeviceSync', callback: Callback<ScannerSyncDevice>): void;
    /**
     * Unregisters a callback used to listen for the scanner sync event. This API uses an asynchronous callback to
     * return the result.
     *
     * @permission ohos.permission.MANAGE_PRINT_JOB
     * @param { 'scanDeviceSync' } type - Event type.
     * @param { Callback<ScannerSyncDevice> } [callback] - Callback to unregister.
     * @throws { BusinessError } 201 - Permission denied.
     * @syscap SystemCapability.Print.PrintFramework
     * @since 20
     */
    function off(type: 'scanDeviceSync', callback?: Callback<ScannerSyncDevice>): void;
}
export default scan;
