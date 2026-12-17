<script setup lang="ts">
import type { Animation } from 'pixelvid';
import { ref } from 'vue';
import Video from '../vue/Video.vue';

export type Slide = { title: string; blurb: string; thumbnail: string; load: () => Promise<{ default: Animation }> };

const props = defineProps<{ slides: Slide[] }>();
const index = ref(0);
/** Once someone presses play, each video that ends starts the next, until the last. */
const started = ref(false);
function ended() {
  if (index.value < props.slides.length - 1) {
    started.value = true;
    index.value++;
  }
}
/** Picking a video by hand shows its poster instead. */
function show(i: number) {
  started.value = false;
  index.value = (i + props.slides.length) % props.slides.length;
}
</script>

<template>
  <section class="carousel" aria-roledescription="carousel" aria-label="Example videos">
    <!-- A new key for each slide, so moving on stops the video that was playing. -->
    <Video
      :key="index"
      :title="slides[index].title"
      :thumbnail="slides[index].thumbnail"
      :load="slides[index].load"
      :autoplay="started"
      @ended="ended"
    />
    <div class="carousel-bar">
      <button type="button" aria-label="Previous video" @click="show(index - 1)">‹</button>
      <div class="carousel-text" aria-live="polite">
        <strong>{{ slides[index].title }}</strong>
        <span>{{ slides[index].blurb }}</span>
      </div>
      <button type="button" aria-label="Next video" @click="show(index + 1)">›</button>
    </div>
    <div class="carousel-dots">
      <button
        v-for="(slide, i) in slides"
        :key="slide.title"
        type="button"
        :aria-label="slide.title"
        :aria-current="i === index"
        @click="show(i)"
      />
    </div>
  </section>
</template>
