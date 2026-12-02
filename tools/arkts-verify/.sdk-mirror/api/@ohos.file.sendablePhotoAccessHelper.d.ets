/*
 * Copyright (C) 2024 Huawei Device Co., Ltd.
 * Licensed under the Apache License, Version 2.0 (the "License");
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
 * @file Helper functions to access image and video assets
 * @kit MediaLibraryKit
 */
import type Context from './application/Context';
import type image from './@ohos.multimedia.image';
import lang from '../arkts/@arkts.lang';
import photoAccessHelper from './@ohos.file.photoAccessHelper';
/**
 * The module provides APIs for album management, including creating an album and accessing and modifying media data in
 * an album, based on a [Sendable](docroot://arkts-utils/arkts-sendable.md) object.
 *
 * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
 * @atomicservice
 * @since 12
 */
declare namespace sendablePhotoAccessHelper {
    /**
     * Obtains a PhotoAccessHelper instance, which can be used for accessing and modifying media files in an album.
     *
     * @param { Context } context - Context of the ability instance.
     * @returns { PhotoAccessHelper } PhotoAccessHelper instance obtained.
     * @throws { BusinessError } 401 - Parameter error. Possible causes:
     *     <br>1. Mandatory parameters are left unspecified;
     *     <br>2. Incorrect parameter types;
     *     <br>3. Parameter verification failed.
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @StageModelOnly
     * @atomicservice
     * @since 12
     */
    function getPhotoAccessHelper(context: Context): PhotoAccessHelper;
    /**
     * Enumerates media file types.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @atomicservice
     * @since 12
     */
    const enum PhotoType {
        /**
         * Image.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 12
         */
        IMAGE = 1,
        /**
         * Video.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 12
         */
        VIDEO = 2
    }
    /**
     * Enumerates the [PhotoAsset]{@link sendablePhotoAccessHelper.PhotoAsset} types.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @atomicservice
     * @since 14
     */
    enum PhotoSubtype {
        /**
         * Photo, which is the default type.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 14
         */
        DEFAULT = 0,
        /**
         * Moving photo.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 14
         */
        MOVING_PHOTO = 3,
        /**
         * Burst photo.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 14
         */
        BURST = 4
    }
    /**
     * Enumerates the dynamic range types of media assets.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 14
     */
    enum DynamicRangeType {
        /**
         * Standard dynamic range (SDR).
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 14
         */
        SDR = 0,
        /**
         * High dynamic range (HDR).
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 14
         */
        HDR = 1
    }
    /**
     * Provides APIs for encapsulating file asset attributes.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @atomicservice
     * @since 12
     */
    interface PhotoAsset extends lang.ISendable {
        /**
         * uri of the asset.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 12
         */
        readonly uri: string;
        /**
         * Photo type, image or video
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly photoType: PhotoType;
        /**
         * Display name (with a file name extension) of the asset.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly displayName: string;
        /**
         * Obtains a **PhotoAsset** member parameter.
         *
         * @param { string } member - Name of the member parameter to obtain.
         *     <br>Except **'uri'**, **'media_type'**, **'subtype'**, and **'display_name'**, you must pass in
         *     [PhotoKeys]{@link @ohos.file.photoAccessHelper:photoAccessHelper.PhotoKeys} in **fetchColumns**. For example,
         *     to obtain the title, pass in **fetchColumns: ['title']**.
         * @returns { photoAccessHelper.MemberType } **PhotoAsset** member parameter obtained.
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        get(member: string): photoAccessHelper.MemberType;
        /**
         * Sets a **PhotoAsset** member parameter.
         *
         * @param { string } member - Name of the parameter to set, for example,
         *     [PhotoKeys]{@link @ohos.file.photoAccessHelper:photoAccessHelper.PhotoKeys}.TITLE. The string length ranges
         *     from 1 to 255.
         * @param { string } value - Value to set. Only the value of
         *     [PhotoKeys]{@link @ohos.file.photoAccessHelper:photoAccessHelper.PhotoKeys}.TITLE can be changed. The title
         *     must meet the following requirements:
         *     <br>- It must not contain a file name extension.
         *     <br>- The string length ranges from 1 to 255. (The asset file name is in the format of title + file name
         *     extension.)
         *     <br>- It must not contain any invalid characters, which are:\ / : * ? " ' ` < > | { } [ ]
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         * @example : set(PhotoKeys.TITLE, "newTitle"), call commitModify after set
         */
        set(member: string, value: string): void;
        /**
         * Commits the modification on the file metadata to the database. This API uses a promise to return the result.
         *
         * @permission ohos.permission.WRITE_IMAGEVIDEO
         * @returns { Promise<void> } Promise that returns no value.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 12
         */
        commitModify(): Promise<void>;
        /**
         * Obtains the file thumbnail of the given size. This API uses a promise to return the result.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { image.Size } [size] - Size of the thumbnail.
         * @returns { Promise<image.PixelMap> } Promise used to return the PixelMap of the thumbnail.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getThumbnail(size?: image.Size): Promise<image.PixelMap>;
        /**
         * Converts a Sendable PhotoAsset object to a non-Sendable PhotoAsset object.
         *
         * @returns { photoAccessHelper.PhotoAsset } [PhotoAsset]{@link @ohos.file.photoAccessHelper:photoAccessHelper} of
         *     the non-Sendable type.
         * @throws { BusinessError } 201 - Permission denied.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        convertToPhotoAsset(): photoAccessHelper.PhotoAsset;
    }
    /**
     * Provides APIs to manage the file retrieval result.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 12
     */
    interface FetchResult<T> extends lang.ISendable {
        /**
         * Obtains the total number of files in the result set.
         *
         * @returns { number } Total number of files obtained.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getCount(): number;
        /**
         * Checks whether the cursor is in the last row of the result set.
         *
         * @returns { boolean } Returns **true** if the cursor is in the last row of the result set; returns **false**
         *     otherwise.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        isAfterLast(): boolean;
        /**
         * Obtains the first asset in the result set. This API uses a promise to return the result.
         *
         * @returns { Promise<T> } Promise used to return the first object in the result set.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getFirstObject(): Promise<T>;
        /**
         * Obtains the next asset in the result set. This API uses a promise to return the result.
         *
         * Before using this API, you must use [isAfterLast()]{@link sendablePhotoAccessHelper.FetchResult.isAfterLast} to
         * check whether the current position is the end of the result set.
         *
         * @returns { Promise<T> } Promise used to return the next object in the result set.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getNextObject(): Promise<T>;
        /**
         * Obtains the last asset in the result set. This API uses a promise to return the result.
         *
         * @returns { Promise<T> } Promise used to return the last object in the result set.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getLastObject(): Promise<T>;
        /**
         * Obtains the asset with the given index in the result set. This API uses a promise to return the result.
         *
         * @param { number } index - Index of the asset to obtain. The value starts from **0**.
         * @returns { Promise<T> } Promise used to return the asset obtained.
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getObjectByPosition(index: number): Promise<T>;
        /**
         * Obtains all the file assets in the result set. This API uses a promise to return the result.
         *
         * @returns { Promise<Array<T>> } Promise used to return all the assets in the result set.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getAllObjects(): Promise<Array<T>>;
        /**
         * Closes this FetchResult instance to invalidate it. After this instance is closed, the APIs in this instance
         * cannot be invoked.
         *
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        close(): void;
    }
    /**
     * Enumerates the album types.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 12
     */
    const enum AlbumType {
        /**
         * User album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        USER = 0,
        /**
         * System album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        SYSTEM = 1024
    }
    /**
     * Enumerate the album subtypes.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 12
     */
    const enum AlbumSubtype {
        /**
         * User album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        USER_GENERIC = 1,
        /**
         * Favorites.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        FAVORITE = 1025,
        /**
         * Video album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        VIDEO,
        /**
         * Photo album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        IMAGE = 1031,
        /**
         * Any album.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        ANY = 2147483647
    }
    /**
     * Defines the abstract interface of albums.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 12
     */
    interface AbsAlbum extends lang.ISendable {
        /**
         * Album type
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly albumType: AlbumType;
        /**
         * Album subtype
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly albumSubtype: AlbumSubtype;
        /**
         * Album name.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        albumName: string;
        /**
         * Album uri.
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly albumUri: string;
        /**
         * Number of assets in the album
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly count: number;
        /**
         * Cover uri for the album
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly coverUri: string;
        /**
         * Obtains media assets. This API uses a promise to return the result.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { FetchOptions } options - Retrieval options.
         * @returns { Promise<FetchResult<PhotoAsset>> } Promise used to return the media assets obtained.
         * @throws { BusinessError } 201 - Permission denied.
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getAssets(options: photoAccessHelper.FetchOptions): Promise<FetchResult<PhotoAsset>>;
    }
    /**
     * Provides APIs to manage albums.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @since 12
     */
    interface Album extends AbsAlbum {
        /**
         * Number of image assets in the album
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly imageCount?: number;
        /**
         * Number of video assets in the album
         *
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        readonly videoCount?: number;
        /**
         * Commits the modification on the album attributes to the database. This API uses a promise to return the result.
         *
         * @permission ohos.permission.WRITE_IMAGEVIDEO
         * @returns { Promise<void> } Promise that returns no value.
         * @throws { BusinessError } 201 - Permission denied.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        commitModify(): Promise<void>;
        /**
         * Converts this Sendable album to a non-Sendable album.
         *
         * @returns { photoAccessHelper.Album } Album of the non-Sendable type.
         * @throws { BusinessError } 201 - Permission denied.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        convertToPhotoAlbum(): photoAccessHelper.Album;
    }
    /**
     * Helper functions to access photos and albums.
     *
     * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
     * @atomicservice
     * @since 12
     */
    interface PhotoAccessHelper extends lang.ISendable {
        /**
         * Obtains image and video assets. This API uses a promise to return the result.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { FetchOptions } options - Retrieval options.
         * @returns { Promise<FetchResult<PhotoAsset>> } Promise used to return the media assets obtained.
         * @throws { BusinessError } 201 - Permission denied.
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getAssets(options: photoAccessHelper.FetchOptions): Promise<FetchResult<PhotoAsset>>;
        /**
         * Obtains resources of burst photos. This API uses a promise to return the result.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { string } burstKey - Universally Unique Identifier (UUID) of a group of burst photos, that is,
         *     **BURST_KEY** of [PhotoKeys]{@link @ohos.file.photoAccessHelper:photoAccessHelper.PhotoKeys}. The string
         *     contains 36 bytes.
         * @param { photoAccessHelper.FetchOptions } options - Retrieval options.
         * @returns { Promise<FetchResult<PhotoAsset>> } Promise used to return the result.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getBurstAssets(burstKey: string, options: photoAccessHelper.FetchOptions): Promise<FetchResult<PhotoAsset>>;
        /**
         * Creates an image or video asset with the specified file type, file name extension, and options. This API uses a
         * promise to return the result.
         *
         * If you do not have the **ohos.permission.WRITE_IMAGEVIDEO** permission, you can create a media asset by using a
         * security component. For details, see
         * [Saving Media Assets](docroot://media/medialibrary/photoAccessHelper-savebutton.md).
         *
         * @permission ohos.permission.WRITE_IMAGEVIDEO
         * @param { PhotoType } photoType - Type of the file to create, which can be **IMAGE** or **VIDEO**.
         * @param { string } extension - File name extension, for example, **'jpg'**. The string length ranges from 1 to 255
         *     .
         * @param { CreateOptions } [options] - Options for creating the media asset, for example, **{title: 'testPhoto'}**.
         *     <br>The file name must not contain any invalid characters.
         *     <br>Starting from API version 18, the following characters are considered invalid: \ / : * ? " < > |
         *     <br>For API versions 10 to 17, the following characters  are considered
         *     invalid: . .. \ / : * ? " ' ` < > | { } [ ]
         * @returns { Promise<string> } Promise used to return the URI of the created media asset.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @atomicservice
         * @since 12
         */
        createAsset(photoType: PhotoType, extension: string, options?: photoAccessHelper.CreateOptions): Promise<string>;
        /**
         * Obtains albums based on the specified options. This API uses a promise to return the result.
         *
         * Before the operation, ensure that the albums to obtain exist.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { FetchOptions } [options] - Retrieval options.
         * @returns { Promise<FetchResult<Album>> } Promise used to return the result.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getAlbums(options: photoAccessHelper.FetchOptions): Promise<FetchResult<Album>>;
        /**
         * Obtains albums based on the specified options and album type. This API uses a promise to return the result.
         *
         * Before the operation, ensure that the albums to obtain exist.
         *
         * @permission ohos.permission.READ_IMAGEVIDEO
         * @param { AlbumType } type - Album type.
         * @param { AlbumSubtype } subtype - Subtype of the album.
         * @param { FetchOptions } [options] - Retrieval options. If this parameter is not specified, the albums are
         *     obtained based on the album type by default.
         * @returns { Promise<FetchResult<Album>> } Promise used to return the result.
         * @throws { BusinessError } 201 - Permission denied
         * @throws { BusinessError } 401 - Parameter error. Possible causes:
         *     <br>1. Mandatory parameters are left unspecified;
         *     <br>2. Incorrect parameter types;
         *     <br>3. Parameter verification failed.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        getAlbums(type: AlbumType, subtype: AlbumSubtype, options?: photoAccessHelper.FetchOptions): Promise<FetchResult<Album>>;
        /**
         * Releases the **PhotoAccessHelper** instance. Call this method when the APIs of the **PhotoAccessHelper** instance
         * are no longer used. This API uses a promise to return the result.
         *
         * @returns { Promise<void> } Promise that returns no value.
         * @throws { BusinessError } 14000011 - Internal system error
         * @syscap SystemCapability.FileManagement.PhotoAccessHelper.Core
         * @since 12
         */
        release(): Promise<void>;
    }
}
export default sendablePhotoAccessHelper;
