<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useApi } from '../composables/useApi.js';
import { useLibraryEvents } from '../composables/useLibraryEvents.js';
import { useTheme } from '../composables/useTheme.js';
import { usePlayer } from '../composables/usePlayer.js';
import { formatExactDuration } from '../utils/formatDuration.js';
import CoverArt from '../components/CoverArt.vue';
import DeferredImage from '../components/DeferredImage.vue';
import TrackList from '../components/TrackList.vue';
import NotFoundPage from '../components/NotFoundPage.vue';
import Spinner from '../components/Spinner.vue';
import BaseModal from '../components/BaseModal.vue';
import Icon from '../components/Icon.vue';
import IconButton from '../components/IconButton.vue';
import EditAlbumCoverModal from '../components/EditAlbumCoverModal.vue';
import { mdiPlay, mdiShuffle, mdiPencil } from '@mdi/js';

const api = useApi();
const { wideLayout } = useTheme();
const { playAlbum, playShuffled } = usePlayer();
const route = useRoute();
const router = useRouter();
const coverSize = computed(() =>
  wideLayout.value
    ? 'w-full aspect-square sm:w-72 sm:h-72 sm:aspect-auto'
    : 'w-full aspect-square sm:w-48 sm:h-48 sm:aspect-auto'
);
const albumInfo = ref(null);
const tracks = ref([]);
const loading = ref(true);
const notFound = ref(false);
const albumName = ref('');
const coverModalOpen = ref(false);
const coverModalLoaded = ref(false);
const editCoverOpen = ref(false);

const releaseTypeLabel = computed(() => {
  const value = albumInfo.value?.releaseType?.trim();
  return value || 'Album';
});

const releaseTypeBadgeStyle = computed(() => ({ '--release-badge-rgb': '212 212 216' }));

function syncAlbumInfoFromTracks() {
  if (!tracks.value.length) return;

  const firstTrack = tracks.value[0];
  albumInfo.value = {
    name: firstTrack.album,
    artists: firstTrack.artists,
    releaseType: tracks.value.find((track) => track.releaseType)?.releaseType || '',
    year: firstTrack.year,
    cover: firstTrack.cover,
    hasCustomCover: tracks.value.some((track) => !!track.overrides?.cover),
    trackCount: tracks.value.length,
    duration: tracks.value.reduce((sum, track) => sum + (track.duration || 0), 0),
  };
}

async function syncRouteFromTracks() {
  if (!tracks.value.length) return;

  const firstTrack = tracks.value[0];
  const nextArtist = firstTrack.artists?.[0];
  const nextAlbum = firstTrack.album;
  const currentArtist = decodeURIComponent(route.params.artist);
  const currentAlbum = decodeURIComponent(route.params.album);

  if (!nextArtist || !nextAlbum) return;
  if (nextArtist === currentArtist && nextAlbum === currentAlbum) return;

  await router.replace({
    name: 'album',
    params: {
      artist: nextArtist,
      album: nextAlbum,
    },
  });
}

function openCoverModal() {
  coverModalLoaded.value = false;
  coverModalOpen.value = true;
}

function openEditCover() {
  editCoverOpen.value = true;
}

function onCoverEditClick(event) {
  event.stopPropagation();
  openEditCover();
}

async function load() {
  loading.value = true;
  notFound.value = false;
  try {
    const artist = decodeURIComponent(route.params.artist);
    const album = decodeURIComponent(route.params.album);
    albumName.value = album;
    const data = await api.getAlbum(artist, album);
    tracks.value = data.tracks;
    albumInfo.value = data.album;
    syncAlbumInfoFromTracks();
  } catch (err) {
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => [route.params.artist, route.params.album], load);
useLibraryEvents(load);

function playAll() {
  if (tracks.value.length) playAlbum(tracks.value, 0);
}

function playShuffle() {
  if (!tracks.value.length) return;
  playShuffled(tracks.value);
}

async function onCoverSaved() {
  await load();
}

async function onTrackUpdated() {
  syncAlbumInfoFromTracks();
  await syncRouteFromTracks();
}
</script>

<template>
  <div class="isolate">
    <NotFoundPage v-if="!loading && notFound" type="album" :name="albumName" />

    <template v-else>
    <div v-if="loading" class="animate-pulse">
      <!-- Album header -->
      <div class="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6 mb-8">
        <div :class="[coverSize, 'bg-zinc-800 rounded-lg shrink-0']"></div>
        <div class="flex-1 space-y-3 py-1">
          <div class="h-2.5 bg-zinc-800/60 rounded w-10"></div>
          <div class="h-8 bg-zinc-800 rounded w-3/4"></div>
          <div class="h-3 bg-zinc-800/60 rounded w-1/3"></div>
        </div>
      </div>
      <!-- Track list -->
      <div class="sm:hidden space-y-2">
        <div v-for="i in 6" :key="`mobile-${i}`" class="rounded-lg bg-zinc-900/35">
          <div class="flex items-center gap-3 px-3 py-3.5">
            <div class="w-11 h-11 bg-zinc-800 rounded-lg shrink-0"></div>
            <div class="flex-1 min-w-0 space-y-2">
              <div class="h-3 bg-zinc-800 rounded" :style="{ width: `${50 + (i * 13) % 35}%` }"></div>
              <div class="h-2.5 bg-zinc-800/60 rounded" :style="{ width: `${40 + (i * 9) % 30}%` }"></div>
            </div>
            <div class="w-9 h-9 bg-zinc-800/80 rounded-full shrink-0"></div>
          </div>
        </div>
      </div>

      <div class="hidden sm:block">
        <div class="space-y-2">
          <div v-for="i in 8" :key="`desktop-${i}`" class="grid grid-cols-[minmax(0,1fr),auto] items-center gap-4 rounded-lg bg-zinc-900/35 px-3 py-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 bg-zinc-800 rounded-lg shrink-0"></div>
              <div class="min-w-0 flex-1 space-y-2">
                <div class="h-3 bg-zinc-800 rounded" :style="{ width: `${45 + (i * 13) % 35}%` }"></div>
                <div class="flex flex-wrap gap-2">
                  <div class="h-2.5 bg-zinc-800/60 rounded" :style="{ width: `${20 + (i * 7) % 15}%` }"></div>
                  <div class="h-2.5 bg-zinc-800/60 rounded" :style="{ width: `${18 + (i * 5) % 14}%` }"></div>
                  <div class="h-2.5 bg-zinc-800/50 rounded w-16"></div>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <div class="h-2.5 bg-zinc-800 rounded w-10"></div>
              <div class="w-9 h-9 bg-zinc-800/80 rounded-full"></div>
              <div class="w-9 h-9 bg-zinc-800/80 rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template v-else-if="albumInfo">
      <div v-if="albumInfo.cover" class="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <DeferredImage
          :src="api.coverUrl(albumInfo.cover)"
          class="album-backdrop__image absolute object-cover transition-opacity duration-300"
          loaded-class="opacity-5"
          eager
        />
      </div>

      <!-- Album header -->
      <div class="relative flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6 mb-8">
        <div v-if="albumInfo.cover" class="album-header-backdrop pointer-events-none absolute -inset-x-4 -top-6 -bottom-8 -z-10 overflow-hidden" aria-hidden="true">
          <DeferredImage
            :src="api.coverUrl(albumInfo.cover)"
            class="album-backdrop__image absolute object-cover transition-opacity duration-300"
            loaded-class="opacity-[0.15]"
            eager
          />
        </div>
        <button
          v-if="albumInfo.cover"
          :class="coverSize"
          class="cursor-zoom-in shrink-0 rounded-lg overflow-hidden relative group/cover transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]"
          @click="openCoverModal"
        >
          <CoverArt :cover="albumInfo.cover" :size="'w-full h-full'" />
          <div class="absolute inset-0 bg-black/0 group-hover/cover:bg-black/25 transition-colors duration-200" />
          <button
            class="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center opacity-0 group-hover/cover:opacity-100 transition-all duration-200 hover:bg-black/85 hover:scale-105 active:scale-95"
            title="Edit artwork"
            @click="onCoverEditClick"
          >
            <Icon :path="mdiPencil" class="w-4 h-4" />
          </button>
        </button>
        <button
          v-else
          :class="coverSize"
          class="shrink-0 rounded-lg overflow-hidden relative group/cover transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]"
          @click="openEditCover"
        >
          <CoverArt :cover="''" :size="'w-full h-full'" />
          <div class="absolute inset-0 bg-black/20 transition-colors duration-200 group-hover/cover:bg-black/30" />
          <div class="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/65 text-white flex items-center justify-center transition-transform duration-200 group-hover/cover:scale-105 group-active/cover:scale-95">
            <Icon :path="mdiPencil" class="w-4 h-4" />
          </div>
        </button>
        <div class="min-w-0 flex-1">
          <div class="mb-2">
            <span
              class="release-type-badge"
              :style="releaseTypeBadgeStyle"
            >
              <span class="release-type-badge__text">{{ releaseTypeLabel }}</span>
            </span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold font-display mb-2">{{ albumInfo.name }}</h1>
          <div class="text-zinc-400 mb-4">
            <template v-for="(artist, ai) in albumInfo.artists" :key="ai">
              <span v-if="ai > 0">, </span>
              <router-link
                :to="{ name: 'artist', params: { name: artist } }"
                class="hover:text-zinc-100 hover:underline"
              >{{ artist }}</router-link>
            </template>
            <span v-if="albumInfo.year" class="text-zinc-500"> &middot; {{ albumInfo.year }}</span>
            <span class="text-zinc-500">
              &middot; {{ albumInfo.trackCount }} track{{ albumInfo.trackCount !== 1 ? 's' : '' }} &middot; {{ formatExactDuration(albumInfo.duration) }}
            </span>
          </div>
          <div class="flex items-center gap-2">
            <IconButton :icon="mdiPlay" label="Play all" :disabled="!tracks.length" @click="playAll" />
            <IconButton :icon="mdiShuffle" label="Shuffle" :disabled="!tracks.length" @click="playShuffle" />
          </div>
        </div>
      </div>

      <TrackList :tracks="tracks" :use-track-number="true" show-disc-dividers show-last-played hide-controls @track-updated="onTrackUpdated" />
    </template>
    </template>

  <!-- Cover art modal -->
  <BaseModal :show="coverModalOpen" @close="coverModalOpen = false">
    <Spinner v-if="!coverModalLoaded" class="w-6 h-6 text-white/60 absolute" />
    <img
      :src="api.coverUrl(albumInfo.cover)"
      class="max-w-[90vw] max-h-[90vh] rounded-lg shadow-2xl object-contain transition-opacity duration-300"
      :class="coverModalLoaded ? 'opacity-100' : 'opacity-0'"
      alt="Cover"
      @load="coverModalLoaded = true"
    />
  </BaseModal>

  <EditAlbumCoverModal
    v-if="editCoverOpen && albumInfo"
    :artist="albumInfo.artists?.[0] || ''"
    :album="albumInfo.name"
    :cover="albumInfo.cover"
    :has-custom-cover="albumInfo.hasCustomCover"
    @close="editCoverOpen = false"
    @saved="onCoverSaved"
  />
  </div>
</template>

<style scoped>
.album-header-backdrop {
  mask-image:
    linear-gradient(to right, transparent, black 12% 88%, transparent),
    linear-gradient(black 55%, transparent calc(100% - 0.5rem));
  mask-composite: intersect;
}

.album-backdrop__image {
  inset: -72px;
  width: calc(100% + 144px);
  height: calc(100% + 144px);
  max-width: none;
  filter: blur(72px) brightness(0.58) saturate(1.2);
}

.release-type-badge {
  --release-badge-rgb: 244 244 245;
  display: inline-flex;
  align-items: center;
  border-radius: 9999px;
  padding: 0.3rem 0.7rem;
  background: color-mix(in srgb, rgb(var(--release-badge-rgb)) 8%, rgb(24 24 27 / 0.36));
  color: color-mix(in srgb, rgb(var(--release-badge-rgb)) 52%, white);
}

.release-type-badge__text {
  position: relative;
}

.release-type-badge__text {
  font-size: 0.62rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  white-space: nowrap;
}
</style>
