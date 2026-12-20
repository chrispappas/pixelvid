<script setup lang="ts">
import frog from '../frog.ts?thumbnail';
import jungle from '../jungle.ts?thumbnail';
import landing from '../landing.ts?thumbnail';
import rocket from '../rocket.ts?thumbnail';
import Video from './Video.vue';
import source from './Video.vue?raw';

const loadRocket = () => import('../rocket.ts');
const loadFrog = () => import('../frog.ts');
const loadJungle = () => import('../jungle.ts');
const loadLanding = () => import('../landing.ts');
</script>

<template>
  <main>
    <a class="back" href="../index.html">← Back to pixelvid</a>
    <h1>pixelvid with Vue</h1>
    <p>
      Four videos drawn and scored by code. Also see the <a href="../react/index.html">React</a> and
      <a href="../preact/index.html">Preact</a> versions.
    </p>
    <h2>A trip to the moon</h2>
    <Video title="A trip to the moon" :thumbnail="rocket" :load="loadRocket" />
    <h2>Lunch at the pond</h2>
    <Video title="Lunch at the pond" :thumbnail="frog" :load="loadFrog" />
    <h2>Down by the jungle river</h2>
    <Video title="Down by the jungle river" :thumbnail="jungle" :load="loadJungle" />
    <h2>One small bounce</h2>
    <Video title="One small bounce" :thumbnail="landing" :load="loadLanding" />
    <h2>Video.vue</h2>
    <pre tabindex="0"><code>{{ source }}</code></pre>
  </main>
</template>
