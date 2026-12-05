import {
  BaseItemDto,
  BaseItemKind,
  ItemSortBy,
  RemoteImageResult,
  SearchHint as JellyfinSearchHint,
  SortOrder,
} from '@jellyfin/sdk/lib/generated-client/models';
import { getRemoteImageApi } from '@jellyfin/sdk/lib/utils/api/remote-image-api';
import { getSearchApi } from '@jellyfin/sdk/lib/utils/api/search-api';

import { Injectable } from '@nestjs/common';
import { Logger } from '@nestjs/common/services';

import { AlbumSearchItem } from './album.item';
import { PlaylistSearchItem } from './playlist.item';
import { SearchItem } from './search.item';

import { JellyfinService } from '../jellyfin.service';
import { ArtistItem } from './artist.item';
import { getLibraryApi, getPlaylistApi } from '@jellyfin/sdk/lib/utils/api';

@Injectable()
export class JellyfinSearchService {
  private readonly logger = new Logger(JellyfinSearchService.name);

  constructor(private readonly jellyfinService: JellyfinService) {}

  async searchItem(
    searchTerm = '%s',
    limit?: number,
    includeItemTypes: BaseItemKind[] = [
      BaseItemKind.Audio,
      BaseItemKind.MusicAlbum,
      BaseItemKind.Playlist,
      BaseItemKind.MusicArtist,
    ],
  ): Promise<SearchItem[]> {
    const api = this.jellyfinService.getApi();
    const searchApi = getSearchApi(api);

    if (includeItemTypes.length === 0) {
      this.logger.warn(
        'Included item types are empty. This may lead to unwanted results',
      );
    }

    try {
      const { data, status } = await searchApi.getSearchHints({
        searchTerm,
        includeItemTypes,
        limit,
      });

      if (status !== 200) {
        this.logger.error(
          `Jellyfin Search failed with status code ${status}: ${data}`,
        );
        return [];
      }

      if (!data.SearchHints) {
        throw new Error('SearchHints were undefined');
      }

      const searchItems: SearchItem[] = [];
      for (const hint of data.SearchHints) {
        try {
          const searchItem = this.transformToSearchHintFromHint(hint);
          if (searchItem instanceof SearchItem) searchItems.push(searchItem);
        } catch (err) {
          this.logger.warn(
            `Failed to include an item in the search results for ${searchTerm}: ${hint}`,
            {
              err,
            },
          );
        }
      }
      return searchItems;
    } catch (err) {
      this.logger.error(`Failed to search on Jellyfin: ${err}`);
      return [];
    }
  }

  async getPlaylistItems(id: string): Promise<SearchItem[]> {
    const api = this.jellyfinService.getApi();

    const searchApi = getPlaylistApi(api);

    const axiosResponse = await searchApi.getPlaylistItems({
      userId: this.jellyfinService.getUserId(),
      playlistId: id,
    });

    if (axiosResponse.status !== 200) {
      this.logger.error(
        `Jellyfin Search failed with status code ${axiosResponse.status}`,
      );
      return [];
    }

    if (!axiosResponse.data.Items) {
      this.logger.error(
        `Jellyfin search returned no items: ${axiosResponse.data}`,
      );
      return [];
    }

    return axiosResponse.data.Items.map((hint) =>
      SearchItem.constructFromBaseItem(hint),
    );
  }

  async getAlbumItems(albumId: string): Promise<SearchItem[]> {
    const api = this.jellyfinService.getApi();
    const libraryApi = getLibraryApi(api);
    const axiosResponse = await libraryApi.getItems({
      userId: this.jellyfinService.getUserId(),
      parentId: albumId,
      recursive: true,
      includeItemTypes: [BaseItemKind[BaseItemKind.Audio]],
      sortBy: [ItemSortBy.ParentIndexNumber, ItemSortBy.IndexNumber],
      sortOrder: [SortOrder.Ascending, SortOrder.Ascending],
    });

    if (axiosResponse.status !== 200) {
      this.logger.error(
        `Jellyfin Search failed with status code ${axiosResponse.status}`,
      );
      return [];
    }

    if (!axiosResponse.data.Items) {
      this.logger.error(
        'Received an unexpected empty list but expected a list of tracks of the album',
      );
      return [];
    }

    return [...axiosResponse.data.Items].map((item) =>
      SearchItem.constructFromBaseItem(item),
    );
  }

  async getById(
    id: string,
    includeItemTypes: BaseItemKind[],
  ): Promise<SearchItem | undefined> {
    const api = this.jellyfinService.getApi();

    const libraryApi = getLibraryApi(api);
    const { data } = await libraryApi.getItems({
      ids: [id],
      userId: this.jellyfinService.getUserId(),
      includeItemTypes,
    });

    if (!data.Items || data.Items.length !== 1) {
      this.logger.warn(`Failed to retrieve item via id '${id}'`);
      return undefined;
    }

    return this.transformToSearchHintFromBaseItemDto(data.Items[0]);
  }

  async getAllById(
    ids: string[],
    includeItemTypes: BaseItemKind[] = [BaseItemKind.Audio],
  ): Promise<SearchItem[]> {
    const api = this.jellyfinService.getApi();

    const libraryApi = getLibraryApi(api);
    const { data } = await libraryApi.getItems({
      ids,
      userId: this.jellyfinService.getUserId(),
      includeItemTypes,
    });

    if (!data.Items || data.Items.length === 0) {
      this.logger.warn(`Failed to retrieve item via id '${ids}'`);
      return [];
    }

    return data.Items.map((item) =>
      this.transformToSearchHintFromBaseItemDto(item),
    ).filter((searchHint) => searchHint !== undefined) as SearchItem[];
  }

  async findArtist(artistId: string) {
    const api = this.jellyfinService.getApi();

    const libraryApi = getLibraryApi(api);
    const { data, status } = await libraryApi.getItems({
      userId: this.jellyfinService.getUserId(),
      albumArtistIds: [artistId],
      sortOrder: [
        SortOrder.Descending,
        SortOrder.Descending,
        SortOrder.Ascending,
      ],
      sortBy: ['PremiereDate', 'ProductionYear', 'SortName'],
      recursive: true,
      includeItemTypes: [BaseItemKind[BaseItemKind.Audio]],
    });

    if (status !== 200) {
      this.logger.error(`Jellyfin Search failed with status code ${status}`);
      return [];
    }

    if (!data.Items) {
      this.logger.error(
        'Received an unexpected empty list but expected a list of tracks of the album',
      );
      return [];
    }

    return [...data.Items].map((hint) =>
      SearchItem.constructFromBaseItem(hint),
    );
  }

  async getRemoteImageById(id: string, limit = 20): Promise<RemoteImageResult> {
    const api = this.jellyfinService.getApi();
    const remoteImageApi = getRemoteImageApi(api);

    this.logger.verbose(
      `Searching for remote images of item '${id}' with limit of ${limit}`,
    );

    try {
      const axiosResponse = await remoteImageApi.getRemoteImages({
        itemId: id,
        includeAllLanguages: true,
        limit,
      });

      if (axiosResponse.status !== 200) {
        this.logger.warn(
          `Failed to retrieve remote images. Response has status ${axiosResponse.status}`,
        );
        return {
          Images: [],
          Providers: [],
          TotalRecordCount: 0,
        };
      }

      this.logger.verbose(
        `Retrieved ${axiosResponse.data.TotalRecordCount} remote images from Jellyfin`,
      );
      return axiosResponse.data;
    } catch (err) {
      this.logger.error(`Failed to retrieve remote images: ${err}`);
      return {
        Images: [],
        Providers: [],
        TotalRecordCount: 0,
      };
    }
  }

  async getLikedTracks(limit = 1000) {
    const api = this.jellyfinService.getApi();
    const libraryApi = getLibraryApi(api);

    try {
      const response = await libraryApi.getItems({
        includeItemTypes: [
          BaseItemKind.Audio,
          BaseItemKind.MusicArtist,
          BaseItemKind.MusicAlbum,
        ],
        limit,
        userId: this.jellyfinService.getUserId(),
        recursive: true,
        isFavorite: true,
      });

      if (!response.data.Items) {
        this.logger.warn(
          'No liked tracks were found in Jellyfin for the current user.',
        );
        return [];
      }

      return response.data.Items.map((item) => {
        return SearchItem.constructFromBaseItem(item);
      });
    } catch (err) {
      this.logger.error(
        `Unable to retrieve liked tracks from Jellyfin: ${err}`,
      );
      return [];
    }
  }

  async getRandomTracks(limit: number) {
    const api = this.jellyfinService.getApi();
    const libraryApi = getLibraryApi(api);

    try {
      const response = await libraryApi.getItems({
        includeItemTypes: [BaseItemKind.Audio],
        limit,
        sortBy: ['Random'],
        userId: this.jellyfinService.getUserId(),
        recursive: true,
      });

      if (!response.data.Items) {
        this.logger.error(
          'Received empty list of items but expected a random list of tracks',
        );
        return [];
      }

      return response.data.Items.map((item) => {
        return SearchItem.constructFromBaseItem(item);
      });
    } catch (err) {
      this.logger.error(
        `Unable to retrieve random items from Jellyfin: ${err}`,
      );
      return [];
    }
  }

  private transformToSearchHintFromHint(jellyfinHint: JellyfinSearchHint) {
    switch (jellyfinHint.Type) {
      case BaseItemKind[BaseItemKind.Audio]:
        return SearchItem.constructFromHint(jellyfinHint);
      case BaseItemKind[BaseItemKind.MusicAlbum]:
        return AlbumSearchItem.constructFromHint(jellyfinHint);
      case BaseItemKind[BaseItemKind.Playlist]:
        return PlaylistSearchItem.constructFromHint(jellyfinHint);
      case BaseItemKind[BaseItemKind.MusicArtist]:
        return ArtistItem.constructFromHint(jellyfinHint);
      default:
        this.logger.warn(
          `Unable to translate '${jellyfinHint.Type}' from API search hint to internal enum. Please report this issue.`,
        );
        return undefined;
    }
  }

  private transformToSearchHintFromBaseItemDto(baseItemDto: BaseItemDto) {
    switch (baseItemDto.Type) {
      case BaseItemKind[BaseItemKind.Audio]:
        return SearchItem.constructFromBaseItem(baseItemDto);
      case BaseItemKind[BaseItemKind.MusicAlbum]:
        return AlbumSearchItem.constructFromBaseItem(baseItemDto);
      case BaseItemKind[BaseItemKind.Playlist]:
        return PlaylistSearchItem.constructFromBaseItem(baseItemDto);
      case BaseItemKind[BaseItemKind.MusicArtist]:
        return ArtistItem.constructFromBaseItem(baseItemDto);
      default:
        this.logger.warn(
          `Unable to translate internal enum '${baseItemDto.Type}' to API specific type. Please report this issue.`,
        );
        return undefined;
    }
  }
}
