<script setup lang="ts">
import { startAudio, type Animation } from 'pixelvid';
import { shallowRef, type Component } from 'vue';
import thumbnail from '../rocket.ts?thumbnail';

const video = shallowRef<{ player: Component; animation: Animation; audio: AudioContext }>();

async function play() {
  // Browsers only allow sound that starts from a click, so don't wait for the download first.
  const audio = startAudio();
  const [{ PixelPlayer }, { default: animation }] = await Promise.all([import('pixelvid/vue'), import('../rocket.ts')]);
  video.value = { player: PixelPlayer, animation, audio };
}
</script>

<template>
  <component :is="video.player" v-if="video" :animation="video.animation" :audio="video.audio" title="A trip to the moon" />
  <button v-else aria-label="Play video" style="padding: 0; border: 0; cursor: pointer" @click="play">
    <img :src="thumbnail" alt="" style="display: block; width: 100%">
  </button>
</template>
