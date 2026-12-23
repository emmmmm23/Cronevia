<script setup lang="ts">
import JournalScene from './JournalScene.vue'
import './account-book.css'
</script>

<template>
  <main class="account-desk">
    <div class="account-book">
      <div class="book-cover">
        <RouterLink class="book-title" to="/" aria-label="Cronevia home">Cronevia<span>.</span></RouterLink>
        <JournalScene class="journal-scene" />
        <p>Write today. Travel back anytime.</p>
      </div>
      <section class="book-leaf">
        <div class="account-form"><slot /></div>
      </section>
    </div>
  </main>
</template>
