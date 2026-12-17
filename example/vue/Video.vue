<script setup lang="ts">
import { startAudio, type Animation } from 'pixelvid';
import 'pixelvid/player.css';
import { onMounted, shallowRef, type Component } from 'vue';

const props = defineProps<{
  title: string;
  thumbnail: string;
  /** Loads the animation, so it isn't downloaded before someone presses play. */
  load: () => Promise<{ default: Animation }>;
  /** Starts at once, without the poster. Only after a click has already started the sound. */
  autoplay?: boolean;
}>();
const emit = defineEmits<{ ended: [] }>();

const video = shallowRef<{ player: Component; animation: Animation; audio: AudioContext; muted: boolean }>();
const remember = (nowMuted: boolean) => localStorage.setItem('muted', nowMuted ? 'yes' : 'no');

async function play() {
  // Browsers only allow sound that starts from a click, so call this before waiting for anything.
  const audio = startAudio();
  const [{ PixelPlayer }, { default: animation }] = await Promise.all([import('pixelvid/vue'), props.load()]);
  video.value = { player: PixelPlayer, animation, audio, muted: localStorage.getItem('muted') === 'yes' };
}

onMounted(() => props.autoplay && play());
</script>

<template>
  <component
    :is="video.player"
    v-if="video"
    :animation="video.animation"
    :title="title"
    :audio="video.audio"
    :default-muted="video.muted"
    @muted-change="remember"
    @ended="emit('ended')"
  />
  <button v-else class="poster" :aria-label="`Play ${title}`" @click="play">
    <img :src="thumbnail" alt="" />
    <span>Play</span>
  </button>
</template>
